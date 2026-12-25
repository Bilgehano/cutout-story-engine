#!/usr/bin/env node
/**
 * listen.mjs: let Gemini listen to the rendered episode (or any audio file) and write a review.
 * Opt-in only: sends the soundtrack and episode timeline for a timestamped critique.
 *
 * Usage:
 *   node scripts/listen.mjs --gemini            review out/episode-N/episode_N.mp4 (newest session)
 *   node scripts/listen.mjs --gemini --file public/sfx/x.mp3 --ask "Is this sound unpleasant?"
 *   node scripts/listen.mjs --gemini --model gemini-2.5-pro
 * Writes sessions/episode-N/listen.md (episode mode) and prints it.
 * Needs GEMINI_API_KEY in .env. Audio is sent to Google.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { analyseMedia, requireGemini } from "./gemini.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

const args = process.argv.slice(2);
requireGemini(args);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}.${Math.floor((sec % 1) * 10)}`;

function timeline() {
  const ep = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/episode.json"), "utf8"));
  const fps = ep.fps;
  const rows = [];
  for (const s of ep.scenes) {
    const t0 = s.startFrame / fps;
    rows.push(`[${fmt(t0)}] SCENE ${s.id} (${(s.durationInFrames / fps).toFixed(1)}s, set ${s.environmentId}${s.ambienceFile ? "" : ", no ambience"}${s.musicMute ? ", music muted" : ""})`);
    for (const g of s.segments) rows.push(`  [${fmt(t0 + g.startFrame / fps)}] ${g.lineType} ${g.speakerId}: "${g.text}"`);
    for (const x of s.sfx) rows.push(`  [${fmt(t0 + x.startFrame / fps)}] sfx ${path.basename(x.file)}`);
  }
  return { ep, text: rows.join("\n") };
}

function toMp3(src) {
  const out = path.join(os.tmpdir(), `listen-${Date.now()}.mp3`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", src, "-vn", "-ac", "1", "-ar", "24000", "-b:a", "64k", out]);
  return out;
}

async function ask(audioPath, prompt) {
  const data = fs.readFileSync(audioPath).toString("base64");
  fs.rmSync(audioPath);
  return analyseMedia(data, "audio/mp3", prompt, opt("model"));
}

const file = opt("file");
if (file) {
  const mp3 = toMp3(path.resolve(ROOT, file));
  const { model, text } = await ask(mp3, opt("ask") ?? "Describe this audio clip precisely: what it sounds like, how pleasant or unpleasant it is, its loudness and any artefacts.");
  console.log(`# ${path.basename(file)} (${model})\n\n${text}`);
} else {
  const sessions = fs.readdirSync(path.join(ROOT, "sessions")).filter((d) => /^episode-\d+$/.test(d)).sort((a, b) => +a.split("-")[1] - +b.split("-")[1]);
  const dir = path.join(ROOT, "sessions", sessions.at(-1));
  const { ep, text: tl } = timeline();
  if (sessions.at(-1) !== `episode-${ep.episodeNumber}`) throw new Error("Render does not match the active session. No audio sent.");
  const mp4 = path.join(ROOT, `out/episode-${ep.episodeNumber}/episode_${ep.episodeNumber}.mp4`);
  const mp3 = toMp3(mp4);
  const extra = opt("ask") ? `\nThe creator especially wants to know: ${opt("ask")}\n` : "";
  const read = (f) => (fs.existsSync(path.join(ROOT, f)) ? JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")) : {});
  const bible = read("story-bible.json");
  const series = read("series.json");
  const used = new Set(ep.scenes.flatMap((s) => s.segments.map((g) => g.speakerId)));
  const cast = (bible.characters ?? []).filter((c) => used.has(c.id)).map((c) => `${c.name ?? c.id} (${c.role ?? ""}): ${(c.design ?? "").slice(0, 160)}`);
  if (used.has("narrator")) cast.push(`narrator: ${series.narration === "storyteller" ? "storyteller who addresses the viewer as the protagonist" : "storyteller"}`);
  const prompt = `You are a strict sound designer and dialogue director reviewing the soundtrack of a vertical short-form animated episode (${series.genre ?? "story"}; audience ${series.audience ?? "TikTok"}; tone: ${series.tone ?? "n/a"}). Total length ${fmt(ep.totalDurationInFrames / ep.fps)}.
Speech language: ${ep.languageCode ?? series.language ?? "unknown"}. Characters:
${cast.join("\n")}
Here is the planned timeline (timestamps match the audio):
${tl}
${extra}
Listen to the whole audio and answer in English, as a list sorted by time, each item: [m:ss] what you hear, the problem, how bad (1-3), and a concrete fix.
Cover: (1) any sound effect that is unpleasant, gross, wet, synthetic, too loud or does not match its label; (2) pacing: stretches that feel slow, dead air, lines that drag; (3) voice acting per character: emotion, energy, whether a delivery contradicts its line, whispers, unnatural pronunciation or a foreign accent for this language; (4) mix: music too loud or quiet, ambience, sudden level jumps.
End with the 5 most important fixes, most important first.`;
  const { model, text } = await ask(mp3, prompt);
  const out = `# Gemini listening review (${model}, ${new Date().toISOString()})\n\n${text}\n`;
  fs.writeFileSync(path.join(dir, "listen.md"), out);
  console.log(out);
}
