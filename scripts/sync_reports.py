#!/usr/bin/env python3
"""Mirror flat Dropbox HTML reports into Reports/YYYY/MM in the repository."""
from __future__ import annotations

import re
import shutil
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPORT_DIR = ROOT / "Reports"
STAGING_DIR = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / ".dropbox-staging"
DATE_PATTERN = re.compile(r"(?<!\d)(20\d{2})[-_]?([01]\d)[-_]?([0-3]\d)(?!\d)")


def report_date(filename: str) -> date:
    match = DATE_PATTERN.search(filename)
    if not match:
        raise ValueError(f"Report filename has no YYYY-MM-DD date: {filename}")
    try:
        return date(*(int(part) for part in match.groups()))
    except ValueError as exc:
        raise ValueError(f"Invalid report date in filename: {filename}") from exc


def main() -> None:
    if not STAGING_DIR.is_dir():
        raise SystemExit(f"Staging directory does not exist: {STAGING_DIR}")

    incoming = [p for p in STAGING_DIR.rglob("*") if p.is_file() and p.suffix.lower() in {".html", ".htm"}]
    if not incoming:
        raise SystemExit("No HTML reports found in Dropbox staging; refusing to delete the existing archive.")

    desired: dict[str, Path] = {}
    for source in incoming:
        day = report_date(source.name)
        relative = Path(f"{day.year:04d}") / f"{day.month:02d}" / source.name
        key = relative.as_posix()
        if key in desired:
            raise SystemExit(f"Duplicate report filename in Dropbox: {source.name}")
        desired[key] = source

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    for relative, source in desired.items():
        destination = REPORT_DIR / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        if not destination.exists() or source.read_bytes() != destination.read_bytes():
            shutil.copy2(source, destination)
            print(f"Updated: Reports/{relative}")

    # Mirror semantics: remove archived HTML reports no longer present in Dropbox.
    keep = { (REPORT_DIR / relative).resolve() for relative in desired }
    for existing in REPORT_DIR.rglob("*"):
        if existing.is_file() and existing.suffix.lower() in {".html", ".htm"} and existing.resolve() not in keep:
            print(f"Deleted (no longer in Dropbox): {existing.relative_to(ROOT)}")
            existing.unlink()

    # Remove empty year/month folders left behind by mirrored deletions.
    for folder in sorted((p for p in REPORT_DIR.rglob("*") if p.is_dir()), key=lambda p: len(p.parts), reverse=True):
        try:
            folder.rmdir()
        except OSError:
            pass

    print(f"Dropbox mirror complete: {len(desired)} report(s).")


if __name__ == "__main__":
    main()
