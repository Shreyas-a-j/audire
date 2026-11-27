"""Exact match over explicitly labelled fields; not a general-language benchmark."""

import json
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.processing.engine import LocalProvider

root = Path(__file__).resolve().parents[1]
cases = json.loads((root / "tests/evaluation/notices.json").read_text())
matched = total = warning_matches = 0
failures = []
for i, case in enumerate(cases):
    actual = (
        LocalProvider()
        .extract(case["text"], datetime.fromisoformat("2026-11-27T06:00:00+00:00"))
        .model_dump()
    )
    warning_matches += bool(actual["ambiguous"]) == case["warningExpected"]
    for field, expected in case["expected"].items():
        total += 1
        if actual[field] == expected:
            matched += 1
        else:
            failures.append(
                {"case": i + 1, "field": field, "expected": expected, "actual": actual[field]}
            )
result = {
    "provider": "local",
    "notices": len(cases),
    "labelledFields": total,
    "exactMatches": matched,
    "accuracy": matched / total,
    "warningDetectionMatches": warning_matches,
    "warningDetectionCases": len(cases),
    "referenceTimestamp": "2026-11-27T06:00:00+00:00",
    "failures": failures,
    "scope": "Small English development benchmark including unsupported phrasing; null labels included; no Gemini accuracy measured.",
}
print(json.dumps(result, ensure_ascii=False, indent=2))
if len(sys.argv) > 1:
    Path(sys.argv[1]).write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
