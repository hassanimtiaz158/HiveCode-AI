import shutil
import sys
import uuid
from pathlib import Path
import pytest

from app.agents.fixer import fix_failing_files
from app.sandbox.runner import PREVIEWS_ROOT, LocalSandboxRunner


@pytest.mark.anyio
async def test_phase12_fixer_deterministic_repair():
    broken_files = {
        "src/App.tsx": 'import React from "react";\nimport { Star, Phone } from "lucide-react";\nimport { siteData } from "../data/site";\nexport default function App() { const items = siteData.items || []; return <div>{items.map((item) => <span key={item}><Star /><Rocket /></span>)}</div>; }\n',
    }
    err_log = (
        "src/App.tsx(1,8): error TS6133: 'React' is declared but its value is never read.\n"
        "src/App.tsx(2,16): error TS6133: 'Phone' is declared but its value is never read.\n"
        "src/App.tsx(3,10): error TS2305: Module '\"../data/site\"' has no exported member 'siteData'.\n"
        "src/App.tsx(4,54): error TS7006: Parameter 'item' implicitly has an 'any' type.\n"
        "src/App.tsx(4,80): error TS2304: Cannot find name 'Rocket'."
    )
    repaired, patched, telemetry = await fix_failing_files(
        files=broken_files,
        error_log=err_log,
        failing_files=["src/App.tsx"],
        attempt=1,
    )
    assert "src/App.tsx" in patched
    assert "Rocket" in repaired["src/App.tsx"]
    assert "Phone" not in repaired["src/App.tsx"]
    assert "import siteData from" in repaired["src/App.tsx"]
    assert telemetry["attempt"] == 1


@pytest.mark.anyio
async def test_phase12_fixer_resolves_component_ts2305_default_vs_named():
    broken_files = {
        "src/App.tsx": 'import { FeaturedProducts } from "./components/FeaturedProducts";\nexport default function App() { return <FeaturedProducts />; }\n',
        "src/components/FeaturedProducts.tsx": "export default function FeaturedProducts() { return <section>Featured</section>; }\n",
    }
    err_log = (
        'src/App.tsx(1,10): error TS2305: Module \'"./components/FeaturedProducts"\' '
        "has no exported member 'FeaturedProducts'."
    )
    repaired, patched, _ = await fix_failing_files(
        files=broken_files,
        error_log=err_log,
        failing_files=["src/App.tsx"],
        attempt=1,
    )
    assert "src/App.tsx" in patched
    assert 'import FeaturedProducts from "./components/FeaturedProducts";' in repaired["src/App.tsx"]


@pytest.mark.anyio
async def test_local_sandbox_builds_runs_playwright_and_captures_preview():
    pid = f"test_{uuid.uuid4().hex[:8]}"
    runner = LocalSandboxRunner(project_id=pid, version_tag="v1")
    try:
        result = await runner.execute_build(
            {
                "data/site.json": '{"businessName": "Test Bakery", "tagline": "Fresh Bread"}',
                "src/App.tsx": (
                    'import site from "../data/site.json";\n'
                    "export default function App() {\n"
                    '  return <main className="p-8"><h1>{site.businessName}</h1><p>{site.tagline}</p></main>;\n'
                    "}\n"
                ),
            }
        )
        assert result.success is True, f"Sandbox failed: {result.raw_error_log}"
        assert result.tsc_passed is True
        assert result.lint_passed is True
        assert result.build_passed is True
        assert result.playwright_passed is True
        assert result.preview_url == f"/previews/{pid}/v1/"
        assert result.screenshot_s3_key is not None
        assert Path(result.screenshot_s3_key).exists()
    finally:
        build_dir = PREVIEWS_ROOT / pid / "v1"
        nm = build_dir / "node_modules"
        if nm.exists() or nm.is_symlink():
            if sys.platform == "win32":
                import subprocess

                subprocess.run(f'rmdir "{nm}"', shell=True, capture_output=True)
            else:
                nm.unlink(missing_ok=True)
        shutil.rmtree(PREVIEWS_ROOT / pid, ignore_errors=True)
