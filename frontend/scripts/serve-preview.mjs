/** Test helper for the already-built standalone preview; not a Vercel start command. */
import { cpSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
mkdirSync(`${root}.next/standalone/.next`, { recursive: true });
cpSync(`${root}.next/static`, `${root}.next/standalone/.next/static`, {
  recursive: true,
});
cpSync(`${root}public`, `${root}.next/standalone/public`, { recursive: true });
const environment = { ...process.env, PORT: "3100", HOSTNAME: "127.0.0.1" };
for (const key of Object.keys(environment)) {
  if (
    /^(BACKEND_URL|NEXT_PUBLIC_PREVIEW_MODE|GEMINI_|SARVAM_|TWILIO_|PILOT_|LIVE_|TELEPHONY_|AI_API_KEY|TRANSLATION_API_KEY|SPEECH_API_KEY)/.test(
      key,
    )
  )
    delete environment[key];
}
const server = spawn(process.execPath, [`${root}.next/standalone/server.js`], {
  env: environment,
  stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));
