#!/usr/bin/env node
/**
 * results.mjs: compare how the published episodes performed, per platform, against our own median and
 * the genre's peer videos. Used by /results (see the skill's references/platforms.md).
 *
 * Usage:
 *   node scripts/results.mjs init <episode>            write an empty sessions/episode-N/results.json
 *   node scripts/results.mjs [--at 72] [--out f.md]     print the comparison (snapshots nearest to 72 h)
 *
 * sessions/episode-N/results.json:
 *   { "episode": N, "tiktok": [snapshot...], "instagram": [snapshot...] }
 *   snapshot: { "hours": hours since posting, "views", "avgWatchSec", "fullWatchPct" (TikTok),
 *               "skipRatePct" (Instagram), "reach" (Instagram), "likes", "comments", "shares", "sends",
 *               "saves", "follows", "forYouPct" | "nonFollowerPct", "searchPct", "retention": { "2": 61, "5": 44 } }
 *   Percentages are 0-100. Leave unknown values null.
 * research/peers.json: [{ "platform", "url", "followers", "views", "likes", "comments", "shares", "saves",
 *   "lengthSec", "hours" }] public counts of comparable videos the creator picked (the genre baseline).
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const PLATFORMS = ["tiktok", "instagram"];

if (args[0] === "init") {
  const n = Number(args[1]);
  if (!Number.isInteger(n) || n < 1) { console.error("usage: node scripts/results.mjs init <episode>"); process.exit(1); }
  const file = path.join("sessions", `episode-${n}`, "results.json");
  if (fs.existsSync(file)) { console.log(`[results] ${file} exists; add a snapshot to it.`); process.exit(0); }
  const blank = (extra) => ({ hours: null, views: null, avgWatchSec: null, ...extra, likes: null, comments: null, shares: null, saves: null, follows: null, retention: {} });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({
    episode: n,
    tiktok: [blank({ fullWatchPct: null, forYouPct: null, searchPct: null })],
    instagram: [blank({ reach: null, skipRatePct: null, sends: null, nonFollowerPct: null })],
  }, null, 2) + "\n");
  console.log(`[results] wrote ${file}; fill one snapshot per platform at 24 h, 72 h and 7 days.`);
  process.exit(0);
}

const at = Number(opt("at") ?? 72);
const median = (xs) => {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return NaN;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};
const per = (x, views) => (Number.isFinite(x) && views > 0 ? (x / views) * 100 : NaN);

/** Episode length: the fitted render length, else the story bible's record. */
function lengthOf(n) {
  const timing = path.join("sessions", `episode-${n}`, "timing.json");
  if (fs.existsSync(timing)) return read(timing).fittedSec;
  const bible = fs.existsSync("story-bible.json") ? read("story-bible.json") : {};
  return bible.episodes?.find((e) => e.episodeNumber === n)?.durationSec;
}

const episodes = fs.existsSync("sessions")
  ? fs.readdirSync("sessions").filter((d) => /^episode-\d+$/.test(d)).map((d) => path.join("sessions", d, "results.json")).filter((f) => fs.existsSync(f)).map(read).sort((a, b) => a.episode - b.episode)
  : [];
const peers = fs.existsSync("research/peers.json") ? read("research/peers.json") : [];
if (!episodes.length && !peers.length) {
  console.log("[results] No results yet. After posting, run: node scripts/results.mjs init <episode>, then fill it from TikTok Studio and Instagram insights.");
  process.exit(0);
}

const rowsFor = (platform) => episodes.flatMap((ep) => {
  const snaps = (Array.isArray(ep[platform]) ? ep[platform] : ep[platform] ? [ep[platform]] : []).filter((s) => Number.isFinite(s?.views));
  if (!snaps.length) return [];
  const s = snaps.reduce((best, x) => (Math.abs((x.hours ?? Infinity) - at) < Math.abs((best.hours ?? Infinity) - at) ? x : best));
  const length = lengthOf(ep.episode);
  const ret = s.retention ?? {};
  // Instagram shows its rates per viewer (reach); TikTok per view. Divide the way each app does, so the table matches the screen.
  const base = platform === "instagram" && s.reach > 0 ? s.reach : s.views;
  const sent = [s.shares, platform === "instagram" ? s.sends : undefined].filter(Number.isFinite);
  const passedOn = sent.length ? sent.reduce((a, b) => a + b, 0) : NaN;
  return [{
    label: `Ep ${ep.episode}`,
    hours: s.hours,
    views: s.views,
    watch: s.avgWatchSec,
    watchPct: Number.isFinite(s.avgWatchSec) && length ? (s.avgWatchSec / length) * 100 : NaN,
    full: platform === "tiktok" ? s.fullWatchPct : NaN,
    skip: platform === "instagram" ? s.skipRatePct : NaN,
    hold: Number(ret["3"] ?? ret["2"] ?? ret["1"]),
    likes: per(s.likes, base),
    comments: per(s.comments, base),
    shares: per(passedOn, base),
    saves: per(s.saves, base),
    follows: Number.isFinite(s.follows) && base > 0 ? (s.follows / base) * 1000 : NaN,
    reachOut: platform === "tiktok" ? s.forYouPct : s.nonFollowerPct,
  }];
});

const f = (n, d = 1) => (Number.isFinite(n) ? n.toFixed(d) : "-");
const cols = [
  ["Age h", (r) => f(r.hours, 0)], ["Views", (r) => f(r.views, 0)], ["Avg watch s", (r) => f(r.watch)], ["Avg watch %", (r) => f(r.watchPct, 0)],
  ["Full watch %", (r) => f(r.full, 0)], ["Skip 3s %", (r) => f(r.skip, 0)], ["Held 1-3s %", (r) => f(r.hold, 0)],
  ["Likes %", (r) => f(r.likes, 2)], ["Comments %", (r) => f(r.comments, 3)], ["Shares %", (r) => f(r.shares, 3)],
  ["Saves %", (r) => f(r.saves, 3)], ["Follows per 1k", (r) => f(r.follows)], ["FYP or non-follower %", (r) => f(r.reachOut, 0)],
];
const keys = ["hours", "views", "watch", "watchPct", "full", "skip", "hold", "likes", "comments", "shares", "saves", "follows", "reachOut"];

const out = [`# Results (${new Date().toISOString().slice(0, 10)}; snapshots nearest to ${at} h)`, ""];
const flags = [];
for (const platform of PLATFORMS) {
  const rows = rowsFor(platform);
  const peerRows = peers.filter((p) => p.platform === platform && p.views > 0).map((p) => ({
    likes: per(p.likes, p.views), comments: per(p.comments, p.views), shares: per(p.shares, p.views), saves: per(p.saves, p.views),
    viewsPerFollower: p.followers ? p.views / p.followers : NaN,
  }));
  if (!rows.length && !peerRows.length) continue;
  out.push(`## ${platform === "tiktok" ? "TikTok" : "Instagram"}`, "", platform === "tiktok" ? "Rates per view, as TikTok Studio shows them." : "Rates per viewer (reach), as Instagram insights show them; peer rates are per public view, so they read slightly low against ours.", "", `| | ${cols.map((c) => c[0]).join(" | ")} |`, `|---|${cols.map(() => "---").join("|")}|`);
  for (const r of rows) out.push(`| ${r.label} | ${cols.map((c) => c[1](r)).join(" | ")} |`);
  const own = Object.fromEntries(keys.map((k) => [k, median(rows.map((r) => r[k]))]));
  if (rows.length >= 3) out.push(`| Our median | ${cols.map((c) => c[1](own)).join(" | ")} |`);
  if (peerRows.length) {
    const pm = { likes: median(peerRows.map((p) => p.likes)), comments: median(peerRows.map((p) => p.comments)), shares: median(peerRows.map((p) => p.shares)), saves: median(peerRows.map((p) => p.saves)) };
    out.push(`| Genre peers (median of ${peerRows.length}) | ${cols.map((c) => (["Likes %", "Comments %", "Shares %", "Saves %"].includes(c[0]) ? c[1](pm) : "")).join(" | ")} |`);
    const last = rows.at(-1);
    if (last) for (const k of ["likes", "comments", "shares", "saves"]) if (Number.isFinite(last[k]) && Number.isFinite(pm[k]) && last[k] < pm[k] * 0.6) flags.push(`${platform} ${last.label}: ${k} per view ${f(last[k], 3)}% is under 60% of the genre peers (${f(pm[k], 3)}%).`);
  }
  out.push("");
  const ages = rows.map((r) => r.hours).filter(Number.isFinite);
  if (ages.length > 1 && Math.max(...ages) > 1.5 * Math.min(...ages)) flags.push(`${platform}: snapshots are ${Math.min(...ages)}-${Math.max(...ages)} h old; compare episodes at the same age.`);
  if (rows.length >= 2) {
    const [prev, last] = rows.slice(-2);
    for (const [k, name, better] of [["watchPct", "average watch %", 1], ["full", "full watch %", 1], ["skip", "skip rate", -1], ["hold", "2-3 s hold", 1], ["shares", "shares per view", 1], ["comments", "comments per view", 1]]) {
      if (!Number.isFinite(prev[k]) || !Number.isFinite(last[k]) || prev[k] === 0) continue;
      const change = (last[k] - prev[k]) / Math.abs(prev[k]);
      if (change * better < -0.2) flags.push(`${platform} ${last.label}: ${name} fell ${Math.round(Math.abs(change) * 100)}% against ${prev.label} (${f(prev[k], 2)} -> ${f(last[k], 2)}).`);
      if (change * better > 0.2) flags.push(`${platform} ${last.label}: ${name} rose ${Math.round(change * 100)}% against ${prev.label}; find what changed and keep it.`);
    }
  }
}
if (flags.length) out.push("## Flags", "", ...flags.map((x) => `- ${x}`), "");
out.push("Read with references/platforms.md: rung A (our analytics) beats C (peers) beats D (benchmark blogs). Diagnose each platform separately from its retention curve first.");
const text = out.join("\n");
console.log(text);
if (opt("out")) {
  fs.mkdirSync(path.dirname(path.resolve(opt("out"))), { recursive: true });
  fs.writeFileSync(opt("out"), text + "\n");
}
