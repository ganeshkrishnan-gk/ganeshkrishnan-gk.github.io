#!/usr/bin/env python3
"""Generate reports.json from the repository's Report folder."""
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
REPORT_DIR = ROOT / "Report"
OUTPUT = ROOT / "reports.json"

def date_key(path: Path):
    match = re.search(r"(20\d{2})[-_]?([01]\d)[-_]?([0-3]\d)", path.name)
    if match:
        return f"{match.group(1)}-{match.group(2)}-{match.group(3)}"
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
