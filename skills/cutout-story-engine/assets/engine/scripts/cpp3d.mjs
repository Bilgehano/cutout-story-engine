import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { python, skillRoot } from "./styles.mjs";
import { mixFilm } from "./film-audio.mjs";
import { nativeActions } from "./library.mjs";
import { isMain } from "./workspace.mjs";

const windows = process.platform === "win32";
const printer = path.join(skillRoot, "scripts", "print_film.py");
const driver = fileURLToPath(new URL("./film.cpp", import.meta.url));
const exe = windows ? "render.exe" : "render";
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const digest = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

export function styleNumber(series) {
  if (series?.look !== "cpp3d") return null;
  const id = series.cppStyle;
  if (!Number.isInteger(id) || id < 1 || id > 630) throw new Error("Set series.json cppStyle to a style number from 1 to 630.");
  return id;
}

export function checkTools() {
  python();
  if (!fs.existsSync(printer)) throw new Error("Run node scripts/styles.mjs skill to install Code to Video.");
  execFileSync("ffprobe", ["-version"]);
  const list = (flag) => execFileSync("ffmpeg", ["-hide_banner", flag], { encoding: "utf8" });
  const tools = `${list("-encoders")}\n${list("-filters")}`;
  for (const name of ["libx264", "aac", "loudnorm", "ebur128", "astats", "blackdetect", "freezedetect"]) {
    if (!new RegExp(`\\s${name}\\s`).test(tools)) throw new Error(`Install full FFmpeg with ${name} for Code to Video.`);
  }
}

function compiler(install = false) {
  const home = path.join(os.homedir(), ".cutout-story-engine", "zig-0.14.1");
  const zig = path.join(home, "ziglang", windows ? "zig.exe" : "zig");
  for (const [cmd, ...args] of [["clang++"], ["g++"], ["zig", "c++"], [zig, "c++"]]) {
    if (spawnSync(cmd, [args.length ? "version" : "--version"], { timeout: 5000 }).status === 0) return [cmd, ...args];
  }
  if (!install) throw new Error("Run node scripts/cpp3d.mjs setup to install a C++20 compiler.");
  execFileSync(python(), ["-I", "-m", "pip", "install", "--no-input", "--only-binary=:all:", "--no-deps",
    "--target", home, "ziglang==0.14.1"], { stdio: "inherit", timeout: 180000 });
  return compiler();
}

function sourceKey(dir, plan, style) {
  const recipe = `cpp3d/${style}.json`;
  if (!fs.existsSync(recipe) || read(recipe).number !== style) throw new Error(`Run node scripts/styles.mjs select ${style}`);
  const files = [driver, recipe, `${dir}/film.hpp`,
    ...nativeActions(dir, plan.scenes).map(({ file }) => file),
    ...plan.characters.map(({ id }) => `cpp3d/characters/${id}.hpp`),
    ...plan.environments.map(({ id }) => `cpp3d/backgrounds/${id}.hpp`)];
  return createHash("sha256").update(JSON.stringify([plan, files.map(digest)])).digest("hex");
}

export function requireRehearsal(dir, plan, style) {
  const root = `${dir}/cpp3d`;
  const proof = `${root}/proof.json`;
  const binary = `${root}/${exe}`;
  const saved = fs.existsSync(proof) && read(proof);
  if (!saved || saved.source !== sourceKey(dir, plan, style) || !fs.existsSync(binary) || saved.binary !== digest(binary)) {
    throw new Error("Missing or stale C++ rehearsal. Inspect the source and run npm run session -- preview-3d <scene> before recording.");
  }
}

// The upstream printer runs each shot in its unit directory. Only that shot's fitted cues affect its cache key.
export function writeShot(root, scene, preview = false) {
  const file = `${preview ? "preview" : "shot"}-${scene.id}.txt`;
  const cues = [];
  const add = (frame, length, type, actor, value) => {
    const text = typeof value === "string" ? value : JSON.stringify(value ?? null);
    cues.push([frame, length, type, actor ?? "-", text.replace(/[\r\n\t]/g, " ")].join("\t"));
  };
  for (const e of scene.events) add(e.frame, e.durationInFrames, e.type, e.characterId, e.value);
  for (const line of scene.segments) {
    const cue = (type, { start, end, value, text }) => {
      const from = Math.round(start * 30);
      const to = Math.min(line.durationInFrames, Math.round(end * 30));
      if (to > from) add(line.startFrame + from, to - from, type, line.speakerId, value ?? text);
    };
    if (line.lineType === "dialogue") for (const c of line.mouthCues) cue("mouth", c);
    for (const c of line.captions) cue(line.highlight ? "highlight" : "caption", c);
  }
  fs.writeFileSync(`${root}/${file}`, cues.join("\n"));
  return { unit: ".", shot: scene.id, frames: scene.durationInFrames, inputs: [file] };
}

function print(root, cut, output, preview = false) {
  const file = `${root}/${preview ? "preview" : "cut"}.json`;
  fs.writeFileSync(file, JSON.stringify(cut, null, 2));
  let script = printer;
  if (windows) {
    // The pinned POSIX printer checks for a literal file named "render", before launching it.
    script = `${root}/print_film.py`;
    const code = fs.readFileSync(printer, "utf8");
    if (!code.includes('Path(unit)/"render"')) throw new Error("Unexpected upstream printer executable contract.");
    fs.writeFileSync(script, code.replace('Path(unit)/"render"', 'Path(unit)/"render.exe"'));
    fs.copyFileSync("cpp3d/LICENSE", `${root}/LICENSE`);
  }
  execFileSync(python(), ["-I", "-X", "utf8", script, file, output, ...(preview ? ["--width", "360"] : [])],
    { stdio: "inherit", env: { ...process.env, CUTOUT_PREVIEW: preview ? "1" : "0" } });
}

export function rehearse(dir, plan, style, id, start) {
  const scene = plan.scenes.find((s) => s.id === id);
  if (!style || !scene) throw new Error("Select a scene ID in the locked cpp3d plan.");
  const frames = (s) => Math.round(s * 30);
  const total = frames(scene.durationSec);
  if (!Number.isInteger(start) || start < 0 || start >= total) throw new Error(`Choose a start frame from 0 to ${total - 1}.`);
  checkTools();
  const root = `${dir}/cpp3d`;
  fs.mkdirSync(root, { recursive: true });
  const source = sourceKey(dir, plan, style);
  const binary = `${root}/${exe}`;
  const proof = `${root}/proof.json`;
  const previous = fs.existsSync(proof) && read(proof);
  if (previous?.source !== source || !fs.existsSync(binary) || previous.binary !== digest(binary)) {
    const [cmd, ...args] = compiler();
    execFileSync(cmd, [...args, "-std=c++20", "-O2", "-I", dir, "-I", "cpp3d", driver, "-o", binary],
      { stdio: "inherit", timeout: 180000 });
  }
  const take = writeShot(root, { ...scene, durationInFrames: total, segments: [],
    events: scene.events.map((e) => ({ ...e, frame: frames(e.atSec), durationInFrames: frames(e.durationSec) })) }, true);
  const output = `${root}/preview-${id}.mp4`;
  fs.rmSync(output, { force: true });
  print(root, { size: [1080, 1920], fps: 30, shots: [{ ...take, start, frames: Math.min(90, total - start), total }] }, output, true);
  fs.writeFileSync(proof, JSON.stringify({ source, binary: digest(binary), scene: id }));
}

export function printFilm(dir, episode, plan, style, output, loudness) {
  requireRehearsal(dir, plan, style);
  const root = `${dir}/cpp3d`;
  const cut = { size: [episode.width, episode.height], fps: episode.fps, shots: episode.scenes.map((s) => writeShot(root, s)) };
  mixFilm(episode, `${root}/mix.f32`, loudness);
  cut.audio_unit = ".";
  print(root, cut, output);
}

if (isMain(import.meta.url)) {
  try {
    if (process.argv[2] !== "setup") throw new Error("Usage: node scripts/cpp3d.mjs setup");
    checkTools();
    console.log(`[cpp3d] Compiler: ${compiler(true).join(" ")}`);
  } catch (error) {
    console.error(`[cpp3d] ${error.message}`);
    process.exitCode = 1;
  }
}
