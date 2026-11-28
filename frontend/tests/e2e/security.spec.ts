import { test, expect } from "@playwright/test";
test("cross-origin, rebinding, oversized and unsigned requests fail closed", async ({
  request,
}) => {
  expect(
    (
      await request.post("/api/backend/demo/session", {
        headers: { Origin: "https://attacker.example" },
        data: {},
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.get("/api/backend/parents", {
        headers: { Host: "attacker.example:3000" },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/backend/demo/session", {
        data: "x".repeat(1000001),
        headers: { "Content-Type": "application/json" },
      })
    ).status(),
  ).toBe(413);
  expect(
    (
      await request.post(
        "/api/telephony/twilio/status/00000000-0000-0000-0000-000000000000",
        { form: { CallSid: "untrusted" } },
      )
    ).status(),
  ).toBe(403);
  expect((await request.get("/api/backend/parents")).status()).toBe(401);
  const root = await request.get("/");
  expect(root.status()).toBe(200);
  expect(root.headers()["x-frame-options"]).toBe("DENY");
  expect(root.headers()["x-content-type-options"]).toBe("nosniff");
});
test("stored markup is rendered as text and SQL-like input cannot broaden a search", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Teacher dashboard", exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const payload = '<img src=x onerror="window.auditXss=1">';
  const response = await page.request.post("/api/backend/parents", {
    data: {
      name: payload,
      studentName: "Fictional XSS probe",
      language: "en",
      consent: "unknown",
      consentSource: "",
      classroomIds: [],
    },
  });
  expect(response.status()).toBe(201);
  // Full navigation reloads the shared workspace after API fixture creation.
  await page.goto("/parents");
  await page
    .getByLabel("Search parent or student", { exact: true })
    .fill(payload);
  await expect(page.getByText(payload, { exact: true })).toBeVisible();
  expect(await page.locator("img").count()).toBe(0);
  expect(await page.evaluate(() => Object.hasOwn(window, "auditXss"))).toBe(
    false,
  );
  const search = await page.request.get("/api/backend/parents", {
    params: { search: "%' OR 1=1 --" },
  });
  expect(search.status()).toBe(200);
  expect(await search.json()).toEqual([]);
});
test("unavailable backend API gives an error while the welcome screen remains usable", async ({
  page,
}) => {
  await page.route("**/api/backend/demo/session", (route) =>
    route.fulfill({
      status: 502,
      contentType: "application/json",
      body: JSON.stringify({ error: { message: "QA backend unavailable" } }),
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Start Demo", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "QA backend unavailable" }),
  ).toContainText("QA backend unavailable");
  await expect(
    page.getByRole("button", { name: "Start Demo", exact: true }),
  ).toBeEnabled();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "School updates",
  );
});
test("all screens fit narrow and desktop layouts with accessible headings", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Teacher dashboard", exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [
      "/",
      "/demo",
      "/dashboard",
      "/studio",
      "/verification",
      "/classrooms",
      "/parents",
      "/history",
      "/deliveries",
      "/simulator",
      "/settings",
    ]) {
      await page.goto(path);
      await expect.poll(() => new URL(page.url()).pathname).toBe(path);
      if (path !== "/demo")
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const bounds = await page.evaluate(() => ({
        client: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
      }));
      expect(bounds.scroll, `${path} at ${width}px`).toBeLessThanOrEqual(
        bounds.client,
      );
      if (["/", "/dashboard", "/parents", "/settings"].includes(path))
        await page.screenshot({
          path: testInfo.outputPath(`${path.slice(1) || "welcome"}-${width}.png`),
          fullPage: true,
        });
    }
  }
  await page.setViewportSize({ width: 360, height: 800 });
  // Workspace effects run after hydration, so do not press a server-rendered
  // button before its React event handler has been attached.
  await Promise.all([
    page.waitForResponse((response) => response.url().endsWith("/api/backend/announcements") && response.status() === 200),
    page.goto("/dashboard"),
  ]);
  const menu = page.getByRole("button", { name: "Open navigation", exact: true });
  await menu.focus();
  await menu.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Your workspace", exact: true });
  await expect(dialog).toBeVisible();
  const close = dialog.getByRole("button", { name: "Close dialog", exact: true });
  await expect(close).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.getByRole("link", { name: "Welcome screen", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(menu).toBeFocused();
});
