"""Conservative numerical evidence, not semantic translation quality scoring."""

import re
import unicodedata
from collections import Counter
from decimal import Decimal

MONTHS = [
    ("january", "जनवरी", "ಜನವರಿ"),
    ("february", "फ़रवरी", "ಫೆಬ್ರವರಿ"),
    ("march", "मार्च", "ಮಾರ್ಚ್"),
    ("april", "अप्रैल", "ಏಪ್ರಿಲ್"),
    ("may", "मई", "ಮೇ"),
    ("june", "जून", "ಜೂನ್"),
    ("july", "जुलाई", "ಜುಲೈ"),
    ("august", "अगस्त", "ಆಗಸ್ಟ್"),
    ("september", "सितंबर", "ಸೆಪ್ಟೆಂಬರ್"),
    ("october", "अक्टूबर", "ಅಕ್ಟೋಬರ್"),
    ("november", "नवंबर", "ನವೆಂಬರ್"),
    ("december", "दिसंबर", "ಡಿಸೆಂಬರ್"),
]


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).lower()
    text = "".join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in text)
    for old, new in [("नवम्बर", "नवंबर"), ("दिसम्बर", "दिसंबर"), ("फरवरी", "फ़रवरी")]:
        text = text.replace(old, new)
    for i, aliases in enumerate(MONTHS, 1):
        for word in aliases:
            text = text.replace(word, f"month{i:02}")
    return text


def facts(text: str) -> dict[str, list[str]]:
    text = normalize(text)
    output: dict[str, list[str]] = {"dates": [], "times": [], "amounts": [], "numbers": []}

    def collect_date(match: re.Match) -> str:
        from datetime import date

        raw = match.group()
        try:
            if "month" in raw:
                d, m, y = re.findall(r"\d+", raw)
                value = date(int(y), int(m), int(d)).isoformat()
            else:
                value = date.fromisoformat(raw)
        except ValueError:
            value = "invalid:" + raw
        output["dates"].append(value)
        return " "

    text = re.sub(r"\b\d{1,2}\s+month\d{2}\s+\d{4}\b|\b\d{4}-\d{2}-\d{2}\b", collect_date, text)
    clocks = list(
        re.finditer(
            r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b(\d{1,2}):(\d{2})\b|\b(\d{1,2})\s*(?:बजे|ಗಂಟೆಗೆ)",
            text,
        )
    )
    for match in reversed(clocks):
        h, m, period, h24, m24, native_hour = match.groups()
        hour, minute = int(h or h24 or native_hour), int(m or m24 or 0)
        context = text[max(0, match.start() - 18) : match.end() + 8]
        if not period:
            if any(word in context for word in ("शाम", "रात", "ಸಂಜೆ", "ರಾತ್ರಿ")):
                period = "pm"
            elif any(word in context for word in ("सुबह", "ಬೆಳಿಗ್ಗೆ")):
                period = "am"
        if native_hour and not period:
            continue
        valid = minute <= 59 and (1 <= hour <= 12 if period else hour <= 23)
        if period:
            hour = hour % 12 + (12 if period == "pm" else 0)
        output["times"].append(f"{hour:02}:{minute:02}" if valid else "invalid:" + match.group())
        text = text[: match.start()] + " " + text[match.end() :]
    currency = r"(?:₹|inr\b|rs\.?|रुपये|रुपया|रुपए|ರೂಪಾಯಿ|ರೂ\.?)"
    amount = r"(\d[\d,]*(?:\.\d+)?)"

    def collect_amount(match: re.Match) -> str:
        value = next(group for group in match.groups() if group is not None)
        output["amounts"].append("INR " + format(Decimal(value.replace(",", "")).normalize(), "f"))
        return " "

    text = re.sub(
        currency + r"\s*" + amount + "|" + amount + r"\s*" + currency, collect_amount, text
    )
    output["numbers"] = re.findall(r"\d+(?:[,.]\d+)*", text)
    return {key: sorted(values) for key, values in output.items()}


def compare(
    original: str, translated: str | None, back: str | None, *, source_copy: bool = False
) -> list[dict]:
    checks = []
    if not translated or not translated.strip():
        return [
            {
                "name": "translation",
                "status": "failed",
                "message": "Translation is missing.",
                "expected": [],
                "actual": [],
            }
        ]
    expected = facts(original)
    for label, content in [("translation", translated), ("back_translation", back)]:
        if content is None:
            checks.append(
                {
                    "name": label,
                    "status": "not_applicable" if source_copy else "warning",
                    "message": "Original language copy."
                    if source_copy
                    else "No live back-translation is available. Teacher language review is required.",
                    "expected": [],
                    "actual": [],
                }
            )
            continue
        observed = facts(content)
        for field in expected:
            matches = Counter(expected[field]) == Counter(observed[field])
            checks.append(
                {
                    "name": f"{label}_{field}",
                    "status": ("passed" if expected[field] or observed[field] else "not_applicable")
                    if matches
                    else "failed",
                    "message": "Supported numerical facts match."
                    if matches
                    else "Critical values differ; correct the translation/source before approval.",
                    "expected": expected[field],
                    "actual": observed[field],
                }
            )
    checks.append(
        {
            "name": "coverage",
            "status": "warning",
            "message": "Checks cover Unicode digits, supported month/date/time forms and INR amounts. Spelled-out numbers, ambiguous numeric dates and semantic meaning require teacher review.",
            "expected": [],
            "actual": [],
        }
    )
    return checks
