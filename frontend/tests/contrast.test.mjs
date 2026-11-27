import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const tokens = readFileSync(
  new URL("../app/tokens.css", import.meta.url),
  "utf8",
);
function token(name) {
  const value = tokens.match(
    new RegExp(`${name}:\\s*(#[a-f0-9]{6})`, "i"),
  )?.[1];
  assert.ok(value, `Token ${name} must define a six-digit color`);
  return value;
}
function luminance(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((part) => parseInt(part, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
function contrast(a, b) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
for (const [foreground, background] of [
  ["--ink", "--paper"],
  ["--ink-muted", "--paper"],
  ["--on-forest", "--forest"],
  ["--forest", "--sage"],
  ["--warning", "--warning-soft"],
  ["--danger", "--danger-soft"],
]) {
  test(`normal text contrast ${foreground} on ${background} meets 4.5:1`, () =>
    assert.ok(contrast(token(foreground), token(background)) >= 4.5));
}
test("input boundaries and focus indicator contrast meet 3:1", () => {
  assert.ok(contrast(token("--input-border"), token("--surface")) >= 3);
  assert.ok(contrast(token("--focus"), token("--surface")) >= 3);
});
