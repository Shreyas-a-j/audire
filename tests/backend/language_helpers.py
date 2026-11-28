"""Authored test-only manual translations, never application fallback results."""

NOTEBOOK_TEXTS = {
    "hi": "कृपया 30 नवंबर 2026 को सुबह 10:00 बजे कमरा 101 में एक नोटबुक लाएँ।",
    "kn": "ದಯವಿಟ್ಟು 30 ನವೆಂಬರ್ 2026 ರಂದು ಬೆಳಿಗ್ಗೆ 10:00 ಗಂಟೆಗೆ ಕೊಠಡಿ 101 ರಲ್ಲಿ ಒಂದು ನೋಟ್ ಪುಸ್ತಕವನ್ನು ತನ್ನಿ.",
}


def confirm_notebook_languages(client, path):
    data = client.get(path + "/translations").json()
    for language in data["requiredLanguages"]:
        version = next(row for row in data["versions"] if row["language"] == language)
        result = client.put(
            path + "/translations/" + language,
            json={
                "revision": data["revision"],
                "version": version["version"],
                "text": version["text"]
                if language == data["sourceLanguage"]
                else NOTEBOOK_TEXTS[language],
                "reviewed": True,
            },
        )
        assert result.status_code == 200, result.text
