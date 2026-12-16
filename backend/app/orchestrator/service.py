import asyncio
import hashlib
import logging
import sys
import uuid
from datetime import date
from decimal import Decimal
from typing import Any, Dict, Optional

from langgraph.checkpoint.memory import MemorySaver
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from langgraph.types import Command
from psycopg_pool import AsyncConnectionPool
from sqlalchemy import select

from app.core.config import settings
from app.db.session import AsyncSessionLocal
from app.models.execution import Run
from app.models.project import Message, Project
from app.models.user import UsageCounter
from app.models.version import File, Version
from app.orchestrator.graph import build_project_graph
from app.orchestrator.state import ProjectGraphState

logger = logging.getLogger(__name__)

# Ensure compatible Windows event loop for psycopg
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

_cached_graph = None
_pool = None


def get_postgres_connection_string() -> str:
    """Format connection string for AsyncPostgresSaver (psycopg)."""
    url = settings.database_url.replace("+asyncpg", "")
    # Ensure IPv4 127.0.0.1 on local dev for Windows docker compatibility
    return url.replace("localhost", "127.0.0.1")


async def get_orchestrator_graph():
    """Returns the compiled LangGraph with memory or postgres checkpointer."""
    global _cached_graph
    if _cached_graph is not None:
        return _cached_graph

    # In test environment, use fast in-memory checkpointer
    if settings.env == "test":
        _cached_graph = build_project_graph(checkpointer=MemorySaver())
        return _cached_graph

    # Production / Dev: attach PostgreSQL checkpointer
    global _pool
    conn_string = get_postgres_connection_string()
    try:
        if _pool is None:
            _pool = AsyncConnectionPool(conninfo=conn_string, max_size=10, open=False)
            await _pool.open()
        saver = AsyncPostgresSaver(_pool)
        await saver.setup()
        _cached_graph = build_project_graph(checkpointer=saver)
    except Exception as exc:
        logger.warning(f"Failed to initialize AsyncPostgresSaver: {exc}; using MemorySaver")
        _cached_graph = build_project_graph(checkpointer=MemorySaver())

    return _cached_graph


def _parse_uuid(raw: Optional[str]) -> Optional[uuid.UUID]:
    if not raw:
        return None
    try:
        return uuid.UUID(str(raw))
    except ValueError:
        return None


def _infer_file_role(path: str, plan: Optional[Dict[str, Any]] = None) -> str:
    if plan and isinstance(plan.get("files"), list):
        for item in plan["files"]:
            if isinstance(item, dict) and item.get("path") == path and item.get("role") in (
                "component",
                "content",
                "page",
                "style",
                "config",
                "api",
            ):
                return item["role"]
    if path.endswith(".json") or "data/" in path:
        return "content"
    if path.endswith(".css") or path.endswith(".scss"):
        return "style"
    if "App." in path or "pages/" in path:
        return "page"
    if "server/" in path or "api/" in path:
        return "api"
    if path.endswith((".ts", ".js")) and "config" in path:
        return "config"
    return "component"


async def _load_existing_project_context(project_id: str) -> tuple[Dict[str, str], str]:
    pid = _parse_uuid(project_id)
    if not pid:
        return {}, "v1"
    try:
        async with AsyncSessionLocal() as db:
            project = await db.get(Project, pid)
            if not project:
                return {}, "v1"
            vers_stmt = select(Version).where(Version.project_id == pid)
            existing_versions = list((await db.execute(vers_stmt)).scalars().all())
            next_n = max((v.n for v in existing_versions), default=0) + 1
            next_tag = f"v{next_n}"
            if project.current_version <= 0:
                return {}, next_tag
            ver = next((v for v in existing_versions if v.n == project.current_version), None)
            if not ver:
                return {}, next_tag
            files_stmt = select(File).where(File.version_id == ver.id)
            db_files = list((await db.execute(files_stmt)).scalars().all())
            return {f.path: f.content for f in db_files if f.content}, next_tag
    except Exception as exc:
        logger.warning(f"Unable to preload project files for {project_id}: {exc}")
        return {}, "v1"


async def _persist_prompt_message(project_id: str, user_prompt: str) -> None:
    pid = _parse_uuid(project_id)
    if not pid or not user_prompt.strip():
        return
    try:
        async with AsyncSessionLocal() as db:
            project = await db.get(Project, pid)
            if not project:
                return
            db.add(
                Message(
                    project_id=pid,
                    role="user",
                    kind="chat",
                    content=user_prompt.strip(),
                )
            )
            await db.commit()
    except Exception as exc:
        logger.warning(f"Failed persisting prompt message for {project_id}: {exc}")


async def _persist_graph_outcome(project_id: str, result: Dict[str, Any]) -> None:
    pid = _parse_uuid(project_id)
    if not pid:
        return
    try:
        async with AsyncSessionLocal() as db:
            project = await db.get(Project, pid)
            if not project:
                return

            # 1. Persist assistant / clarification / deploy messages when paused or finished
            interrupt_info = result.get("interrupt")
            if isinstance(interrupt_info, dict):
                if interrupt_info.get("type") == "clarifier_questions":
                    qs = interrupt_info.get("questions") or []
                    summary_text = "Clarifying questions: " + " | ".join(
                        q.get("question", "") for q in qs if isinstance(q, dict)
                    )
                    db.add(
                        Message(
                            project_id=pid,
                            role="assistant",
                            kind="clarification",
                            content=summary_text[:2000],
                        )
                    )
                    await db.commit()
                    return
                if interrupt_info.get("type") == "confirm_requirements":
                    req_data = result.get("requirements") or {}
                    b_name = req_data.get("business_name") or project.name
                    db.add(
                        Message(
                            project_id=pid,
                            role="assistant",
                            kind="summary",
                            content=f"Synthesized requirements specification for {b_name}. Awaiting user confirmation.",
                        )
                    )
                    await db.commit()
                    return

            intent = result.get("intent")
            if intent in ("QUESTION", "DEPLOY_REQUEST"):
                msgs = result.get("messages") or []
                if msgs:
                    last = msgs[-1]
                    db.add(
                        Message(
                            project_id=pid,
                            role="assistant",
                            kind="chat",
                            content=str(last.get("content", "")),
                        )
                    )
                await db.commit()
                return

            # 2. Persist generated version + files + run + usage counter when build/commit completed
            generated_files = result.get("files") or result.get("generated_files") or {}
            if not generated_files and not result.get("quarantined"):
                await db.commit()
                return

            vers_stmt = select(Version).where(Version.project_id == pid)
            existing_versions = list((await db.execute(vers_stmt)).scalars().all())
            next_n = max((v.n for v in existing_versions), default=0) + 1
            parent_n = project.current_version if project.current_version > 0 else None

            build_res = result.get("build_result") or {}
            is_verified = bool(result.get("verified"))
            is_quarantined = bool(result.get("quarantined"))
            ver_status = "failed" if is_quarantined else ("verified" if is_verified else "draft")

            sha_raw = result.get("git_commit_sha") or hashlib.sha1(
                f"{pid}:{next_n}:{sorted(generated_files.keys())}".encode("utf-8")
            ).hexdigest()
            commit_sha = str(sha_raw)[:40]

            plan_dict = result.get("plan") or {}
            summary = (
                result.get("error_message")
                if is_quarantined
                else (
                    plan_dict.get("architecture_summary")
                    or f"Generated v{next_n} ({len(generated_files)} files) via {intent or 'NEW_OR_MAJOR'} workflow."
                )
            )

            preview_url = build_res.get("preview_url")
            screenshot_path = build_res.get("screenshot_s3_key")

            new_ver = Version(
                project_id=pid,
                n=next_n,
                parent_n=parent_n,
                requirements_n=max(project.current_req_version, 1),
                commit_sha=commit_sha,
                summary=str(summary),
                status=ver_status,
                preview_url=preview_url,
                screenshot_path=screenshot_path,
                build_result=build_res or None,
            )
            db.add(new_ver)
            await db.flush()

            plan_summaries = {
                item.get("path"): item.get("description", "")
                for item in (plan_dict.get("files") or [])
                if isinstance(item, dict)
            }

            for path, content in generated_files.items():
                text = str(content or "")
                c_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
                db.add(
                    File(
                        version_id=new_ver.id,
                        path=path,
                        role=_infer_file_role(path, plan_dict),
                        summary=plan_summaries.get(path) or f"Generated source file {path}",
                        exports=["default"] if path.endswith((".tsx", ".ts", ".json")) else [],
                        imports=[],
                        content_hash=c_hash,
                        content=text,
                    )
                )

            tokens_in = 1200 + len(generated_files) * 180
            tokens_out = sum(max(80, len(str(c)) // 4) for c in generated_files.values())
            cost_usd = Decimal(str(round((tokens_in * 0.000003) + (tokens_out * 0.000015), 6)))

            db.add(
                Run(
                    version_id=new_ver.id,
                    agent="Fixer" if result.get("fix_attempts", 0) > 0 else "Coder",
                    tokens_in=tokens_in,
                    tokens_out=tokens_out,
                    cost_usd=cost_usd,
                    ok=not is_quarantined,
                    trace_id=f"lg-{str(new_ver.id)[:8]}",
                )
            )

            # Update user's UsageCounter for today
            today = date.today()
            uc_stmt = select(UsageCounter).where(
                UsageCounter.user_id == project.owner_id,
                UsageCounter.period_date == today,
            )
            uc = (await db.execute(uc_stmt)).scalar_one_or_none()
            if not uc:
                uc = UsageCounter(
                    user_id=project.owner_id,
                    period_date=today,
                    tokens_consumed=0,
                    generations_count=0,
                    edits_count=0,
                )
                db.add(uc)
            uc.tokens_consumed += tokens_in + tokens_out
            if intent == "SMALL_EDIT":
                uc.edits_count += 1
            else:
                uc.generations_count += 1

            project.current_version = next_n
            if result.get("requirements") and project.current_req_version == 0:
                project.current_req_version = 1

            db.add(
                Message(
                    project_id=pid,
                    role="system",
                    kind="build_log",
                    content=(
                        f"Version v{next_n} ({ver_status}) persisted with {len(generated_files)} files. "
                        f"Commit {commit_sha[:7]}."
                        + (f" Preview: {preview_url}" if preview_url else "")
                    ),
                )
            )

            await db.commit()

            result["version_tag"] = f"v{next_n}"
            result["version_n"] = next_n
            result["version_id"] = str(new_ver.id)
            result["git_commit_sha"] = commit_sha
    except Exception as exc:
        logger.warning(f"Failed persisting graph outcome for {project_id}: {exc}")


async def invoke_project_graph(
    project_id: str,
    user_prompt: str,
    thread_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Start or advance a project graph execution thread."""
    graph = await get_orchestrator_graph()
    tid = thread_id or f"proj_{project_id}"
    config = {"configurable": {"thread_id": tid}}

    await _persist_prompt_message(project_id, user_prompt)
    existing_files, next_tag = await _load_existing_project_context(project_id)

    initial_state: ProjectGraphState = {
        "project_id": project_id,
        "thread_id": tid,
        "user_prompt": user_prompt,
        "intent": None,
        "router_confidence": None,
        "deploy_options": None,
        "clarification_turn": 0,
        "clarification_questions": [],
        "clarification_answers": {},
        "adaptive_clarification": True,
        "requirements": None,
        "requirements_confirmed": False,
        "plan": None,
        "files": existing_files,
        "generated_files": None,
        "target_files": [],
        "build_result": None,
        "fix_attempts": 0,
        "quarantined": False,
        "verified": False,
        "git_commit_sha": None,
        "version_tag": next_tag,
        "messages": [{"role": "user", "content": user_prompt}],
        "error_message": None,
    }

    result = await graph.ainvoke(initial_state, config=config)
    snapshot = await graph.aget_state(config)
    if snapshot.tasks and snapshot.tasks[0].interrupts:
        int_val = snapshot.tasks[0].interrupts[0].value
        if isinstance(int_val, dict):
            result["interrupt"] = int_val
            if "questions" in int_val:
                result["clarification_questions"] = int_val["questions"]
            if "turn" in int_val:
                result["clarification_turn"] = int_val["turn"]

    await _persist_graph_outcome(project_id, result)
    return result


async def resume_project_graph(
    thread_id: str,
    resume_payload: Dict[str, Any],
    project_id: Optional[str] = None,
) -> Dict[str, Any]:
    """Resume a paused graph thread after user responds to an interrupt."""
    graph = await get_orchestrator_graph()
    config = {"configurable": {"thread_id": thread_id}}

    result = await graph.ainvoke(Command(resume=resume_payload), config=config)
    snapshot = await graph.aget_state(config)
    if snapshot.tasks and snapshot.tasks[0].interrupts:
        int_val = snapshot.tasks[0].interrupts[0].value
        if isinstance(int_val, dict):
            result["interrupt"] = int_val
            if "questions" in int_val:
                result["clarification_questions"] = int_val["questions"]
            if "turn" in int_val:
                result["clarification_turn"] = int_val["turn"]

    resolved_pid = project_id or result.get("project_id") or (
        thread_id.replace("proj_", "", 1) if thread_id.startswith("proj_") else ""
    )
    if resolved_pid:
        await _persist_graph_outcome(resolved_pid, result)
    return result


async def get_project_graph_state(thread_id: str) -> Optional[Dict[str, Any]]:
    """Retrieve the current saved snapshot of a thread."""
    graph = await get_orchestrator_graph()
    config = {"configurable": {"thread_id": thread_id}}
    state_snapshot = await graph.aget_state(config)
    if not state_snapshot:
        return None
    return {
        "values": state_snapshot.values,
        "next": state_snapshot.next,
        "tasks": [t.name for t in state_snapshot.tasks] if state_snapshot.tasks else [],
    }
