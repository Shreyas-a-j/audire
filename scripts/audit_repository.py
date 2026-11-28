"""Submission/credential guard. Reports locations only, never secret values."""

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def nonempty_credentials(text: str) -> list[str]:
    return [
        name
        for name, value in re.findall(r"(?m)^([A-Z][A-Z0-9_]*)=(.*)$", text)
        if name.endswith(("API_KEY", "AUTH_TOKEN")) and value.strip().strip("\"'")
    ]


def audit() -> dict:
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    production = [
        name
        for name in tracked
        if name
        and (
            name.startswith("backend/app/")
            and name.endswith(".py")
            or name.startswith(("frontend/app/", "frontend/components/", "frontend/lib/"))
            and name.endswith((".ts", ".tsx", ".css"))
        )
    ]
    source_lines = sum(len((ROOT / name).read_text().splitlines()) for name in production)
    nonblank = sum(
        sum(bool(line.strip()) for line in (ROOT / name).read_text().splitlines())
        for name in production
    )
    current = nonempty_credentials((ROOT / ".env.example").read_text())
    historical = []
    for commit in (
        subprocess.check_output(["git", "log", "--format=%h", "--", ".env.example"], cwd=ROOT)
        .decode()
        .splitlines()
    ):
        content = subprocess.check_output(
            ["git", "show", commit + ":.env.example"], cwd=ROOT
        ).decode()
        if fields := nonempty_credentials(content):
            historical.append({"commit": commit, "fields": fields})
    report = {
        "productionSourceFiles": len(production),
        "sourceLines": source_lines,
        "nonblankSourceLines": nonblank,
        "excluded": "dependencies, generated trees, lockfiles, tests, migrations, assets, docs and utility scripts",
        "currentCredentialFields": current,
        "historicalCredentialLocations": historical,
        "commitCount": len(
            subprocess.check_output(["git", "log", "--format=%h"], cwd=ROOT).splitlines()
        ),
        "rootComposeExists": (ROOT / "docker-compose.yml").is_file(),
        "envExampleExists": (ROOT / ".env.example").is_file(),
        "envFilePresent": (ROOT / ".env").exists(),
    }
    print(json.dumps(report, indent=2))
    if current or nonblank <= 300:
        raise SystemExit("FAIL repository submission/credential guard")
    return report


if __name__ == "__main__":
    audit()
