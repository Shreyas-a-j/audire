import test from "node:test";
import assert from "node:assert/strict";
import { percent, elapsed, csvCell, modeLabels } from "../lib/analytics.ts";
import { allowedApiPath } from "../lib/proxy-policy.ts";
test("no activity is unavailable rather than a fabricated zero rate", () => {
  assert.equal(percent(null), "—");
  assert.equal(percent(0), "0%");
  assert.equal(percent(33.3), "33.3%");
  assert.equal(elapsed(null), "—");
  assert.equal(elapsed(90), "1.5 min");
  assert.equal(elapsed(0), "0 sec");
});
test("CSV safely quotes multilingual text and neutralizes spreadsheet formula input", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("हिन्दी"), '"हिन्दी"');
  assert.equal(csvCell("=HYPERLINK(x)"), '"\'=HYPERLINK(x)"');
  assert.equal(csvCell("  +1"), '"\'  +1"');
});
test("sources are labelled separately and new scoped APIs exclude public callbacks", () => {
  assert.equal(Object.keys(modeLabels).length, 3);
  assert.match(modeLabels.fixture, /Historical demo/);
  assert.equal(allowedApiPath(["communication-analytics"]), true);
  assert.equal(allowedApiPath(["integration-status"]), true);
  assert.equal(allowedApiPath(["demo", "workflow"]), true);
  assert.equal(allowedApiPath(["telephony", "twilio"]), false);
});
