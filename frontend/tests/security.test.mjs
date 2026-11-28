import test from "node:test";
import assert from "node:assert/strict";
import { readProxyBody } from "../lib/proxy-body.ts";
import { localDemoHost } from "../lib/proxy-policy.ts";
test("workspace proxy refuses remote and rebinding hostnames", () => {
  for (const host of ["localhost:3000", "127.0.0.1:3000", "[::1]:3000"])
    assert.equal(localDemoHost(host), true);
  for (const host of [
    null,
    "evil.example:3000",
    "localhost.attacker.example",
    "user@localhost:3000",
  ])
    assert.equal(localDemoHost(host), false);
});
test("chunked body cap cancels the input before buffering the remaining stream", async () => {
  let cancelled = false,
    reads = 0;
  const stream = new ReadableStream({
    pull(controller) {
      reads++;
      controller.enqueue(new Uint8Array(9));
    },
    cancel() {
      cancelled = true;
    },
  });
  const request = new Request("http://localhost", {
    method: "POST",
    body: stream,
    duplex: "half",
  });
  assert.deepEqual(await readProxyBody(request, 10), {
    ok: false,
    status: 413,
  });
  assert.equal(cancelled, true);
  assert.ok(reads <= 4);
});
test("bounded bodies preserve Unicode and reject malformed UTF-8", async () => {
  assert.deepEqual(
    await readProxyBody(
      new Request("http://localhost", { method: "POST", body: "हिन्दी ಕನ್ನಡ" }),
      100,
    ),
    { ok: true, text: "हिन्दी ಕನ್ನಡ" },
  );
  assert.deepEqual(
    await readProxyBody(
      new Request("http://localhost", {
        method: "POST",
        body: new Uint8Array([255]),
      }),
      100,
    ),
    { ok: false, status: 400 },
  );
});
test("optional provider credential examples are empty (values never printed)", async () => {
  const { readFile } = await import("node:fs/promises");
  const example = await readFile(
    new URL("../../.env.example", import.meta.url),
    "utf8",
  );
  for (const line of example.split("\n")) {
    const match = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
    if (match && /(API_KEY|AUTH_TOKEN)$/.test(match[1]))
      assert.equal(
        Boolean(match[2].trim()),
        false,
        `${match[1]} must remain blank`,
      );
  }
});
