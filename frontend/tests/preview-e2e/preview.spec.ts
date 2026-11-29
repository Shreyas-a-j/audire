import { test, expect, type Page } from "@playwright/test";
const storageKey = "audire:browser-preview:v1";
async function state(page: Page) {
  return page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
    storageKey,
  );
}
async function start(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Start Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo\?id=/);
  return new URL(page.url()).searchParams.get("id")!;
}
test("production frontend-only judge flow: three audio languages, approval, repeat, acknowledgement, callback, no answer and refresh", async ({
  page,
}, info) => {
  const backendRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) backendRequests.push(request.url());
  });
  const id = await start(page);
  await expect(
    page.getByRole("complementary", { name: "Frontend-only preview" }),
  ).toContainText("No backend, live AI or real calls");
  await page
    .getByRole("link", { name: "Open sample in studio", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Announcement title", exact: true }),
  ).toHaveValue("Parent–teacher meeting");
  await page
    .getByRole("button", { name: "Process announcement", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Active provider: Browser preview · predefined sample / manual",
    }),
  ).toBeVisible();
  await expect(page.locator("#event-date")).toHaveValue("2026-11-30");
  await expect(
    page.getByRole("button", { name: "Approve announcement", exact: true }),
  ).toBeDisabled();
  for (const language of ["en", "hi", "kn"]) {
    await page
      .getByLabel("Review language", { exact: true })
      .selectOption(language);
    const audio = page.locator("audio");
    await expect
      .poll(() => audio.evaluate((a: HTMLAudioElement) => a.readyState))
      .toBeGreaterThanOrEqual(1);
    await audio.evaluate((a: HTMLAudioElement) => a.play());
    await expect
      .poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime))
      .toBeGreaterThan(0);
    expect(
      await audio.evaluate((a: HTMLAudioElement) => a.duration),
    ).toBeGreaterThan(10);
    await audio.evaluate((a: HTMLAudioElement) => a.pause());
    await page
      .getByRole("button", { name: "Confirm language review", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Language review confirmed",
        exact: true,
      }),
    ).toBeEnabled();
  }
  await page.locator("#event-time").fill("11:00");
  await page
    .getByRole("button", { name: "Save manual verification", exact: true })
    .click();
  await expect(
    page.getByText("Sample reference: needs correction", { exact: true }),
  ).toBeVisible();
  await page.locator("#event-time").fill("10:00");
  await page
    .getByRole("button", { name: "Save manual verification", exact: true })
    .click();
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.screenshot({
    path: info.outputPath("preview-review.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Approve announcement", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save teacher approval", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Prepare simulated delivery", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Queue simulated calls", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Open parent phone simulator", exact: true })
    .click();
  await expect
    .poll(async () => {
      const s = await state(page);
      return (
        s.deliveries.length === 3 &&
        s.deliveries.every((d: { call: string }) => d.call === "ringing")
      );
    })
    .toBe(true);
  const deliveries = (await state(page)).deliveries;
  for (const language of ["en", "hi", "kn"]) {
    const d = deliveries.find(
      (d: { language: string }) => d.language === language,
    );
    await page
      .getByLabel("Demonstration parent", { exact: true })
      .selectOption(d.id);
    if (language === "kn") {
      await page
        .getByRole("button", { name: "Simulate no answer", exact: true })
        .click();
      continue;
    }
    await page.getByRole("button", { name: "Answer", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "1 Acknowledge", exact: true }),
    ).toBeEnabled();
    expect(
      (await state(page)).deliveries.find((r: { id: string }) => r.id === d.id)
        .response,
    ).toBe("awaiting");
    await page.locator("audio").evaluate((a: HTMLAudioElement) => a.play());
    if (language === "en") {
      await page.screenshot({
        path: info.outputPath("preview-phone.png"),
        fullPage: true,
      });
      await page
        .getByRole("button", { name: "2 Repeat", exact: true })
        .press("2");
      await expect
        .poll(
          async () =>
            (await state(page)).deliveries.find(
              (r: { id: string }) => r.id === d.id,
            ).attempt.repeatCount,
        )
        .toBe(1);
      await page
        .getByRole("button", { name: "1 Acknowledge", exact: true })
        .press("1");
      await expect(
        page.getByText(
          "Acknowledgement saved in this browser’s preview storage.",
          { exact: false },
        ),
      ).toBeVisible();
    } else
      await page
        .getByRole("button", { name: "3 Request callback", exact: true })
        .press("3");
  }
  await page.goto(`/dashboard?announcementId=${id}`);
  await expect(page.getByText("33.3%", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("66.7%", { exact: true }).first()).toBeVisible();
  await page.screenshot({
    path: info.outputPath("preview-dashboard.png"),
    fullPage: true,
  });
  await page.reload();
  await expect(page.getByText("33.3%", { exact: true }).first()).toBeVisible();
  const saved = await state(page);
  expect(
    saved.deliveries.filter(
      (d: { response: string }) => d.response === "acknowledged",
    ),
  ).toHaveLength(1);
  expect(saved.announcements[0].status).toBe("completed");
  expect(backendRequests).toEqual([]);
});
test("all screens load at mobile width, keyboard dialog works and preview API/live pilot are disabled", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  for (const route of [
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
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    await expect(page.locator("body")).not.toContainText("Application error");
  }
  await page
    .getByRole("button", { name: "Reset preview data", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: "Reset preview data", exact: true }),
  ).toBeFocused();
  expect((await request.get("/api/backend/classrooms")).status()).toBe(404);
  expect(
    (await request.post("/api/backend/demo/session", { data: {} })).status(),
  ).toBe(404);
  expect(
    (
      await request.post(
        "/api/telephony/twilio/status/11111111-1111-1111-1111-111111111111",
        { form: {} },
      )
    ).status(),
  ).toBe(404);
  expect((await request.get("/pilot")).status()).toBe(404);
  await page
    .getByRole("button", { name: "Reset preview data", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Reset preview", exact: true })
    .click();
  await expect(page).toHaveURL("/");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), storageKey),
  ).toBeNull();
});
test("roster changes and draft editing persist locally, never expose dialable numbers", async ({
  page,
}) => {
  await start(page);
  await page.goto("/classrooms");
  await page
    .getByRole("button", { name: "Add classroom", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Classroom name", exact: true })
    .fill("Preview Grade 4");
  await page.getByLabel("Room or location", { exact: true }).fill("104");
  await page
    .getByRole("button", { name: "Save classroom", exact: true })
    .last()
    .click();
  await expect(
    page.getByText("Preview Grade 4", { exact: true }).first(),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Preview Grade 4", { exact: true }).first(),
  ).toBeVisible();
  expect(
    (await state(page)).parents.every((p: { phone: null }) => p.phone === null),
  ).toBe(true);
  await page.goto("/studio");
  await page
    .getByRole("textbox", { name: "Announcement title", exact: true })
    .fill("Preview saved draft");
  await page
    .getByRole("textbox", {
      name: "What would you like to share?",
      exact: true,
    })
    .fill("Fictional reminder: bring a notebook for tomorrow’s class.");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(
    page.getByText("Draft saved to this browser’s preview storage.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Announcement title", exact: true }),
  ).toHaveValue("Preview saved draft");
});

test("blocked browser storage gives an actionable error without claiming a save", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Storage disabled", "SecurityError");
      },
    }),
  );
  await page.goto("/dashboard");
  await expect(page.getByRole("main")).toContainText("Browser storage is unavailable. Enable site storage to use this preview; changes were not saved.");
  await expect(
    page.getByRole("complementary", { name: "Frontend-only preview" }),
  ).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Something went wrong");
});
