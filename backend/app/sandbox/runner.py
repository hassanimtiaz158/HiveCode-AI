import logging
import sys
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


class BaseSandboxRunner(ABC):
    """Abstract sandbox contract returning a BuildResultContract."""

    @abstractmethod
    async def execute_build(self, files: Dict[str, str]) -> BuildResultContract:
        raise NotImplementedError


class MockSandboxRunner(BaseSandboxRunner):
    """Offline/test fallback used when E2B_API_KEY is not configured or SANDBOX_PROVIDER=mock."""

    async def execute_build(self, files: Dict[str, str]) -> BuildResultContract:
        logger.info("[SANDBOX] Running MockSandboxRunner (no E2B call made).")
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

        return BuildResultContract(
            success=True,
            exit_code=0,
            tsc_passed=tsc_passed,
            lint_passed=lint_passed,
            build_passed=build_passed,
            playwright_passed=False,
            failing_files=[],
            raw_error_log=None,
        )


def get_sandbox_runner() -> BaseSandboxRunner:
    """Returns E2BSandboxRunner when configured, or MockSandboxRunner in offline/CI environments."""
    provider = (settings.sandbox_provider or "e2b").lower().strip()
    if provider == "e2b" and settings.e2b_api_key and settings.env != "test":
        return E2BSandboxRunner()
    return MockSandboxRunner()