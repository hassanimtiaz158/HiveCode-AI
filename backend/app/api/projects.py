import hashlib
import re
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.deps import get_current_user, get_or_create_active_subscription
from app.db.session import get_db
from app.models.ledger import DeploymentRequest
from app.models.project import Decision, Message, Project, Requirement
from app.models.user import User
from app.models.version import File, Version

router = APIRouter(prefix="/projects", tags=["Projects & Versioning"])


class ProjectCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    description: str = Field(default="", max_length=2000)
    stack_profile: str = Field(default="vite-react-tailwind", max_length=50)


def _slugify(name: str, fallback: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or fallback


def _serialize_file(f: File) -> Dict[str, Any]:
    return {
        "id": str(f.id),
        "version_id": str(f.version_id),
        "path": f.path,
        "role": f.role,
        "summary": f.summary,
        "exports": list(f.exports or []),
        "imports": list(f.imports or []),
        "content_hash": f.content_hash,
        "embedding_indexed": f.embedding is not None,
        "content": f.content or "",
    }


def _serialize_version(v: Version) -> Dict[str, Any]:
    return {
        "id": str(v.id),
        "project_id": str(v.project_id),
        "n": v.n,
        "parent_n": v.parent_n,
        "requirements_n": v.requirements_n,
        "trigger_message_id": str(v.trigger_message_id) if v.trigger_message_id else None,
        "commit_sha": v.commit_sha,
        "summary": v.summary,
        "status": v.status,
        "preview_url": v.preview_url,
        "screenshot_url": (
            f"/api/v1/projects/{v.project_id}/versions/{v.n}/screenshot"
            if v.screenshot_path
            else None
        ),
        "build_result": v.build_result,
        "created_at": v.created_at.isoformat(),
        "runs": [
            {
                "id": str(r.id),
                "agent": r.agent,
                "tokens_in": r.tokens_in,
                "tokens_out": r.tokens_out,
                "cost_usd": str(r.cost_usd),
                "ok": r.ok,
                "trace_id": r.trace_id,
                "created_at": r.created_at.isoformat(),
            }
            for r in sorted(v.runs, key=lambda x: x.created_at)
        ],
        "files": [_serialize_file(f) for f in sorted(v.files, key=lambda x: x.path)],
    }


def serialize_project_full(project: Project) -> Dict[str, Any]:
    return {
        "id": str(project.id),
        "owner_id": str(project.owner_id),
        "name": project.name,
        "description": project.description or "",
        "stack_profile": project.stack_profile,
        "current_version": project.current_version,
        "current_req_version": project.current_req_version,
        "github_repo": project.github_repo,
        "live_url": project.live_url,
        "created_at": project.created_at.isoformat(),
        "updated_at": project.updated_at.isoformat(),
        "messages": [
            {
                "id": str(m.id),
                "project_id": str(m.project_id),
                "role": m.role,
                "kind": m.kind,
                "content": m.content,
                "audio_s3_key": m.audio_s3_key,
                "created_at": m.created_at.isoformat(),
            }
            for m in sorted(project.messages, key=lambda x: x.created_at)
        ],
        "requirements": [
            {
                "id": str(req.id),
                "project_id": str(req.project_id),
                "n": req.n,
                "trigger_message_id": str(req.trigger_message_id) if req.trigger_message_id else None,
                "confirmed_at": req.confirmed_at.isoformat() if req.confirmed_at else None,
                "diff": req.diff,
                "data": req.data,
            }
            for req in sorted(project.requirements, key=lambda x: x.n)
        ],
        "decisions": [
            {
                "id": str(d.id),
                "project_id": str(d.project_id),
                "topic": d.topic,
                "choice": d.choice,
                "reason": d.reason,
                "source": d.source,
                "message_id": str(d.message_id) if d.message_id else None,
                "created_at": d.created_at.isoformat(),
            }
            for d in sorted(project.decisions, key=lambda x: x.created_at)
        ],
        "versions": [_serialize_version(v) for v in sorted(project.versions, key=lambda x: x.n)],
    }


async def load_project_with_relations(
    db: AsyncSession, project_id: uuid.UUID
) -> Optional[Project]:
    stmt = (
        select(Project)
        .where(Project.id == project_id)
        .execution_options(populate_existing=True)
        .options(
            selectinload(Project.messages),
            selectinload(Project.requirements),
            selectinload(Project.decisions),
            selectinload(Project.versions).selectinload(Version.files),
            selectinload(Project.versions).selectinload(Version.runs),
        )
    )
    return (await db.execute(stmt)).scalar_one_or_none()


async def assert_project_access(
    db: AsyncSession, user: User, project: Project, allow_assigned_developer: bool = True
) -> None:
    if user.role == "admin" or project.owner_id == user.id:
        return
    if allow_assigned_developer and user.role == "developer":
        stmt = select(DeploymentRequest.id).where(
            DeploymentRequest.project_id == project.id,
            DeploymentRequest.assigned_developer_id == user.id,
        )
        if (await db.execute(stmt)).first() is not None:
            return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have access to this project.",
    )


@router.get("")
async def list_projects(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List projects owned by user, assigned to developer, or all for admin."""
    stmt = select(Project).options(
        selectinload(Project.messages),
        selectinload(Project.requirements),
        selectinload(Project.decisions),
        selectinload(Project.versions).selectinload(Version.files),
        selectinload(Project.versions).selectinload(Version.runs),
    )
    if user.role == "user":
        stmt = stmt.where(Project.owner_id == user.id)
    elif user.role == "developer":
        assigned_subq = select(DeploymentRequest.project_id).where(
            DeploymentRequest.assigned_developer_id == user.id
        )
        stmt = stmt.where(Project.id.in_(assigned_subq))

    stmt = stmt.order_by(Project.updated_at.desc())
    projects = list((await db.execute(stmt)).scalars().unique().all())
    return {"projects": [serialize_project_full(p) for p in projects]}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_project_endpoint(
    body: ProjectCreateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new website project in PostgreSQL while enforcing plan quota."""
    if user.role not in ("user", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only website owners or admins can create projects.",
        )

    if user.role == "user":
        _, plan = await get_or_create_active_subscription(db, user.id)
        count_stmt = select(func.count(Project.id)).where(Project.owner_id == user.id)
        current_count = (await db.execute(count_stmt)).scalar() or 0
        if current_count >= plan.max_projects:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Plan quota reached ({current_count}/{plan.max_projects} projects). Upgrade your plan to create more.",
            )

    proj_uuid = uuid.uuid4()
    slug = _slugify(body.name, str(proj_uuid)[:8])
    project = Project(
        id=proj_uuid,
        owner_id=user.id,
        name=body.name.strip(),
        description=body.description.strip(),
        stack_profile=body.stack_profile.strip() or "vite-react-tailwind",
        github_repo=f"hivecode-sites/{slug}",
        current_version=0,
        current_req_version=0,
    )
    db.add(project)
    await db.flush()

    if body.description.strip():
        db.add(
            Message(
                project_id=project.id,
                role="user",
                kind="chat",
                content=body.description.strip(),
            )
        )

    db.add(
        Decision(
            project_id=project.id,
            topic="Frontend Stack",
            choice=project.stack_profile,
            reason="Selected during project creation.",
            source="user",
        )
    )
    await db.commit()

    full_project = await load_project_with_relations(db, project.id)
    return {"project": serialize_project_full(full_project)}


@router.get("/{project_id}")
async def get_project_detail(
    project_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Fetch complete project detail including messages, requirements, decisions, versions, files, and runs."""
    try:
        pid = uuid.UUID(project_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid project_id UUID") from exc

    project = await load_project_with_relations(db, pid)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    await assert_project_access(db, user, project, allow_assigned_developer=True)
    return {"project": serialize_project_full(project)}


@router.get("/{project_id}/versions/{version_n}/files")
async def get_version_files(
    project_id: str,
    version_n: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Fetch source files and metadata for a specific project version."""
    try:
        pid = uuid.UUID(project_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid project_id UUID") from exc

    project = await load_project_with_relations(db, pid)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    await assert_project_access(db, user, project, allow_assigned_developer=True)

    ver = next((v for v in project.versions if v.n == version_n), None)
    if not ver:
        raise HTTPException(status_code=404, detail=f"Version v{version_n} not found")

    return {"version": _serialize_version(ver), "files": [_serialize_file(f) for f in ver.files]}


@router.post("/{project_id}/versions/{version_n}/rollback")
async def rollback_project_version(
    project_id: str,
    version_n: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new version v(N+1) cloning the file snapshot from target version vN."""
    try:
        pid = uuid.UUID(project_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid project_id UUID") from exc

    project = await load_project_with_relations(db, pid)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    await assert_project_access(db, user, project, allow_assigned_developer=False)

    target = next((v for v in project.versions if v.n == version_n), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"Target version v{version_n} not found")

    next_n = max((v.n for v in project.versions), default=0) + 1
    for v in project.versions:
        if v.n == project.current_version and v.n != version_n:
            v.status = "rolled_back"

    sha_seed = f"{project.id}:{next_n}:rollback:{target.commit_sha}"
    commit_sha = hashlib.sha1(sha_seed.encode("utf-8")).hexdigest()

    new_ver = Version(
        project_id=project.id,
        n=next_n,
        parent_n=project.current_version,
        requirements_n=target.requirements_n,
        commit_sha=commit_sha,
        summary=f"Rolled back to v{version_n} snapshot ({target.commit_sha[:7]}).",
        status="verified" if target.status in ("verified", "rolled_back") else target.status,
        preview_url=target.preview_url,
        screenshot_path=target.screenshot_path,
        build_result=target.build_result,
    )
    db.add(new_ver)
    await db.flush()

    for f in target.files:
        db.add(
            File(
                version_id=new_ver.id,
                path=f.path,
                role=f.role,
                summary=f.summary,
                exports=list(f.exports or []),
                imports=list(f.imports or []),
                content_hash=f.content_hash,
                content=f.content or "",
            )
        )

    project.current_version = next_n
    db.add(
        Message(
            project_id=project.id,
            role="system",
            kind="build_log",
            content=f"Rolled back workspace to v{version_n} as new active version v{next_n} (SHA {commit_sha[:7]}).",
        )
    )
    await db.commit()

    refreshed = await load_project_with_relations(db, project.id)
    return {"project": serialize_project_full(refreshed), "version": _serialize_version(new_ver)}


@router.get("/{project_id}/versions/{version_n}/screenshot")
async def get_version_screenshot(
    project_id: str,
    version_n: int,
    db: AsyncSession = Depends(get_db),
):
    """Serve the Playwright full-page verification screenshot for a project version."""
    try:
        pid = uuid.UUID(project_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid project_id UUID") from exc

    stmt = select(Version).where(Version.project_id == pid, Version.n == version_n)
    ver = (await db.execute(stmt)).scalar_one_or_none()
    if not ver or not ver.screenshot_path:
        raise HTTPException(status_code=404, detail="Screenshot not found")

    img_path = Path(ver.screenshot_path)
    if not img_path.exists():
        raise HTTPException(status_code=404, detail="Screenshot file missing on disk")
    return FileResponse(str(img_path), media_type="image/png")
