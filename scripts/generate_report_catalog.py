#!/usr/bin/env python3
"""Generate reports.json from Reports/YYYY/MM, newest report first."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
REPORT_DIR = ROOT / "Reports"
OUTPUT = ROOT / "reports.json"
DATE_RE = re.compile(r"(20\d{2})[-_]?([01]\d)[-_]?([0-3]\d)")


def date_key(path: Path) -> str:
    match = DATE_RE.search(path.name)
    if match:
        return "-".join(match.groups())
    # Fall back to the YYYY/MM directory for consistently archived files.
    if len(path.parts) >= 3 and path.parts[-3].isdigit() and path.parts[-2].isdigit():
        return f"{path.parts[-3]}-{path.parts[-2]}-00"
    return ""


files = []
if REPORT_DIR.exists():
    for path in REPORT_DIR.rglob("*"):
        if path.is_file() and path.suffix.lower() in {".html", ".htm"}:
            files.append(path.relative_to(ROOT).as_posix())
files.sort(key=lambda name: (date_key(Path(name)), name.lower()), reverse=True)
OUTPUT.write_text(json.dumps(files, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Generated {OUTPUT.name} with {len(files)} report(s)")
for item in files:
    print(f" - {item}")
