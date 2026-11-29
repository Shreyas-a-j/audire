import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
test("private pilot persists four contacts and reviewed approval without enabling real calls", async ({
  page,
  context,
}) => {
  await page.goto("/pilot");
  await page
    .getByLabel("Pilot access token", { exact: true })
    .fill("operator-test-token-" + "x".repeat(32));
  await page
    .getByRole("button", { name: "Enter private pilot", exact: true })
    .click();
  for (let i = 0; i < 4; i++)
    await page
      .getByLabel(`Phone ${i + 1} · E.164`, { exact: true })
      .fill(`+1202555010${i + 1}`);
  await page
    .getByLabel("Consent evidence", { exact: true })
    .fill("Four fictional test fixtures, no network calling");
  await page.getByRole("checkbox").nth(0).check();
  await page.getByRole("checkbox").nth(1).check();
  await page
    .getByRole("button", { name: "Save four test contacts", exact: true })
    .click();
  await expect(
    page.getByText("Four contacts saved; no calls placed.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Load exact sample notice", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Process announcement", exact: true })
    .click();
  await expect(page.locator("input#event-date")).toHaveValue("2026-11-30");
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
  for (const checkbox of await page.getByRole("checkbox").all())
    await checkbox.check();
  await page
    .getByRole("button", { name: "Approve current revision", exact: true })
    .click();
  await expect(
    page.getByText("Teacher approval saved. No phone calls have been queued.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Prepare four real calls", exact: true }),
  ).toBeDisabled();
  expect(
    await (await page.request.get("/api/backend/deliveries")).json(),
  ).toEqual([]);
  await page.reload();
  await expect(page.getByText(/Saved status: approved/)).toBeVisible();
  const folder = process.env.AUDIRE_QA_STATE ?? "/tmp/audire-phase8-state";
  await mkdir(folder, { recursive: true });
  await context.storageState({ path: `${folder}/pilot-session.json` });
  await writeFile(
    `${folder}/pilot.json`,
    JSON.stringify({
      id: await page
        .getByLabel("Saved pilot notice", { exact: true })
        .inputValue(),
    }),
  );
  await page.setViewportSize({ width: 360, height: 800 });
  const dimensions = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(dimensions[0]).toBeLessThanOrEqual(dimensions[1]);
});
