/** Records actual public-preview interactions, with fictional browser-local data only.
 * npm ci --prefix frontend; node scripts/record_submission_demo.mjs
 * Output raw capture + timing evidence. Package with scripts/package_demo_video.py.
 */
import { chromium } from "../frontend/node_modules/@playwright/test/index.mjs";
import { mkdir, writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, ".."),
  folder = resolve(root, "output/video");
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: folder, size: { width: 1280, height: 720 } },
  reducedMotion: "reduce",
});
const start = performance.now();
const page = await context.newPage();
const video = page.video();
const segments = [];
let audioCue = null;
const audioCues = [];
const seconds = () => (performance.now() - start) / 1000;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
async function scene(caption, action, hold = 5000) {
  const begin = seconds();
  await action();
  await pause(hold);
  segments.push({ start: begin, end: seconds(), caption });
  console.log(`${Math.round(seconds())}s: ${caption}`);
}
const button = (name) => page.getByRole("button", { name, exact: true });
const link = (name) => page.getByRole("link", { name, exact: true });
const backend = [];
page.on("request", (r) => {
  if (r.url().includes("/api/")) backend.push(r.url());
});
try {
  await scene(
    "AUDIRE: a sent message is not necessarily a received message. Frontend-only preview; fictional records and no real calls.",
    async () => {
      await page.goto("https://audire.vercel.app/", {
        waitUntil: "domcontentloaded",
      });
      await page
        .getByRole("complementary", { name: "Frontend-only preview" })
        .waitFor();
    },
    6000,
  );
  await scene(
    "Start Demo opens a fictional school and an editable sample. No registration, backend or API keys are needed here.",
    async () => {
      await button("Start Demo").click();
      await page.waitForURL(/\/demo\?id=/);
    },
    5000,
  );
  const id = new URL(page.url()).searchParams.get("id");
  await scene(
    "Teachers type, paste or use the external Wispr Flow app in normal text fields. This recording uses the exact sample.",
    async () => {
      await link("Open sample in studio").click();
      await page
        .getByRole("textbox", { name: "Announcement title", exact: true })
        .fill("Parent-teacher meeting demo");
      await page.locator("#announcement-title").scrollIntoViewIfNeeded();
    },
    6500,
  );
  await scene(
    "The teacher selects a classroom, consented recipients and priority. Save draft keeps this preview record on this browser.",
    async () => {
      await button("Save draft").click();
      await page
        .getByText("Draft saved to this browser’s preview storage.", {
          exact: true,
        })
        .waitFor();
    },
    5000,
  );
  await scene(
    "Process opens predefined sample hints for teacher review. No AI extraction or unrestricted language parsing runs in this preview.",
    async () => {
      await button("Process announcement").click();
      await page
        .getByRole("heading", {
          name: "Active provider: Browser preview · predefined sample / manual",
        })
        .waitFor();
      await page
        .getByRole("heading", {
          name: "Active provider: Browser preview · predefined sample / manual",
        })
        .scrollIntoViewIfNeeded();
    },
    6500,
  );
  await scene(
    "The teacher checks 30 November 2026, 10:00 AM IST, Room 101 and the 30-minute duration. Every detail remains reviewable.",
    async () => {
      await page.locator("#event-date").scrollIntoViewIfNeeded();
    },
    6000,
  );
  for (const [code, name] of [
    ["en", "English"],
    ["hi", "Hindi"],
    ["kn", "Kannada"],
  ]) {
    await scene(
      `${name}: an authored sample translation and bundled synthetic CC0 audio. This is not live Sarvam translation or speech.`,
      async () => {
        await page
          .getByLabel("Review language", { exact: true })
          .selectOption(code);
        await page.locator("#translation-text").scrollIntoViewIfNeeded();
        await pause(2200);
        const audio = page.locator("audio");
        await audio.scrollIntoViewIfNeeded();
        await audio.evaluate(async (a) => {
          if (a.readyState < 1)
            await new Promise((done) =>
              a.addEventListener("loadedmetadata", done, { once: true }),
            );
          await a.play();
        });
        audioCues.push({ language: code, at: seconds(), duration: 2.2 });
        await pause(2200);
        await audio.evaluate((a) => a.pause());
        await button("Confirm language review").click();
        await button("Language review confirmed").waitFor();
      },
      2300,
    );
  }
  await scene(
    "Four teacher confirmations and reviewed languages are required. Source edits require renewed approval.",
    async () => {
      for (const box of await page.getByRole("checkbox").all())
        await box.check();
      await button("Approve announcement").scrollIntoViewIfNeeded();
    },
    5500,
  );
  await scene(
    "Approval is explicit. It saves this revision but does not create calls automatically.",
    async () => {
      await button("Approve announcement").click();
      await page.getByRole("dialog").waitFor();
      await pause(2200);
      await button("Save teacher approval").click();
      await link("Prepare simulated delivery").waitFor();
    },
    3500,
  );
  await scene(
    "The teacher separately queues simulated calls for consented recipients. No telephone provider receives a request.",
    async () => {
      await link("Prepare simulated delivery").click();
      await button("Queue simulated calls").scrollIntoViewIfNeeded();
      await pause(1800);
      await button("Queue simulated calls").click();
      await link("Open parent phone simulator").waitFor();
    },
    3500,
  );
  await scene(
    "Choose a fictional parent. The phone uses that parent’s reviewed preferred language.",
    async () => {
      await link("Open parent phone simulator").click();
      await button("Answer").waitFor({ state: "visible" });
      await button("Answer").click({ trial: true });
      await button("Answer").scrollIntoViewIfNeeded();
    },
    5000,
  );
  await scene(
    "Answering leaves acknowledgement pending. Listen to the bundled English sample; this is a simulated call.",
    async () => {
      await button("Answer").click();
      const audio = page.locator("audio");
      await audio.scrollIntoViewIfNeeded();
      audioCue = seconds();
      await audio.evaluate((a) => a.play());
      await pause(5000);
      await audio.evaluate((a) => a.pause());
    },
    2000,
  );
  await scene(
    "Key 2 repeats the message. Key 1 explicitly acknowledges it. Key 3 offers a callback request.",
    async () => {
      await button("2 Repeat").click();
      await pause(1500);
      await page.locator("audio").evaluate((a) => a.pause());
      await button("1 Acknowledge").click();
      await page
        .getByText("Acknowledgement saved in this browser’s preview storage.", {
          exact: false,
        })
        .waitFor();
    },
    5500,
  );
  await scene(
    "The dashboard reads actual local preview events. One acknowledgement from three deliveries. Two recipients still await a response.",
    async () => {
      await page.goto(
        `https://audire.vercel.app/dashboard?announcementId=${id}`,
        { waitUntil: "domcontentloaded" },
      );
      await page.getByText("33.3%", { exact: true }).first().waitFor();
      await page
        .getByText("33.3%", { exact: true })
        .first()
        .scrollIntoViewIfNeeded();
    },
    7000,
  );
  await scene(
    "Refresh preserves this browser’s preview records. The separate Docker app persists its workflow in PostgreSQL.",
    async () => {
      await page.reload();
      await page.getByText("33.3%", { exact: true }).first().waitFor();
      await page
        .getByText("33.3%", { exact: true })
        .first()
        .scrollIntoViewIfNeeded();
    },
    5000,
  );
  await scene(
    "Try audire.vercel.app. Code: github.com/Shreyas-a-j/audire. Docker starts without secret keys. Real carrier calls remain unverified.",
    async () => {
      await page.evaluate(() => scrollTo(0, 0));
    },
    6000,
  );
  if (backend.length) throw new Error("Unexpected backend traffic");
  const state = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("audire:browser-preview:v1")),
  );
  if (
    state.deliveries.filter((d) => d.response === "acknowledged").length !== 1
  )
    throw new Error("Acknowledgement evidence missing");
  await writeFile(
    resolve(folder, "capture-evidence.json"),
    JSON.stringify(
      {
        url: "https://audire.vercel.app/",
        capturedAt: new Date().toISOString(),
        segments,
        audioCue,
        audioCues,
        backendRequests: backend.length,
        acknowledged: 1,
        notes:
          "Actual isolated Chromium capture. Captioned; no presenter narration. Sample audio excerpt is the identical bundled English WAV, mixed at its phone playback cue.",
      },
      null,
      2,
    ),
  );
  await context.close();
  await video.saveAs(resolve(folder, "AUDIRE_Demo_Raw.webm"));
  const original = await video.path();
  if (original !== resolve(folder, "AUDIRE_Demo_Raw.webm")) {
    const { unlink } = await import("node:fs/promises");
    await unlink(original);
  }
  console.log("Recording saved; no backend requests or real calls.");
} finally {
  await browser.close();
}
