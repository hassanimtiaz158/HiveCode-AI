from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
import pytest

from app.sandbox.error_parser import extract_failing_files, extract_ts_errors
from app.sandbox.runner import E2BSandboxRunner, load_scaffold_files
from contracts.build_result import BuildResultContract


def test_error_log_regex_parser():
    sample_stderr = """
    src/components/Navbar.tsx(14,5): error TS2304: Cannot find name 'MenuIcon'.
    src/App.tsx:22:11 - error TS2322: Type 'number' is not assignable to type 'string'.
    """
    files = extract_failing_files(sample_stderr)
    errors = extract_ts_errors(sample_stderr)

    assert files == ["src/components/Navbar.tsx", "src/App.tsx"]
    assert len(errors) == 2
    assert "TS2304" in errors[0]


def test_load_scaffold_files_contains_core_config():
    scaffold_files = load_scaffold_files()
    assert "package.json" in scaffold_files
    assert "tsconfig.json" in scaffold_files
    assert "src/main.tsx" in scaffold_files


@pytest.mark.anyio
async def test_e2b_sandbox_clean_build_mocked():
    mock_sandbox = MagicMock()
    mock_sandbox.files.write_files = AsyncMock()
    mock_sandbox.commands.run = AsyncMock(
        return_value=SimpleNamespace(exit_code=0, stdout="Build OK", stderr="")
    )

    mock_cm = MagicMock()
    mock_cm.__aenter__ = AsyncMock(return_value=mock_sandbox)
    mock_cm.__aexit__ = AsyncMock(return_value=None)

    with patch("e2b.AsyncSandbox.create", new=AsyncMock(return_value=mock_cm)):
        runner = E2BSandboxRunner(api_key="e2b_test_key")
        result = await runner.execute_build({"src/App.tsx": "export default function App() { return null; }"})

    assert isinstance(result, BuildResultContract)
    assert result.success is True
    assert result.exit_code == 0
    assert result.tsc_passed is True
    assert result.lint_passed is True
    assert result.build_passed is True
    assert result.failing_files == []


@pytest.mark.anyio
async def test_e2b_sandbox_tsc_failure_mocked():
    from e2b import CommandExitException

    mock_sandbox = MagicMock()
    mock_sandbox.files.write_files = AsyncMock()
    # 1st call (npm install) succeeds, 2nd call (tsc) fails
    mock_sandbox.commands.run = AsyncMock(
        side_effect=[
            SimpleNamespace(exit_code=0, stdout="added packages", stderr=""),
            CommandExitException(
                exit_code=2,
                stdout="src/components/Hero.tsx(10,3): error TS2304: Cannot find name 'BrokenSymbol'.",
                stderr="",
                error=None,
            ),
        ]
    )

    mock_cm = MagicMock()
    mock_cm.__aenter__ = AsyncMock(return_value=mock_sandbox)
    mock_cm.__aexit__ = AsyncMock(return_value=None)

    with patch("e2b.AsyncSandbox.create", new=AsyncMock(return_value=mock_cm)):
        runner = E2BSandboxRunner(api_key="e2b_test_key")
        result = await runner.execute_build({"src/components/Hero.tsx": "broken code"})

    assert result.success is False
    assert result.exit_code == 2
    assert result.tsc_passed is False
    assert result.build_passed is False
    assert "src/components/Hero.tsx" in result.failing_files
    assert "TS2304" in (result.raw_error_log or "")