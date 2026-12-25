#!/usr/bin/env node
/**
 * watch.mjs: let Gemini watch and listen to a video (picture + sound) and answer a prompt.
 * Used to break down reference videos (viral shorts) and our own renders with the same questions.
 *
 * Usage:
 *   node scripts/watch.mjs <video.mp4> --gemini [--prompt-file p.txt | --ask "..."] [--out result.md] [--model m]
 * The video is shrunk to 432x768 (~0.7 Mbit/s, mono audio) and sent inline. Needs GEMINI_API_KEY in .env.
 * The video and its sound are sent to Google.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { analyseMedia, requireGemini } from "./gemini.mjs";

const args = process.argv.slice(2);
requireGemini(args);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const input = args.find((a, i) => !a.startsWith("--") && (!args[i - 1]?.startsWith("--") || args[i - 1] === "--gemini"));
if (!input) { console.error("usage: node scripts/watch.mjs <video> --gemini [--prompt-file f | --ask q] [--out f]"); process.exit(1); }
const prompt = opt("prompt-file") ? fs.readFileSync(opt("prompt-file"), "utf8") : opt("ask") ?? "Describe this video in detail.";

const small = path.join(os.tmpdir(), `watch-${Date.now()}.mp4`);
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.resolve(input), "-vf", "scale=432:768:force_original_aspect_ratio=decrease,pad=432:768:(ow-iw)/2:(oh-ih)/2",
  "-c:v", "libx264", "-preset", "veryfast", "-b:v", "700k", "-maxrate", "900k", "-bufsize", "1800k", "-r", "24",
  "-c:a", "aac", "-ac", "1", "-b:a", "64k", "-movflags", "+faststart", small]);
const data = fs.readFileSync(small).toString("base64");
fs.rmSync(small, { force: true });
if (data.length > 19.5e6) { console.error(`[watch] video too large for inline upload (${(data.length / 1e6).toFixed(1)} MB base64)`); process.exit(1); }

const answer = await analyseMedia(data, "video/mp4", prompt, opt("model"));
const out = `# ${path.basename(input)} (${answer.model})\n\n${answer.text}\n`;
if (opt("out")) fs.writeFileSync(opt("out"), out);
console.log(out);
