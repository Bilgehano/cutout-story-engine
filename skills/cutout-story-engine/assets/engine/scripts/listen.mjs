#!/usr/bin/env node
/**
 * listen.mjs: let Gemini listen to the rendered episode (or any audio file) and write a review.
 * Claude cannot hear audio; this script sends the soundtrack to the Gemini API with the episode's
 * timeline and returns a timestamped critique that Claude can read and act on.
 *
 * Usage:
 *   node scripts/listen.mjs                      review out/episode-N/episode_N.mp4 (newest session)
 *   node scripts/listen.mjs --file public/sfx/x.mp3 --ask "Is this sound unpleasant?"
 *   node scripts/listen.mjs --model gemini-2.5-pro
 * Writes sessions/episode-N/listen.md (episode mode) and prints it.
 * Needs GEMINI_API_KEY in .env. Audio is sent to Google.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import dotenv from "dotenv";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
dotenv.config({ path: path.join(ROOT, ".env"), quiet: true });
const key = process.env.GEMINI_API_KEY;
if (!key) { console.error("[listen] GEMINI_API_KEY missing in .env"); process.exit(1); }

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const models = opt("model") ? [opt("model")] : ["gemini-3.8-flash", "gemini-3.1-pro-preview", "gemini-3.5-flash"];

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
  // Busy servers (503), quota spikes (429) and header timeouts are common on the free tier: retry with waits.
  for (const wait of [0, 15000, 45000, 90000]) {
    if (wait) { console.error(`[listen] all models busy; retrying in ${wait / 1000}s`); await new Promise((r) => setTimeout(r, wait)); }
    for (const model of models) {
      let res, j;
      try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ inline_data: { mime_type: "audio/mp3", data } }, { text: prompt }] }],
            generationConfig: { temperature: 0.3 },
          }),
        });
        j = await res.json();
      } catch (error) {
        console.error(`[listen] ${model}: ${error.cause?.code ?? error.message}`);
        continue;
      }
      if (!res.ok) { console.error(`[listen] ${model}: ${res.status} ${j.error?.message ?? ""}`.slice(0, 300)); continue; }
      const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (text.trim()) return { model, text };
    }
  }
  throw new Error("no Gemini model answered");
}

const file = opt("file");
if (file) {
  const mp3 = toMp3(path.resolve(ROOT, file));
  const { model, text } = await ask(mp3, opt("ask") ?? "Describe this audio clip precisely: what it sounds like, how pleasant or unpleasant it is, its loudness and any artefacts.");
  fs.rmSync(mp3, { force: true });
  console.log(`# ${path.basename(file)} (${model})\n\n${text}`);
} else {
  const sessions = fs.readdirSync(path.join(ROOT, "sessions")).filter((d) => /^episode-\d+$/.test(d)).sort((a, b) => +a.split("-")[1] - +b.split("-")[1]);
  const dir = path.join(ROOT, "sessions", sessions.at(-1));
  const { ep, text: tl } = timeline();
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
  fs.rmSync(mp3, { force: true });
  const out = `# Gemini listening review (${model}, ${new Date().toISOString()})\n\n${text}\n`;
  fs.writeFileSync(path.join(dir, "listen.md"), out);
  console.log(out);
}
