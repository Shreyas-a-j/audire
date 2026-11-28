import { test, expect } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const folder = process.env.AUDIRE_QA_STATE ?? "/tmp/audire-phase8-state";
test("complete keyless judge workflow persists real multilingual phone events and analytics", async ({
  page,
  context,
}, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "School updates",
  );
  await page.getByRole("button", { name: "Start Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo\?id=/);
  const id = new URL(page.url()).searchParams.get("id")!;
  await page
    .getByRole("link", { name: "Open sample in studio", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Announcement title", exact: true }),
  ).toHaveValue("Demo · Parent–teacher meeting");
  await page
    .getByRole("button", { name: "Process announcement", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Active provider: Local deterministic fallback",
    }),
  ).toBeVisible();
  await expect(page.locator("input#event-date[type=date]")).toHaveValue(
    "2026-11-30",
  );
  await expect(page.locator("input#event-time[type=time]")).toHaveValue(
    "10:00",
  );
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
    ).toBeGreaterThan(1);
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
  await page.locator("input#event-time[type=time]").fill("11:00");
  await page
    .getByRole("button", { name: "Save manual verification", exact: true })
    .click();
  await expect(
    page.getByText("time: needs correction", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Approve announcement", exact: true }),
  ).toBeDisabled();
  await page.locator("input#event-time[type=time]").fill("10:00");
  await page
    .getByRole("button", { name: "Save manual verification", exact: true })
    .click();
  await expect(
    page.getByText("time: needs correction", { exact: true }),
  ).not.toBeVisible();
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.screenshot({ path: testInfo.outputPath("review.png"), fullPage: true });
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
  type Row = {
    id: string;
    language: string;
    call: string;
    response: string;
    attempt: { sequence: number; repeatCount: number };
  };
  let records: Row[] = [];
  await expect
    .poll(async () => {
      records = await (
        await page.request.get(`/api/backend/deliveries?announcementId=${id}`)
      ).json();
      return (
        records.length === 3 && records.every((row) => row.call === "ringing")
      );
    })
    .toBe(true);
  for (const language of ["en", "hi", "kn"]) {
    const row = records.find((item) => item.language === language)!;
    await page
      .getByLabel("Demonstration parent", { exact: true })
      .selectOption(row.id);
    if (language === "kn") {
      await page
        .getByRole("button", { name: "Simulate no answer", exact: true })
        .click();
      await expect(
        page.getByText("No answer", { exact: true }).first(),
      ).toBeVisible();
      continue;
    }
    await page.getByRole("button", { name: "Answer", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "1 Acknowledge", exact: true }),
    ).toBeEnabled();
    if (language === "en")
      await page.screenshot({ path: testInfo.outputPath("phone.png"), fullPage: true });
    expect(
      (
        await (
          await page.request.get(`/api/backend/deliveries/${row.id}`)
        ).json()
      ).response,
    ).toBe("awaiting");
    await page.locator("audio").evaluate((a: HTMLAudioElement) => a.play());
    if (language === "en") {
      const repeatResponse = page.waitForResponse(
        (r) =>
          r.url().endsWith(`/deliveries/${row.id}/events`) &&
          r.request().method() === "POST",
      );
      await page
        .getByRole("button", { name: "2 Repeat", exact: true })
        .press("2");
      const repeat = await repeatResponse;
      expect((await repeat.json()).delivery.attempt.repeatCount).toBe(1);
      const body = repeat.request().postDataJSON();
      const duplicate = await page.request.post(
        `/api/backend/deliveries/${row.id}/events`,
        { data: body },
      );
      expect((await duplicate.json()).deduplicated).toBe(true);
      const stale = await page.request.post(
        `/api/backend/deliveries/${row.id}/events`,
        { data: { ...body, eventId: randomUUID() } },
      );
      expect((await stale.json()).reason).toBe("stale_sequence");
      await page
        .getByRole("button", { name: "1 Acknowledge", exact: true })
        .press("1");
      await expect(
        page.getByText("Acknowledgement saved in PostgreSQL.", {
          exact: false,
        }),
      ).toBeVisible();
    } else {
      await page
        .getByRole("button", { name: "3 Request callback", exact: true })
        .press("3");
      await expect(
        page.getByText("Callback request saved.", { exact: false }),
      ).toBeVisible();
    }
  }
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await page.getByLabel("Announcement scope", { exact: true }).selectOption(id);
  await expect(
    page.getByText("1 acknowledged / 3 stored deliveries.", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator(".insight-stat")
      .filter({ has: page.getByText("Unique acknowledged", { exact: true }) })
      .locator("dd"),
  ).toHaveText("1");
  await expect(
    page
      .locator(".insight-stat")
      .filter({ has: page.getByText("Unresolved recipients", { exact: true }) })
      .locator("dd"),
  ).toHaveText("2");
  await page
    .getByLabel("Activity source", { exact: true })
    .selectOption("live");
  await expect(
    page.getByRole("heading", { name: "No delivery activity in this scope" }),
  ).toBeVisible();
  await expect(
    page
      .locator(".insight-stat")
      .filter({
        has: page.getByText("Eligible recipients now", { exact: true }),
      })
      .locator("dd"),
  ).toHaveText("0");
  await page.goto(`/deliveries?announcementId=${id}`);
  await expect(page.locator("tbody tr")).toHaveCount(3);
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export filtered CSV", exact: true })
    .click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toBe("audire-simulation-deliveries.csv");
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv).toContain('"simulation"');
  expect(csv.split("\r\n")).toHaveLength(4);
  await mkdir(folder, { recursive: true });
  await context.storageState({ path: `${folder}/session.json` });
  await writeFile(`${folder}/judge.json`, JSON.stringify({ id, records }));
});
