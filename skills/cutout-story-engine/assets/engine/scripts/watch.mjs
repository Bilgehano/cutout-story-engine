#!/usr/bin/env node
/**
 * watch.mjs: let Gemini watch and listen to a video (picture + sound) and answer a prompt.
 * Used to break down reference videos (viral shorts) and our own renders with the same questions.
 *
 * Usage:
 *   node scripts/watch.mjs <video.mp4> [--prompt-file p.txt | --ask "..."] [--out result.md] [--model m]
 * The video is shrunk to 432x768 (~0.7 Mbit/s, mono audio) and sent inline. Needs GEMINI_API_KEY in .env.
 * The video and its sound are sent to Google.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import dotenv from "dotenv";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
dotenv.config({ path: path.join(ROOT, ".env"), quiet: true });
const key = process.env.GEMINI_API_KEY;
if (!key) { console.error("[watch] GEMINI_API_KEY missing in .env"); process.exit(1); }

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const input = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
if (!input) { console.error("usage: node scripts/watch.mjs <video> [--prompt-file f | --ask q] [--out f]"); process.exit(1); }
const prompt = opt("prompt-file") ? fs.readFileSync(opt("prompt-file"), "utf8") : opt("ask") ?? "Describe this video in detail.";
const models = opt("model") ? [opt("model")] : ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.1-pro-preview"];

const small = path.join(os.tmpdir(), `watch-${Date.now()}.mp4`);
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.resolve(input), "-vf", "scale=432:768:force_original_aspect_ratio=decrease,pad=432:768:(ow-iw)/2:(oh-ih)/2",
  "-c:v", "libx264", "-preset", "veryfast", "-b:v", "700k", "-maxrate", "900k", "-bufsize", "1800k", "-r", "24",
  "-c:a", "aac", "-ac", "1", "-b:a", "64k", "-movflags", "+faststart", small]);
const data = fs.readFileSync(small).toString("base64");
fs.rmSync(small, { force: true });
if (data.length > 19.5e6) { console.error(`[watch] video too large for inline upload (${(data.length / 1e6).toFixed(1)} MB base64)`); process.exit(1); }

let answer;
// Busy servers (503), quota spikes (429) and header timeouts are common on the free tier: try every model,
// then wait and go round again (15s, 45s, 90s) before giving up.
const waits = [0, 15000, 45000, 90000];
for (const wait of waits) {
  if (answer) break;
  if (wait) { console.error(`[watch] all models busy; retrying in ${wait / 1000}s`); await new Promise((r) => setTimeout(r, wait)); }
  for (const model of models) {
    let res, j;
    try {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ inline_data: { mime_type: "video/mp4", data } }, { text: prompt }] }],
          generationConfig: { temperature: 0.2 },
        }),
      });
      j = await res.json();
    } catch (error) {
      console.error(`[watch] ${model}: ${error.cause?.code ?? error.message}`);
      continue;
    }
    if (!res.ok) { console.error(`[watch] ${model}: ${res.status} ${j.error?.message ?? ""}`.slice(0, 200)); continue; }
    const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (text.trim()) { answer = { model, text }; break; }
  }
}
if (!answer) { console.error("[watch] no Gemini model answered"); process.exit(1); }
const out = `# ${path.basename(input)} (${answer.model})\n\n${answer.text}\n`;
if (opt("out")) fs.writeFileSync(opt("out"), out);
console.log(out);
