import test from "node:test";
import assert from "node:assert/strict";
import { compatibleVoice, languagesReady } from "../lib/language-types.ts";

test("browser preview uses a compatible language, never an unrelated default voice", () => {
  const voices = [
    { lang: "en-US", name: "English" },
    { lang: "hi_IN", name: "Hindi" },
  ];
  assert.equal(compatibleVoice(voices, "en").name, "English");
  assert.equal(compatibleVoice(voices, "hi").name, "Hindi");
  assert.equal(compatibleVoice(voices, "kn"), undefined);
  assert.equal(compatibleVoice([], "hi"), undefined);
});

test("final approval requires each current recipient language reviewed without critical failures", () => {
  const version = (language) => ({
    language,
    text: "manually reviewed test text",
    reviewedAt: "2026-11-28",
    checks: [],
  });
  const data = {
    requiredLanguages: ["en", "hi", "kn"],
    versions: [version("en"), version("hi"), version("kn")],
  };
  assert.equal(languagesReady(data), true);
  assert.equal(
    languagesReady({ ...data, versions: data.versions.slice(0, 2) }),
    false,
  );
  assert.equal(
    languagesReady({
      ...data,
      versions: [
        version("en"),
        version("hi"),
        { ...version("kn"), reviewedAt: null },
      ],
    }),
    false,
  );
  assert.equal(
    languagesReady({
      ...data,
      versions: [
        version("en"),
        version("hi"),
        { ...version("kn"), checks: [{ status: "failed" }] },
      ],
    }),
    false,
  );
  assert.equal(
    languagesReady({
      ...data,
      versions: [version("en"), version("hi"), { ...version("kn"), text: " " }],
    }),
    false,
  );
});
