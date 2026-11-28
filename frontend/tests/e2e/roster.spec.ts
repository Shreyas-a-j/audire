import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const folder = process.env.AUDIRE_QA_STATE ?? "/tmp/audire-phase8-state";
test("classroom and parent UI writes persist, and consent filters the audience", async ({
  page,
}) => {
  const suffix = Date.now().toString(36),
    name = `QA Class ${suffix}`;
  await page.goto("/");
  await page
    .getByRole("button", { name: "Teacher dashboard", exact: true })
    .click();
  await page.getByRole("link", { name: "Classrooms", exact: true }).click();
  await page
    .getByRole("button", { name: "Add classroom", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Classroom name", exact: true })
    .fill(name);
  await page.getByLabel("Room or location", { exact: true }).fill("Room 101");
  await page
    .getByRole("button", { name: "Save classroom", exact: true })
    .click();
  await page.getByLabel("Search classrooms", { exact: true }).fill(name);
  await page.getByRole("button", { name: `Edit ${name}`, exact: true }).click();
  await page.getByLabel("Room or location", { exact: true }).fill("Room 102");
  await page
    .getByRole("button", { name: "Save classroom", exact: true })
    .click();
  await expect(page.getByText(/Room 102/)).toBeVisible();
  const classrooms = await (
    await page.request.get("/api/backend/classrooms")
  ).json();
  const room = classrooms.find((row: { name: string }) => row.name === name);
  expect(room).toBeTruthy();
  await page.getByRole("link", { name: "Parents", exact: true }).click();
  for (const [language, consent] of [
    ["en", "granted"],
    ["hi", "granted"],
    ["kn", "granted"],
    ["en", "revoked"],
  ]) {
    await page.getByRole("button", { name: "Add parent", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Parent name", exact: true })
      .fill(`Fictional QA ${language} ${consent} ${suffix}`);
    await page
      .getByRole("textbox", { name: "Student name", exact: true })
      .fill("Fictional pupil");
    await page
      .getByLabel("Communication language", { exact: true })
      .selectOption(language);
    await page
      .getByLabel("Consent status", { exact: true })
      .selectOption(consent);
    if (consent === "granted")
      await page
        .getByRole("textbox", {
          name: "Consent evidence / source",
          exact: true,
        })
        .fill("Fictional QA consent");
    await page.getByRole("checkbox", { name: new RegExp(name) }).check();
    await page
      .getByRole("button", { name: "Save parent", exact: true })
      .click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
  }
  await page.getByLabel("Classroom", { exact: true }).selectOption(room.id);
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page
    .getByRole("button", {
      name: `View Fictional QA en granted ${suffix}`,
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Edit parent", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Student name", exact: true })
    .fill("Fictional pupil edited");
  await page.getByRole("button", { name: "Save parent", exact: true }).click();
  await expect(
    page.getByText("Fictional pupil edited", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByLabel("Classroom", { exact: true }).selectOption(room.id);
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page.goto(`/studio?classroom=${room.id}`);
  await expect(
    page.getByText("3 parents", { exact: false }).first(),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Announcement title", exact: true })
    .fill(`QA persisted ${suffix}`);
  await page
    .getByRole("textbox", {
      name: "What would you like to share?",
      exact: true,
    })
    .fill(
      "Meeting on 30 November 2026 at 10 AM in Room 101. Please bring a notebook.",
    );
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(
    page.getByText("Saved to school database", { exact: true }),
  ).toBeVisible();
  const notices = await (
    await page.request.get("/api/backend/announcements")
  ).json();
  const notice = notices.find(
    (row: { title: string }) => row.title === `QA persisted ${suffix}`,
  );
  expect(notice.recipientCount).toBe(3);
  await expect(page).toHaveURL(new RegExp(`/studio\\?id=${notice.id}$`));
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Announcement title", exact: true }),
  ).toHaveValue(notice.title);
  await mkdir(folder, { recursive: true });
  await writeFile(
    `${folder}/roster.json`,
    JSON.stringify({
      roomId: room.id,
      noticeId: notice.id,
      title: notice.title,
    }),
  );
});
