import test from "node:test";
import assert from "node:assert/strict";
import { canUseKeypad, phoneEvent } from "../lib/delivery-types.ts";
import { allowedApiPath } from "../lib/proxy-policy.ts";
test("keypad requires an active answered simulation, not just a delivered or historical call", () => {
  const row = {
    id: "delivery",
    mode: "simulation",
    attempt: { id: "attempt", state: "ringing", sequence: 2, endedAt: null },
  };
  assert.equal(canUseKeypad(row), false);
  assert.equal(
    canUseKeypad({ ...row, attempt: { ...row.attempt, state: "answered" } }),
    true,
  );
  assert.equal(
    canUseKeypad({
      ...row,
      attempt: { ...row.attempt, state: "completed", endedAt: "now" },
    }),
    false,
  );
  assert.equal(
    canUseKeypad({
      ...row,
      mode: "live",
      attempt: { ...row.attempt, state: "answered" },
    }),
    false,
  );
});
test("phone events pin the actual attempt and sequence and carry a stable retry identifier", () => {
  const row = { id: "delivery", attempt: { id: "attempt", sequence: 5 } };
  assert.deepEqual(phoneEvent(row, "acknowledge", "event-id"), {
    eventId: "event-id",
    attemptId: "attempt",
    expectedSequence: 5,
    action: "acknowledge",
  });
  assert.deepEqual(phoneEvent(row, "repeat", "other-event").action, "repeat");
  assert.throws(() =>
    phoneEvent({ id: "delivery", attempt: null }, "answer", "event"),
  );
});
test("scoped proxy exposes delivery progress and simulation events but not public webhook handlers", () => {
  assert.equal(allowedApiPath(["delivery-summary"]), true);
  assert.equal(allowedApiPath(["deliveries", "delivery-id", "events"]), true);
  assert.equal(allowedApiPath(["telephony", "twilio", "status"]), false);
});
