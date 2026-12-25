#!/usr/bin/env node
/**
 * Cover still of a produced episode: one scene of sessions/episode-<n>/episode.json without captions, cards,
 * HUD or music, the camera held on one framing, and a title card (episode number only for serials).
 *
 *   node scripts/cover.mjs [episode number] [--scene <id>] [--camera x,y,zoom] [--title "text"]
 *     -> out/episode-<n>/cover.png (1080x1920)
 *
 * Defaults: the last scene (by the playbook a head-to-toe shot with room above) in its last camera framing, kept
 * inside the set, and the plan title. Pass --camera for a close-up, for example 600,650,1.7 on a standing character.
 * The title card sits at y 270-530: frame the face below it (a larger camera y moves the picture up less).
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { exportEpisode, projectRoot, workspace } from "./workspace.mjs";
import { storyFormat } from "./session.mjs";

process.chdir(projectRoot());
const EPISODE_WORD = { de: "Folge", en: "Episode", tr: "Bölüm", es: "Episodio", fr: "Épisode", it: "Episodio", pt: "Episódio", nl: "Aflevering", pl: "Odcinek" };

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const sceneId = option("scene");
const cameraArg = option("camera");
const titleArg = option("title");
const latest = () => Math.max(0, ...(fs.existsSync("sessions") ? fs.readdirSync("sessions") : []).map((f) => /^episode-(\d+)$/.exec(f)?.[1]).filter(Boolean).map(Number));
const number = Number(args[0] ?? latest());
const dir = `sessions/episode-${number}`;
if (!number || !fs.existsSync(`${dir}/episode.json`)) {
  console.error(`[cover] ERROR: ${dir}/episode.json not found. Run npm run produce first.`);
  process.exit(1);
}
const episode = JSON.parse(fs.readFileSync(`${dir}/episode.json`, "utf8"));
const plan = fs.existsSync(`${dir}/plan.json`) ? JSON.parse(fs.readFileSync(`${dir}/plan.json`, "utf8")) : {};
const source = sceneId ? episode.scenes.find((s) => s.id === sceneId) : episode.scenes.at(-1);
if (!source) {
  console.error(`[cover] ERROR: no scene "${sceneId}" in episode ${number}.`);
  process.exit(1);
}

if (episode.renderer === "code-to-video-cpp") {
  if (titleArg || cameraArg) throw new Error("C++ covers use the printed framing and text. Choose a shot with --scene.");
  const file = `out/episode-${number}`;
  const frame = source.startFrame + Math.floor(source.durationInFrames / 2);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(frame / episode.fps), "-i", `${file}/episode_${number}.mp4`,
    "-frames:v", "1", "-update", "1", `${file}/cover.png`], { stdio: "inherit" });
  exportEpisode(workspace(), number);
  console.log(`[cover] ${file}/cover.png: printed frame ${frame} from ${source.id}.`);
  process.exit(0);
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const cameras = source.events.filter((e) => e.type === "camera");
const last = cameras.at(-1)?.value ?? { x: 540, y: 960, zoom: 1 };
let [x, y, zoom] = cameraArg ? cameraArg.split(",").map(Number) : [last.x, last.y, last.zoom ?? 1];
zoom = Math.max(1, zoom);
x = clamp(x, 540 / zoom, 1080 - 540 / zoom);
y = clamp(y, 960 / zoom, 1920 - 960 / zoom);

const FRAMES = 30;
const keep = new Set(["mood", "eyeLook", "eyes", "prop", "doorState", "lightFlicker", "phoneVibrate"]);
// Later values of the same kind win, so the cover shows the scene's final state (a mood, a prop that changed).
const held = source.events.filter((e) => keep.has(e.type)).map((e) => ({ ...e, frame: 0, durationInFrames: FRAMES }));
const word = EPISODE_WORD[(episode.languageCode ?? "en").slice(0, 2)] ?? EPISODE_WORD.en;
const title = titleArg ?? plan.title ?? "";
const heading = storyFormat() === "serial" ? `${word} ${number}|*${title}*` : `*${title}*`;
const scene = {
  ...source, startFrame: 0, durationInFrames: FRAMES, transition: "cut", exit: undefined, segments: [], sfx: [], ambienceFile: undefined,
  events: [
    { type: "camera", frame: 0, durationInFrames: 1, value: { x, y, zoom } },
    ...held,
    // The title fades out over its last frames, so it runs past the still frame.
    { type: "title", frame: 0, durationInFrames: FRAMES * 2, value: heading },
  ],
};
const props = { ...episode, music: undefined, hud: undefined, totalDurationInFrames: FRAMES, scenes: [scene] };
fs.mkdirSync("src/data", { recursive: true });
fs.writeFileSync("src/data/cover.json", JSON.stringify(props));
const output = `out/episode-${number}/cover.png`;
fs.mkdirSync(path.dirname(output), { recursive: true });
execFileSync("npx", ["remotion", "still", "src/index.ts", "Episode", output, "--props=src/data/cover.json", `--frame=${FRAMES - 1}`, "--log=error"],
  { stdio: "inherit", shell: process.platform === "win32" });
exportEpisode(workspace(), number);
console.log(`[cover] ${output}: scene ${source.id}, camera ${Math.round(x)},${Math.round(y)} x${zoom.toFixed(2)}. Check that the title card leaves the face and the outfit clear.`);
