import asyncio
import logging
import os
import shutil
import socket
import subprocess
import sys
import time
import urllib.request
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Dict, List, Optional

from app.core.config import settings
from app.sandbox.error_parser import extract_failing_files

_ROOT = str(Path(__file__).resolve().parents[3])
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

from contracts.build_result import BuildResultContract

logger = logging.getLogger("app.sandbox.runner")

SCAFFOLD_DIR = Path(__file__).resolve().parents[3] / "scaffolds" / "vite-react-tailwind"
PREVIEWS_ROOT = Path(__file__).resolve().parents[2] / "previews"
SANDBOX_WORK_DIR = "/home/user/app"
IGNORED_DIRS = {"node_modules", "dist", ".git", ".vite"}


def load_scaffold_files(scaffold_dir: Path = SCAFFOLD_DIR) -> Dict[str, str]:
    """Loads all base files from the pinned vite-react-tailwind scaffold."""
    files: Dict[str, str] = {}
    if not scaffold_dir.exists():
        logger.warning(f"Scaffold directory not found at {scaffold_dir}")
        return files

    for file_path in scaffold_dir.rglob("*"):
        if file_path.is_file() and not any(part in IGNORED_DIRS for part in file_path.parts):
            rel_path = file_path.relative_to(scaffold_dir).as_posix()
            files[rel_path] = file_path.read_text(encoding="utf-8")
    return files


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _run_cmd_sync(command: str, cwd: Path, timeout: int = 180) -> tuple[int, str]:
    """Run a shell command synchronously (safe on WindowsSelectorEventLoopPolicy)."""
    env = os.environ.copy()
    env.setdefault("CI", "true")
    proc = subprocess.run(
        command,
        cwd=str(cwd),
        shell=True,
        capture_output=True,
        text=True,
        timeout=timeout,
        env=env,
        encoding="utf-8",
        errors="replace",
    )
    output = f"{proc.stdout or ''}\n{proc.stderr or ''}".strip()
    return proc.returncode, output


class BaseSandboxRunner(ABC):
    """Abstract sandbox contract returning a BuildResultContract."""

    @abstractmethod
    async def execute_build(self, files: Dict[str, str]) -> BuildResultContract:
        raise NotImplementedError


class MockSandboxRunner(BaseSandboxRunner):
    """Offline/test fallback used in pytest or when SANDBOX_PROVIDER=mock."""

    async def execute_build(self, files: Dict[str, str]) -> BuildResultContract:
        logger.info("[SANDBOX] Running MockSandboxRunner (no E2B/local build executed).")
        return BuildResultContract(
            success=True,
            exit_code=0,
            tsc_passed=True,
            lint_passed=True,
            build_passed=True,
            playwright_passed=False,
            failing_files=[],
            raw_error_log=None,
        )


class LocalSandboxRunner(BaseSandboxRunner):
    """
    Executes isolated TypeScript, lint, Vite production build, Express preview server,
    and headless Playwright visual/functional verification locally (Phase 11 & 12),
    publishing built output + preview.png under backend/previews/{project_id}/{version_tag}/.
    """

    def __init__(
        self,
        project_id: str = "preview",
        version_tag: str = "latest",
        timeout: Optional[int] = None,
    ):
        self.project_id = (project_id or "preview").replace("..", "_")
        self.version_tag = (version_tag or "latest").replace("..", "_")
        self.timeout = timeout or settings.sandbox_timeout_seconds or 180

    def _prepare_workspace(self, build_dir: Path, files: Dict[str, str]) -> None:
        if build_dir.exists():
            # Unlink junction/symlink node_modules cleanly before rmtree
            nm = build_dir / "node_modules"
            if nm.exists() or nm.is_symlink():
                if sys.platform == "win32":
                    subprocess.run(f'rmdir "{nm}"', shell=True, capture_output=True)
                else:
                    nm.unlink(missing_ok=True)
            shutil.rmtree(build_dir, ignore_errors=True)
        build_dir.mkdir(parents=True, exist_ok=True)

        merged_files = load_scaffold_files()
        for rel_path, content in (files or {}).items():
            clean_rel = rel_path.lstrip("/").replace("\\", "/")
            merged_files[clean_rel] = content

        for rel_path, content in merged_files.items():
            dest = build_dir / rel_path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(content, encoding="utf-8")

        scaffold_nm = SCAFFOLD_DIR / "node_modules"
        target_nm = build_dir / "node_modules"
        if scaffold_nm.exists() and not target_nm.exists():
            if sys.platform == "win32":
                subprocess.run(
                    f'mklink /J "{target_nm}" "{scaffold_nm}"',
                    shell=True,
                    capture_output=True,
                )
            else:
                os.symlink(str(scaffold_nm), str(target_nm))

    async def execute_build(self, files: Dict[str, str]) -> BuildResultContract:
        build_dir = PREVIEWS_ROOT / self.project_id / self.version_tag
        await asyncio.to_thread(self._prepare_workspace, build_dir, files)

        logs: List[str] = []

        # Stage 2: Install dependencies only if node_modules wasn't linked
        if not (build_dir / "node_modules").exists():
            exit_code, out = await asyncio.to_thread(
                _run_cmd_sync, "npm install --no-audit --no-fund", build_dir, self.timeout
            )
            logs.append(f"[INSTALL exit={exit_code}]\n{out}")
            if exit_code != 0:
                return BuildResultContract(
                    success=False,
                    exit_code=exit_code,
                    tsc_passed=False,
                    lint_passed=False,
                    build_passed=False,
                    playwright_passed=False,
                    failing_files=extract_failing_files(out),
                    raw_error_log="\n".join(logs),
                )

        # Stage 3a: TypeScript strict type checking
        exit_code, out = await asyncio.to_thread(
            _run_cmd_sync, "npx tsc --noEmit", build_dir, self.timeout
        )
        logs.append(f"[TSC exit={exit_code}]\n{out}")
        if exit_code != 0:
            return BuildResultContract(
                success=False,
                exit_code=exit_code,
                tsc_passed=False,
                lint_passed=False,
                build_passed=False,
                playwright_passed=False,
                failing_files=extract_failing_files(out),
                raw_error_log="\n".join(logs),
            )

        # Stage 3b: Lint check
        exit_code, out = await asyncio.to_thread(
            _run_cmd_sync, "npm run lint", build_dir, self.timeout
        )
        logs.append(f"[LINT exit={exit_code}]\n{out}")
        if exit_code != 0:
            return BuildResultContract(
                success=False,
                exit_code=exit_code,
                tsc_passed=True,
                lint_passed=False,
                build_passed=False,
                playwright_passed=False,
                failing_files=extract_failing_files(out),
                raw_error_log="\n".join(logs),
            )

        # Stage 4: Production Vite build
        exit_code, out = await asyncio.to_thread(
            _run_cmd_sync, "npm run build", build_dir, self.timeout
        )
        logs.append(f"[BUILD exit={exit_code}]\n{out}")
        if exit_code != 0:
            return BuildResultContract(
                success=False,
                exit_code=exit_code,
                tsc_passed=True,
                lint_passed=True,
                build_passed=False,
                playwright_passed=False,
                failing_files=extract_failing_files(out),
                raw_error_log="\n".join(logs),
            )

        # Stage 5: Boot Express preview server & run headless Playwright verification + screenshot
        pw_ok, pw_log, screenshot_path = await asyncio.to_thread(
            self._run_playwright_verification, build_dir
        )
        logs.append(f"[PLAYWRIGHT ok={pw_ok}]\n{pw_log}")
        if not pw_ok:
            return BuildResultContract(
                success=False,
                exit_code=1,
                tsc_passed=True,
                lint_passed=True,
                build_passed=True,
                playwright_passed=False,
                failing_files=extract_failing_files(pw_log),
                raw_error_log="\n".join(logs),
            )

        # Publish dist/ files right inside build_dir so FastAPI /previews/{project_id}/{version_tag}/ serves index.html
        dist_dir = build_dir / "dist"
        if dist_dir.exists():
            for item in dist_dir.iterdir():
                target = build_dir / item.name
                if item.is_dir():
                    if target.exists():
                        shutil.rmtree(target, ignore_errors=True)
                    shutil.copytree(item, target)
                else:
                    shutil.copy2(item, target)

        preview_url = f"/previews/{self.project_id}/{self.version_tag}/"
        return BuildResultContract(
            success=True,
            exit_code=0,
            tsc_passed=True,
            lint_passed=True,
            build_passed=True,
            playwright_passed=True,
            failing_files=[],
            raw_error_log=None,
            preview_url=preview_url,
            screenshot_s3_key=str(screenshot_path) if screenshot_path else None,
        )

    def _run_playwright_verification(self, build_dir: Path) -> tuple[bool, str, Optional[Path]]:
        port = _find_free_port()
        env = os.environ.copy()
        env["PORT"] = str(port)
        screenshot_path = build_dir / "preview.png"

        server_proc = subprocess.Popen(
            ["node", "server/index.js"],
            cwd=str(build_dir),
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        try:
            # Wait up to 15s for Express server health check
            healthy = False
            for _ in range(30):
                if server_proc.poll() is not None:
                    break
                try:
                    with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=1) as r:
                        if r.status == 200:
                            healthy = True
                            break
                except Exception:
                    time.sleep(0.5)

            if not healthy:
                err_out = ""
                try:
                    _, stderr_b = server_proc.communicate(timeout=2)
                    err_out = stderr_b.decode("utf-8", errors="replace")
                except Exception:
                    pass
                return False, f"Preview server failed to boot on port {port}. {err_out}", None

            verify_script = build_dir / "_verify_playwright.mjs"
            verify_script.write_text(
                f"""import {{ chromium }} from "playwright";
const url = "http://127.0.0.1:{port}";
const browser = await chromium.launch({{ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] }});
const page = await browser.newPage({{ viewport: {{ width: 1280, height: 800 }} }});
const errors = [];
page.on("console", (m) => {{ if (m.type() === "error") errors.push(m.text()); }});
page.on("pageerror", (e) => errors.push(e.message));
const res = await page.goto(url, {{ waitUntil: "networkidle", timeout: 30000 }});
if (!res || res.status() !== 200) throw new Error("Unexpected HTTP status: " + (res ? res.status() : "none"));
const title = (await page.title()).trim();
if (!title) throw new Error("Empty document title");
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
if (overflow) throw new Error("Horizontal layout overflow detected");
if (errors.length > 0) throw new Error("Console/page errors: " + errors.join(" | "));
await page.screenshot({{ path: {repr(str(screenshot_path))}, fullPage: true }});
await browser.close();
console.log("PLAYWRIGHT_OK title=" + title);
""",
                encoding="utf-8",
            )
            exit_code, out = _run_cmd_sync("node _verify_playwright.mjs", build_dir, timeout=60)
            verify_script.unlink(missing_ok=True)
            return exit_code == 0, out, screenshot_path if exit_code == 0 else None
        finally:
            if server_proc.poll() is None:
                server_proc.terminate()
                try:
                    server_proc.wait(timeout=3)
                except Exception:
                    server_proc.kill()


class E2BSandboxRunner(BaseSandboxRunner):
    """Executes untrusted generated React/TypeScript builds inside an E2B Firecracker microVM."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        template: Optional[str] = None,
        timeout: Optional[int] = None,
    ):
        self.api_key = (api_key or settings.e2b_api_key or "").strip()
        self.template = (template or settings.e2b_template or "").strip() or None
        self.timeout = timeout or settings.sandbox_timeout_seconds or 300

    async def _run_stage(self, sandbox, command: str) -> tuple[int, str]:
        """Runs a shell stage inside E2B and returns (exit_code, combined_output)."""
        from e2b import CommandExitException

        try:
            res = await sandbox.commands.run(command, cwd=SANDBOX_WORK_DIR, timeout=self.timeout)
            output = f"{res.stdout or ''}\n{res.stderr or ''}".strip()
            return res.exit_code, output
        except CommandExitException as exc:
            output = f"{exc.stdout or ''}\n{exc.stderr or ''}".strip()
            return exc.exit_code or 1, output

    async def execute_build(self, files: Dict[str, str]) -> BuildResultContract:
        if not self.api_key:
            raise ValueError("E2B_API_KEY is required to run E2BSandboxRunner.")

        from e2b import AsyncSandbox

        # Merge scaffold boilerplate + AI-generated files
        merged_files = load_scaffold_files()
        for rel_path, content in (files or {}).items():
            clean_rel = rel_path.lstrip("/").replace("\\", "/")
            merged_files[clean_rel] = content

        create_kwargs = {"api_key": self.api_key, "timeout": self.timeout}
        if self.template:
            create_kwargs["template"] = self.template

        tsc_passed = False
        lint_passed = False
        build_passed = False
        playwright_passed = False
        preview_url: Optional[str] = None
        logs: List[str] = []

        logger.info(f"[E2B] Provisioning microVM for {len(merged_files)} project files...")
        async with await AsyncSandbox.create(**create_kwargs) as sandbox:
            # Stage 1: Upload files into microVM
            write_payload = [
                {"path": f"{SANDBOX_WORK_DIR}/{rel_path}", "data": content}
                for rel_path, content in merged_files.items()
            ]
            await sandbox.files.write_files(write_payload)

            # Stage 2: Install dependencies (uses pre-cached /root/.cache/node_modules if available)
            install_cmd = (
                "if [ -d /root/.cache/node_modules ]; then ln -s /root/.cache/node_modules node_modules; "
                "else npm install --no-audit --no-fund; fi"
            )
            exit_code, out = await self._run_stage(sandbox, install_cmd)
            logs.append(f"[INSTALL exit={exit_code}]\n{out}")
            if exit_code != 0:
                return BuildResultContract(
                    success=False,
                    exit_code=exit_code,
                    tsc_passed=False,
                    lint_passed=False,
                    build_passed=False,
                    playwright_passed=False,
                    failing_files=extract_failing_files(out),
                    raw_error_log="\n".join(logs),
                )

            # Stage 3a: TypeScript strict type checking
            exit_code, out = await self._run_stage(sandbox, "npx tsc --noEmit")
            logs.append(f"[TSC exit={exit_code}]\n{out}")
            if exit_code != 0:
                return BuildResultContract(
                    success=False,
                    exit_code=exit_code,
                    tsc_passed=False,
                    lint_passed=False,
                    build_passed=False,
                    playwright_passed=False,
                    failing_files=extract_failing_files(out),
                    raw_error_log="\n".join(logs),
                )
            tsc_passed = True

            # Stage 3b: Lint check
            exit_code, out = await self._run_stage(sandbox, "npm run lint")
            logs.append(f"[LINT exit={exit_code}]\n{out}")
            if exit_code != 0:
                return BuildResultContract(
                    success=False,
                    exit_code=exit_code,
                    tsc_passed=True,
                    lint_passed=False,
                    build_passed=False,
                    playwright_passed=False,
                    failing_files=extract_failing_files(out),
                    raw_error_log="\n".join(logs),
                )
            lint_passed = True

            # Stage 4: Production Vite build (memory capped for 2GB microVMs)
            exit_code, out = await self._run_stage(
                sandbox, "NODE_OPTIONS=--max-old-space-size=1536 npm run build"
            )
            logs.append(f"[BUILD exit={exit_code}]\n{out}")
            if exit_code != 0:
                return BuildResultContract(
                    success=False,
                    exit_code=exit_code,
                    tsc_passed=True,
                    lint_passed=True,
                    build_passed=False,
                    playwright_passed=False,
                    failing_files=extract_failing_files(out),
                    raw_error_log="\n".join(logs),
                )
            build_passed = True

            # Stage 5: Start Express server & run Playwright smoke tests inside E2B
            stage5_cmd = (
                "mkdir -p /tmp/artifacts && "
                "(PORT=4173 node server/index.js > /tmp/server.log 2>&1 &) && "
                "sleep 2 && npx playwright test tests/smoke.spec.ts"
            )
            exit_code, out = await self._run_stage(sandbox, stage5_cmd)
            logs.append(f"[PLAYWRIGHT exit={exit_code}]\n{out}")
            if exit_code == 0:
                playwright_passed = True
                if hasattr(sandbox, "get_host"):
                    host = sandbox.get_host(4173)
                    if isinstance(host, str) and host:
                        preview_url = f"https://{host}"

        return BuildResultContract(
            success=True,
            exit_code=0,
            tsc_passed=tsc_passed,
            lint_passed=lint_passed,
            build_passed=build_passed,
            playwright_passed=playwright_passed,
            failing_files=[],
            raw_error_log=None,
            preview_url=preview_url,
        )


def get_sandbox_runner(
    project_id: str = "preview",
    version_tag: str = "latest",
) -> BaseSandboxRunner:
    """
    Returns:
    - MockSandboxRunner when ENV=test or SANDBOX_PROVIDER=mock
    - E2BSandboxRunner when SANDBOX_PROVIDER=e2b and E2B_API_KEY is configured
    - LocalSandboxRunner otherwise (builds & runs Playwright locally with preview hosting)
    """
    provider = (settings.sandbox_provider or "").lower().strip()
    if settings.env == "test" or provider == "mock":
        return MockSandboxRunner()
    if provider == "e2b" and settings.e2b_api_key:
        return E2BSandboxRunner()
    return LocalSandboxRunner(project_id=project_id, version_tag=version_tag)
