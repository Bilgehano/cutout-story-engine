#!/usr/bin/env node
/**
 * benchmark.mjs: measure reference videos (for example viral shorts the creator picked) and our own
 * render with the same yardstick, and print one comparison table.
 *
 * Usage:
 *   node scripts/benchmark.mjs ref1.mp4 ref2.mp4 [--ours out/episode-1/episode_1.mp4] [--out research/benchmark.md] [--gemini]
 *
 * Measured on every video with ffmpeg: length, cuts per 10 s (scene change > 0.3; dark, similar shots
 * hide cuts, so ours also gets the exact count from episode.json), brightness and saturation (0-255),
 * loudness and loudness range, and gaps of real silence over 1 s.
 * Measured exactly on ours from src/data/episode.json: speech share, words per second (whole runtime),
 * speech gaps over 1 s, caption coverage and the average shot length.
 * --gemini also lets Gemini watch every video with the same ten breakdown questions
 * (scripts/prompts/breakdown.txt, needs GEMINI_API_KEY; video and sound are sent to Google) and writes
 * <out>.<name>.md next to the table. Gemini's speech share and scores are estimates: trust measurements.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const valued = new Set(["ours", "out"]);
const refs = args.filter((a, i) => !a.startsWith("--") && !(args[i - 1]?.startsWith("--") && valued.has(args[i - 1].slice(2))));
const ours = opt("ours");
if (!refs.length && !ours) {
  console.error("usage: node scripts/benchmark.mjs ref.mp4 [...] [--ours out/episode-N/episode_N.mp4] [--out research/benchmark.md] [--gemini]");
  process.exit(1);
}

const ff = (input, filters, audio = false) => {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", input, ...(audio ? ["-vn", "-af", filters] : ["-an", "-vf", filters]), "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 });
  return run.stderr ?? "";
};
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

function measure(file) {
  const duration = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).trim());
  const cuts = (ff(file, "select='gt(scene,0.3)',showinfo").match(/pts_time:/g) ?? []).length;
  const stats = ff(file, "fps=2,signalstats,metadata=mode=print");
  const grab = (key) => [...stats.matchAll(new RegExp(`${key}=([0-9.]+)`, "g"))].map((m) => Number(m[1]));
  const loud = ff(file, "ebur128", true);
  const summary = loud.slice(loud.lastIndexOf("Summary"));
  const silences = [...ff(file, "silencedetect=n=-45dB:d=1", true).matchAll(/silence_duration: ([0-9.]+)/g)].map((m) => Number(m[1]));
  return {
    duration,
    cutsPer10: (cuts / duration) * 10,
    brightness: mean(grab("lavfi.signalstats.YAVG")),
    saturation: mean(grab("lavfi.signalstats.SATAVG")),
    lufs: Number(summary.match(/I:\s+(-?[0-9.]+)/)?.[1]),
    lra: Number(summary.match(/LRA:\s+([0-9.]+)/)?.[1]),
    silence: silences.length ? `${silences.length} (${silences.reduce((a, b) => a + b, 0).toFixed(1)} s)` : "none",
  };
}

/** Exact numbers for our own render from the produced episode data. */
function exact() {
  const file = path.join(ROOT, "src/data/episode.json");
  if (!fs.existsSync(file)) return null;
  const ep = JSON.parse(fs.readFileSync(file, "utf8"));
  const total = ep.totalDurationInFrames / ep.fps;
  const spans = [];
  let words = 0;
  let captioned = 0;
  for (const s of ep.scenes) for (const g of s.segments) {
    const start = (s.startFrame + g.startFrame) / ep.fps;
    const end = start + (g.durationInFrames ?? 0) / ep.fps;
    spans.push([start, end]);
    words += g.text.split(/\s+/).filter(Boolean).length;
    if (g.captions?.length) captioned += end - start;
  }
  spans.sort((a, b) => a[0] - b[0]);
  let covered = 0;
  let reach = 0;
  const gaps = [];
  for (const [a, b] of spans) {
    if (a - reach > 1) gaps.push(a - reach);
    covered += Math.max(0, b - Math.max(a, reach));
    reach = Math.max(reach, b);
  }
  if (total - reach > 1) gaps.push(total - reach);
  return {
    speech: `${Math.round((covered / total) * 100)}%`,
    wps: (words / total).toFixed(1),
    gaps: gaps.length ? `${gaps.length} (${gaps.reduce((x, y) => x + y, 0).toFixed(1)} s)` : "none",
    captions: `${Math.round((captioned / total) * 100)}%`,
    shot: `${(total / ep.scenes.length).toFixed(1)} s`,
    cutsPer10: ((ep.scenes.length - 1) / total) * 10,
  };
}

const rows = [];
for (const file of refs) rows.push({ name: path.basename(file), file, ...measure(file) });
if (ours) rows.push({ name: `**${path.basename(ours)}** (ours)`, file: ours, ...measure(ours), exact: exact() });

const f1 = (n) => (Number.isFinite(n) ? n.toFixed(1) : "?");
const table = [
  `| | ${rows.map((r) => r.name).join(" | ")} |`,
  `|---|${rows.map(() => "---").join("|")}|`,
  `| Length | ${rows.map((r) => `${f1(r.duration)} s`).join(" | ")} |`,
  `| Cuts per 10 s (scene detect) | ${rows.map((r) => f1(r.cutsPer10) + (r.exact ? ` (scene changes ${f1(r.exact.cutsPer10)})` : "")).join(" | ")} |`,
  `| Brightness (0-255) | ${rows.map((r) => f1(r.brightness)).join(" | ")} |`,
  `| Saturation | ${rows.map((r) => f1(r.saturation)).join(" | ")} |`,
  `| Loudness (LUFS) / range (LU) | ${rows.map((r) => `${f1(r.lufs)} / ${f1(r.lra)}`).join(" | ")} |`,
  `| Real silence over 1 s | ${rows.map((r) => r.silence).join(" | ")} |`,
];
const mine = rows.find((r) => r.exact)?.exact;
if (mine) {
  const only = (v) => rows.map((r) => (r.exact ? v : "not measured")).join(" | ");
  table.push(
    `| Speech share | ${only(mine.speech)} |`,
    `| Words per second (whole runtime) | ${only(mine.wps)} |`,
    `| Speech gaps over 1 s | ${only(mine.gaps)} |`,
    `| Captions on screen | ${only(mine.captions)} |`,
    `| Average scene (camera moves inside not counted) | ${only(mine.shot)} |`,
  );
}
const text = `# Benchmark (${new Date().toISOString().slice(0, 10)})\n\n${table.join("\n")}\n\nViral German story shorts measured in 2026: speech 85-95%, 2.3-3.2 words per second, a visible change every 1.5-3 s, brightness 79-115, no silence over 0.5 s except right before a scare.\n`;
console.log(text);
const out = opt("out");
if (out) {
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, text);
}

if (args.includes("--gemini")) {
  const prompt = path.join(ROOT, "scripts/prompts/breakdown.txt");
  for (const r of rows) {
    const target = `${(out ?? "benchmark.md").replace(/\.md$/, "")}.${path.basename(r.file, path.extname(r.file))}.md`;
    console.log(`[benchmark] Gemini watches ${r.file} -> ${target}`);
    const review = spawnSync(process.execPath, [path.join(ROOT, "scripts/watch.mjs"), r.file, "--gemini", "--prompt-file", prompt, "--out", target], { stdio: "inherit" });
    if (review.status !== 0) {
      console.error("[benchmark] Optional analysis stopped. Local measurements are still available.");
      process.exitCode = 1;
      break;
    }
  }
}
