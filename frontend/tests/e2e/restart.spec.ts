import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
const folder = process.env.AUDIRE_QA_STATE ?? "/tmp/audire-phase8-state";
test("saved roster, draft and explicit parent responses survive container recreation", async ({
  browser,
}) => {
  const judge = JSON.parse(await readFile(`${folder}/judge.json`, "utf8"));
  const roster = JSON.parse(await readFile(`${folder}/roster.json`, "utf8"));
  const context = await browser.newContext({
    storageState: `${folder}/session.json`,
  });
  const page = await context.newPage();
  await page.goto(`/deliveries?announcementId=${judge.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const records = await (
    await context.request.get(
      `/api/backend/deliveries?announcementId=${judge.id}`,
    )
  ).json();
  expect(records).toHaveLength(3);
  const english = records.find(
    (row: { language: string }) => row.language === "en",
  );
  expect(english.response).toBe("acknowledged");
  expect(english.attempt.repeatCount).toBe(1);
  expect(
    records.find((row: { language: string }) => row.language === "hi").response,
  ).toBe("callback_requested");
  const draft = await (
    await context.request.get(`/api/backend/announcements/${roster.noticeId}`)
  ).json();
  expect(draft.title).toBe(roster.title);
  expect(draft.recipientCount).toBe(3);
  const rooms = await (
    await context.request.get("/api/backend/classrooms")
  ).json();
  expect(
    rooms.find((row: { id: string }) => row.id === roster.roomId).room,
  ).toBe("Room 102");
  await page.goto(`/studio?id=${roster.noticeId}`);
  await expect(
    page.getByRole("textbox", { name: "Announcement title", exact: true }),
  ).toHaveValue(roster.title);
  await context.close();
  if (process.env.AUDIRE_QA_PILOT === "1") {
    const pilot = JSON.parse(await readFile(`${folder}/pilot.json`, "utf8"));
    const operator = await browser.newContext({
      storageState: `${folder}/pilot-session.json`,
    });
    const pilotPage = await operator.newPage();
    await pilotPage.goto("/pilot");
    await expect(pilotPage.getByText(/Saved status: approved/)).toBeVisible();
    const state = await (
      await operator.request.get("/api/backend/pilot/session")
    ).json();
    expect(state.contacts).toHaveLength(4);
    const notice = await (
      await operator.request.get(`/api/backend/announcements/${pilot.id}`)
    ).json();
    expect(notice.recipientCount).toBe(4);
    expect(notice.review.approvedAt).not.toBeNull();
    expect(
      await (await operator.request.get("/api/backend/deliveries")).json(),
    ).toEqual([]);
    await operator.close();
  }
});
