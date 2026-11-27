import test from "node:test";
import assert from "node:assert/strict";
import { allowedApiPath, sameOriginMutation } from "../lib/proxy-policy.ts";
test("proxy restricts access to application endpoints and rejects path traversal", () => {
  for (const path of [
    ["classrooms"],
    ["announcements", "abc", "approve"],
    ["demo", "session"],
  ])
    assert.equal(allowedApiPath(path), true);
  for (const path of [
    [],
    ["healthz"],
    ["demo", "summary"],
    ["classrooms", ".."],
    ["parents", "%2f"],
  ])
    assert.equal(allowedApiPath(path), false);
});
test("mutations require same origin while allowing command-line smoke clients", () => {
  assert.equal(
    sameOriginMutation("POST", "https://bad.example", "localhost:3000"),
    false,
  );
  assert.equal(
    sameOriginMutation("PATCH", "http://localhost:3000", "localhost:3000"),
    true,
  );
  assert.equal(sameOriginMutation("POST", "null", "localhost:3000"), false);
  assert.equal(sameOriginMutation("POST", null, "localhost:3000"), true);
});

test("mutation origin includes the scheme as well as the host", () => {
  assert.equal(
    sameOriginMutation("POST", "https://localhost:3000", "localhost:3000"),
    false,
  );
  assert.equal(
    sameOriginMutation(
      "POST",
      "https://localhost:3000",
      "localhost:3000",
      "https:",
    ),
    true,
  );
});
