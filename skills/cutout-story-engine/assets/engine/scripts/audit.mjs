#!/usr/bin/env node
/**
 * Picture and sound audit of a finished render (or a set still) against the viral baseline
 * (references/benchmark.md). The plan lint cannot see colour, brightness or how a cut reads; this does.
 *
 *   node scripts/audit.mjs                       # the active episode's render
 *   node scripts/audit.mjs out/episode-2/episode_2.mp4 [--out sessions/episode-2/audit.json]
 *   node scripts/audit.mjs out/environments/Hallway.png   # a set still: brightness and colour only
 *
 * --authored reports the reference thresholds as notes. An unreadable picture still fails.
 */
import fs from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";
import { isMain } from "./workspace.mjs";

/**
 * Calibrated on four viral German story shorts (2026-12), which all pass: brightness 111-130, opening 79-122,
 * saturation 14-34, dark (Y < 70) at most 9s in a row and 33% of the runtime. The pilot's episode 2 (brightness 52,
 * 29s dark in a row, 88% dark) and episode 1 (22s dark, 45%) fail. Scene detection misses cuts in continuous
 * animation (an infographic reference measured 0.8 per 10s), so visible changes are reported, not enforced.
 */
export const AUDIT = { brightness: 95, openingBrightness: 75, darkY: 70, darkRunSec: 10, darkShare: 0.35, saturation: 12, changesPer10: 2.5, silenceSec: 0.5, stillBrightness: 100 };

const ff = (input, args) => spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", input, ...args, "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 }).stderr ?? "";
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const values = (log, key) => [...log.matchAll(new RegExp(`${key}=([0-9.]+)`, "g"))].map((m) => Number(m[1]));

/** Integrated loudness (LUFS) of an audio or video file. */
export function lufs(file) {
  const log = ff(file, ["-vn", "-af", "ebur128"]);
  return Number(log.slice(log.lastIndexOf("Summary")).match(/I:\s+(-?[0-9.]+)/)?.[1]);
}

function pictureChecks(stats, checks, authored) {
  const high = values(stats, "lavfi.signalstats.YMAX");
  const low = values(stats, "lavfi.signalstats.YMIN");
  const decoded = high.length > 0 && low.length === high.length && high.some((y, i) => y > low[i]);
  return [
    { key: "picture", ok: decoded, value: decoded ? "decoded" : "missing or flat", want: "decoded frames with luma detail" },
    ...checks.map((c) => authored ? { ...c, soft: true } : c),
  ];
}

export function auditStill(file, { authored = false } = {}) {
  const log = ff(file, ["-vf", "signalstats,metadata=mode=print"]);
  const y = mean(values(log, "lavfi.signalstats.YAVG"));
  const sat = mean(values(log, "lavfi.signalstats.SATAVG"));
  const checks = pictureChecks(log, [
    { key: "brightness", ok: y >= AUDIT.stillBrightness, value: Math.round(y), want: `>= ${AUDIT.stillBrightness}` },
    { key: "saturation", ok: sat >= AUDIT.saturation, value: Math.round(sat * 10) / 10, want: `>= ${AUDIT.saturation}` },
  ], authored);
  return { file, checks, ok: checks.every((c) => c.ok || c.soft) };
}

export function auditVideo(file, { authored = false } = {}) {
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", file], { encoding: "utf8" }));
  const duration = Number(probe.format.duration);
  if (!(duration > 0)) throw new Error(`Invalid video duration: ${file}`);
  const stats = ff(file, ["-an", "-vf", "fps=2,signalstats,metadata=mode=print"]);
  const ys = values(stats, "lavfi.signalstats.YAVG");
  const sats = values(stats, "lavfi.signalstats.SATAVG");
  const opening = mean(ys.slice(0, 4));
  // Longest run of dark frames (two samples per second).
  let run = 0, longest = 0, longestAt = 0;
  ys.forEach((y, i) => { run = y < AUDIT.darkY ? run + 1 : 0; if (run > longest) { longest = run; longestAt = (i - run + 1) / 2; } });
  const darkShare = ys.filter((y) => y < AUDIT.darkY).length / Math.max(1, ys.length);
  const changes = (ff(file, ["-an", "-vf", "select='gt(scene,0.25)',showinfo"]).match(/pts_time:/g) ?? []).length;
  const audio = ff(file, ["-vn", "-af", "silencedetect=n=-45dB:d=" + AUDIT.silenceSec]);
  const silences = [...audio.matchAll(/silence_end: ([0-9.]+) \| silence_duration: ([0-9.]+)/g)]
    .map((m) => ({ at: Number(m[1]) - Number(m[2]), sec: Number(m[2]) }))
    .filter((s) => s.at + s.sec < duration - 0.3);
  const checks = pictureChecks(stats, [
    { key: "brightness", ok: mean(ys) >= AUDIT.brightness, value: Math.round(mean(ys)), want: `>= ${AUDIT.brightness} (references 110-130)` },
    { key: "openingBrightness", ok: opening >= AUDIT.openingBrightness, value: Math.round(opening), want: `>= ${AUDIT.openingBrightness} in the first 2s` },
    { key: "darkRun", ok: longest / 2 <= AUDIT.darkRunSec, value: `${longest / 2}s at ${longestAt}s`, want: `dark (Y < ${AUDIT.darkY}) at most ${AUDIT.darkRunSec}s in a row` },
    { key: "darkShare", ok: darkShare <= AUDIT.darkShare, value: `${Math.round(darkShare * 100)}%`, want: `at most ${AUDIT.darkShare * 100}% of the runtime dark` },
    { key: "saturation", ok: mean(sats) >= AUDIT.saturation, value: Math.round(mean(sats) * 10) / 10, want: `>= ${AUDIT.saturation} (references 14-34)` },
    { key: "changes", soft: true, ok: (changes / duration) * 10 >= AUDIT.changesPer10, value: Math.round((changes / duration) * 100) / 10, want: `>= ${AUDIT.changesPer10} visible changes per 10s (references 3-6; reported only)` },
    { key: "silence", ok: !silences.length, value: silences.length ? silences.map((s) => `${s.sec.toFixed(1)}s at ${s.at.toFixed(1)}s`).join(", ") : "none", want: `no silence over ${AUDIT.silenceSec}s` },
  ], authored);
  const hasAudio = probe.streams.some((stream) => stream.codec_type === "audio");
  checks.push({ key: "audio", ok: hasAudio, value: hasAudio ? "present" : "missing", want: "audio stream" });
  // Per-second brightness, so a fix can find the dark stretch.
  const perSecond = ys.filter((_, i) => i % 2 === 0).map(Math.round);
  return { file, duration, checks, perSecond, ok: checks.every((c) => c.ok || c.soft) };
}

export function report(result) {
  const lines = result.checks.map((c) => `${c.ok ? "ok  " : c.soft ? "note" : "FAIL"} ${c.key}: ${c.value} (${c.soft ? "reference" : "want"} ${c.want})`);
  return `[audit] ${result.file}\n${lines.join("\n")}${result.ok ? "\n[audit] Technical checks passed; review picture and sound in context." : "\n[audit] Check failed. Report the findings; ask before another render or audio generation."}`;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const outAt = args.indexOf("--out");
  const out = outAt >= 0 ? args[outAt + 1] : undefined;
  let file = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--out");
  let authored = args.includes("--authored");
  if (!file) {
    const latest = Math.max(0, ...fs.readdirSync("sessions").map((d) => Number(d.match(/^episode-(\d+)$/)?.[1] ?? 0)));
    file = `out/episode-${latest}/episode_${latest}.mp4`;
    const plan = `sessions/episode-${latest}/plan.json`;
    if (fs.existsSync(plan)) authored ||= JSON.parse(fs.readFileSync(plan, "utf8")).direction === "authored";
  }
  if (!fs.existsSync(file)) { console.error(`[audit] missing ${file}`); process.exit(1); }
  const result = /\.(png|jpe?g)$/i.test(file) ? auditStill(file, { authored }) : auditVideo(file, { authored });
  console.log(report(result));
  if (out) fs.writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
  if (!result.ok) process.exitCode = 1;
}
