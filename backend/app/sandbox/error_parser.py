import re
from typing import List

# Matches TypeScript errors like: src/components/Navbar.tsx(14,5): error TS2304: ...
# or: src/components/Navbar.tsx:14:5 - error TS2304: ...
TS_FILE_REGEX = re.compile(
    r"((?:src|data|tests)/[^\s:()]+\.(?:tsx?|jsx?|json|css))(?:\(\d+,\d+\)|:\d+:\d+)?"
)
TS_CODE_REGEX = re.compile(r"error\s+(TS\d{4}):\s*(.+)")


def extract_failing_files(error_log: str) -> List[str]:
    """Extracts unique normalized project file paths from compiler/build stderr."""
    if not error_log:
        return []

    found: List[str] = []
    for match in TS_FILE_REGEX.finditer(error_log):
        path = match.group(1).replace("\\", "/")
        if path not in found:
            found.append(path)
    return found


def extract_ts_errors(error_log: str) -> List[str]:
    """Extracts structured TypeScript error codes and messages (e.g., TS2304)."""
    if not error_log:
        return []

    return [f"{m.group(1)}: {m.group(2).strip()}" for m in TS_CODE_REGEX.finditer(error_log)]