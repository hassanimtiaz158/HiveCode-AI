import json
import logging
import re
from typing import Any, Dict, List, Optional, Tuple

from app.agents.coder import extract_clean_code, validate_file_syntax
from app.core.llm import call_llm
from app.sandbox.error_parser import extract_failing_files, extract_ts_errors

logger = logging.getLogger("app.agents.fixer")

FIXER_SYSTEM_PROMPT = """You are the Autonomous Self-Healing Fixer Agent for Voice-to-Website AI (Phase 12).
Your mission is to fix compilation, linting, build, or Playwright runtime errors in a TypeScript/React (vite-react-tailwind) project with surgical precision.

STRICT RULES:
1. You will receive ONLY the failing file(s) and the terminal error log.
2. Fix ONLY the root cause of the error(s) without removing existing features or breaking exports/imports.
3. Ensure unused imports (like `import React from "react";` when unused under react-jsx) are removed.
4. Ensure all lucide-react icon imports exist and TypeScript prop/state types are valid (explicitly type callback parameters like `(item: any)` if TS7006 occurs).
5. JSON files (like `data/site.json`) ONLY have a default export in TypeScript: ALWAYS use `import siteData from "../../data/site.json"` (or `"../data/site.json"` from `src/`), NEVER named import `import { siteData } ...`.
6. Return ONLY a valid JSON object mapping each modified file path to its complete updated file content:
{
  "fixes": {
    "src/components/Hero.tsx": "...complete fixed file content..."
  }
}
"""


def _deterministic_repair(
    path: str, content: str, error_log: str, all_files: Optional[Dict[str, str]] = None
) -> str:
    """Apply safe deterministic repairs when offline or LLM fallback is active."""
    fixed = content

    # Fix ANY TS6133: '<Symbol>' is declared but its value is never read
    if "TS6133" in error_log:
        unused_syms = set(re.findall(r"TS6133:\s*'([A-Za-z_]\w*)' is declared but", error_log))
        for sym in unused_syms:
            fixed = re.sub(
                rf'^\s*import\s+{re.escape(sym)}\s+from\s+["\'][^"\']+["\'];?\s*\n?',
                "",
                fixed,
                flags=re.MULTILINE,
            )

            def _strip_named_import(m: re.Match, target_sym: str = sym) -> str:
                items = [s.strip() for s in m.group(1).split(",") if s.strip() and s.strip() != target_sym]
                if not items:
                    return ""
                return f"import {{ {', '.join(items)} }} from {m.group(2)};\n"

            fixed = re.sub(
                rf'^\s*import\s*\{{([^}}]*\b{re.escape(sym)}\b[^}}]*)\}}\s*from\s*(["\'][^"\']+["\']);?\s*\n?',
                _strip_named_import,
                fixed,
                flags=re.MULTILINE,
            )

    # Fix TS2305: Module '.../data/site' has no exported member 'siteData' (JSON must use default import)
    if "TS2305" in error_log or "data/site" in error_log:
        fixed = re.sub(
            r'import\s*\{\s*([A-Za-z_]\w*)\s*\}\s*from\s*(["\'])([^"\']*data/site)(?:\.json)?\2',
            r'import \1 from \2\3.json\2',
            fixed,
        )

    # Fix TS2305 on local TS/TSX modules (e.g. import { FeaturedProducts } from "./components/FeaturedProducts" when target only has export default)
    if "TS2305" in error_log and all_files:
        ts2305_matches = re.findall(
            r'TS2305:\s*Module\s*[\'"]+"?(\.[^\'"]+?)"?[\'"]+\s*has no exported member\s*[\'"]([A-Za-z_]\w*)[\'"]',
            error_log,
        )
        base_dir = path.rsplit("/", 1)[0] if "/" in path else ""
        for raw_mod, member in ts2305_matches:
            if "data/site" in raw_mod:
                continue
            rel = raw_mod.lstrip("./")
            candidates = [
                f"{base_dir}/{rel}.tsx" if base_dir else f"{rel}.tsx",
                f"{base_dir}/{rel}.ts" if base_dir else f"{rel}.ts",
                f"src/{rel}.tsx",
                f"src/{rel}.ts",
            ]
            target_file = next((c.replace("//", "/") for c in candidates if c.replace("//", "/") in all_files), None)
            if target_file and "export default" in all_files[target_file]:
                fixed = re.sub(
                    rf'^\s*import\s*\{{\s*{re.escape(member)}\s*\}}\s*from\s*(["\']){re.escape(raw_mod)}\1;?',
                    f'import {member} from "{raw_mod}";',
                    fixed,
                    flags=re.MULTILINE,
                )

    # Fix TS2613 / TS2614: Module has no default export when named export exists in target module
    if ("TS2613" in error_log or "TS2614" in error_log) and all_files:
        default_err_mods = re.findall(
            r'(?:TS2613|TS2614):\s*Module\s*[\'"]+"?(\.[^\'"]+?)"?[\'"]+\s*has no default export',
            error_log,
        )
        base_dir = path.rsplit("/", 1)[0] if "/" in path else ""
        for raw_mod in default_err_mods:
            rel = raw_mod.lstrip("./")
            candidates = [
                f"{base_dir}/{rel}.tsx" if base_dir else f"{rel}.tsx",
                f"src/{rel}.tsx",
            ]
            target_file = next((c.replace("//", "/") for c in candidates if c.replace("//", "/") in all_files), None)
            comp_guess = rel.rsplit("/", 1)[-1]
            if target_file and re.search(rf'export\s+(?:function|const|class)\s+{re.escape(comp_guess)}\b', all_files[target_file]):
                fixed = re.sub(
                    rf'^\s*import\s+([A-Za-z_]\w*)\s+from\s*(["\']){re.escape(raw_mod)}\2;?',
                    rf'import {{ \1 }} from "{raw_mod}";',
                    fixed,
                    flags=re.MULTILINE,
                )

    # Fix TS7006: Parameter 'x' implicitly has an 'any' type
    if "TS7006" in error_log:
        implicit_params = set(re.findall(r"Parameter '([A-Za-z_]\w*)' implicitly has an 'any' type", error_log))
        for param in implicit_params:
            fixed = re.sub(
                rf'\(\s*{re.escape(param)}\s*\)\s*=>',
                f'({param}: any) =>',
                fixed,
            )
            fixed = re.sub(
                rf'\(\s*{re.escape(param)}\s*,\s*([A-Za-z_]\w*)\s*\)\s*=>',
                rf'({param}: any, \1: number) =>',
                fixed,
            )

    # Fix TS2307: Cannot find module './components/Missing' when importing non-existent local component
    if "TS2307" in error_log and all_files:
        missing_mods = re.findall(r"Cannot find module '(\./[^']+)'", error_log)
        for mod in missing_mods:
            resolved_tsx = ("src/" + mod.lstrip("./") + ".tsx").replace("//", "/")
            if resolved_tsx not in all_files:
                comp_name = mod.rsplit("/", 1)[-1]
                fixed = re.sub(rf'^\s*import\s+[^\n]*{re.escape(mod)}[^\n]*\n?', "", fixed, flags=re.MULTILINE)
                fixed = re.sub(rf'^\s*<{re.escape(comp_name)}\s*/>\s*\n?', "", fixed, flags=re.MULTILINE)

    # Fix missing lucide-react icon identifiers if TS2304 mentions a common icon
    missing_icons = re.findall(r"Cannot find name '([A-Z][A-Za-z0-9]+)'", error_log)
    if missing_icons and "lucide-react" in fixed:
        match = re.search(r'import\s*\{([^}]+)\}\s*from\s*["\']lucide-react["\']', fixed)
        if match:
            existing = [s.strip() for s in match.group(1).split(",") if s.strip()]
            for icon in missing_icons:
                if icon not in existing:
                    existing.append(icon)
            fixed = fixed[:match.start(1)] + ", ".join(existing) + fixed[match.end(1):]

    return fixed


async def fix_failing_files(
    files: Dict[str, str],
    error_log: str,
    failing_files: Optional[List[str]] = None,
    attempt: int = 1,
    previous_errors: Optional[List[str]] = None,
) -> Tuple[Dict[str, str], List[str], Dict[str, Any]]:
    """
    Phase 12 targeted self-healing repair:
    Delivers strictly the failing files and compiler/Playwright errors to the LLM,
    validates syntax, and returns updated files dict + list of patched paths + telemetry.
    """
    updated_files = dict(files or {})
    parsed_failing = list(failing_files or []) or extract_failing_files(error_log)
    ts_errors = extract_ts_errors(error_log)

    # Fallback to core files if error parser couldn't identify a specific path
    target_paths = [p for p in parsed_failing if p in updated_files]
    for raw_mod in re.findall(r'Module\s*[\'"]+"?(\.[^\'"]+?)"?[\'"]+', error_log):
        rel = raw_mod.lstrip("./")
        for cand in (f"src/{rel}.tsx", f"src/{rel}.ts"):
            norm = cand.replace("//", "/")
            if norm in updated_files and norm not in target_paths:
                target_paths.append(norm)
    if not target_paths:
        target_paths = [p for p in ("src/App.tsx", "data/site.json") if p in updated_files]
    if not target_paths:
        target_paths = list(updated_files.keys())[:3]

    if not target_paths:
        return updated_files, [], {"patched": 0, "ts_errors": ts_errors}

    context_blocks = "\n\n".join(
        f"=== FILE: {path} ===\n{updated_files[path]}" for path in target_paths
    )
    if (
        "data/site" in error_log or "TS2305" in error_log or "TS2339" in error_log
    ) and "data/site.json" in updated_files and "data/site.json" not in target_paths:
        context_blocks += f"\n\n=== REFERENCE DATA FILE: data/site.json ===\n{updated_files['data/site.json'][:2500]}"
    history_note = ""
    if previous_errors:
        history_note = "\nPrevious attempt errors (avoid oscillating):\n" + "\n".join(previous_errors[-2:])

    user_prompt = (
        f"Attempt {attempt}/3.\n"
        f"Available Project Files: {json.dumps(sorted(updated_files.keys()))}\n"
        f"Structured TS Errors: {json.dumps(ts_errors)}\n"
        f"Terminal Error Log:\n{error_log[:3500]}\n"
        f"{history_note}\n\n"
        f"Failing Files:\n{context_blocks}"
    )

    fallback_fixes = {
        path: _deterministic_repair(path, updated_files[path], error_log, all_files=updated_files)
        for path in target_paths
    }

    response = await call_llm(
        system_prompt=FIXER_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.1,
        json_mode=True,
        fallback_data={"fixes": fallback_fixes},
    )

    fixes = response.get("fixes", {}) if isinstance(response, dict) else {}
    patched_paths: List[str] = []
    for path, new_content in fixes.items():
        if path in updated_files and isinstance(new_content, str):
            cleaned = extract_clean_code(new_content)
            cleaned = _deterministic_repair(path, cleaned, error_log, all_files=updated_files)
            ok, err = validate_file_syntax(path, cleaned)
            if ok:
                updated_files[path] = cleaned
                patched_paths.append(path)
            else:
                logger.warning(f"[FIXER] Syntax validation rejected patch for {path}: {err}")

    for path in target_paths:
        if path not in patched_paths and fallback_fixes.get(path) != updated_files[path]:
            updated_files[path] = fallback_fixes[path]
            patched_paths.append(path)

    return updated_files, patched_paths, {
        "attempt": attempt,
        "target_paths": target_paths,
        "patched_paths": patched_paths,
        "ts_errors": ts_errors,
    }
