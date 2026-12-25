import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const FRAMES = 90;
const sha = (value) => createHash("sha256").update(value).digest("hex");
const zigHome = path.join(os.homedir(), ".cutout-story-engine", "zig-0.14.1");
const zig = path.join(zigHome, "ziglang", process.platform === "win32" ? "zig.exe" : "zig");

export function styleNumber(series) {
  if (series?.look !== "cpp3d") return null;
  const id = series.cppStyle;
  if (!Number.isInteger(id) || id < 1 || id > 630) throw new Error("Set series.json cppStyle to a style number from 1 to 630.");
  return id;
}

export function setSource(style, id) {
  if (!/^[A-Z][A-Za-z0-9_]*$/.test(id)) throw new Error(`Invalid C++ set name: ${id}`);
  const source = `cpp3d/${id}.cpp`;
  const recipe = `cpp3d/${style}.json`;
  if (!fs.existsSync(recipe)) throw new Error(`Missing recipe. Run node scripts/styles.mjs select ${style}`);
  const { number, visual } = JSON.parse(fs.readFileSync(recipe, "utf8"));
  const palette = visual?.palette;
  if (number !== style || !Array.isArray(palette) || palette.length !== 5 || !palette.every((c) => /^#[\da-f]{6}$/i.test(c))) {
    throw new Error(`Invalid palette or style number in ${recipe}`);
  }
  if (!fs.existsSync(source)) throw new Error(`Missing ${source}. Adapt examples/set3d.cpp for this environment.`);
  const code = fs.readFileSync(source, "utf8").replace(/\r\n/g, "\n");
  return { source, palette, key: sha(JSON.stringify([style, palette, code])) };
}

export function plate(style, id, light, preview = false) {
  if (!["day", "sunset", "night"].includes(light)) throw new Error("Expected day, sunset or night.");
  const set = setSource(style, id);
  const name = `${id}-${light}-${set.key.slice(0, 20)}`;
  const src = `cpp3d/${name}.${preview ? "png" : "mp4"}`;
  return { ...set, src, file: path.join("public", src), frames: preview ? 1 : FRAMES };
}

export function requirePlate(style, id, light) {
  const { src, file, frames } = plate(style, id, light, false);
  if (!fs.existsSync(file) || !fs.statSync(file).size) {
    throw new Error(`Missing 3D background. Run node scripts/cpp3d.mjs build ${id} ${light} before recording.`);
  }
  return { src, frames };
}

function compiler(install = false) {
  for (const [cmd, ...args] of [["clang++"], ["g++"], ["zig", "c++"], [zig, "c++"]]) {
    if (spawnSync(cmd, [args.length ? "version" : "--version"], { timeout: 5000 }).status === 0) return [cmd, ...args];
  }
  if (install) {
    const python = ["python3", "python"].find((cmd) =>
      spawnSync(cmd, ["-I", "-m", "pip", "--version"], { timeout: 10000 }).status === 0);
    if (!python) throw new Error("Installing the local Zig compiler requires Python with pip.");
    execFileSync(python, ["-I", "-m", "pip", "install", "--no-input", "--only-binary=:all:", "--no-deps",
      "--target", zigHome, "ziglang==0.14.1"], { stdio: "inherit", timeout: 180000 });
    return compiler();
  }
  throw new Error("Install a C++20 compiler (clang++, g++ or zig) for hybrid 3D.");
}

function finished(child, label) {
  return new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => code === 0 ? resolve() : reject(new Error(`${label} exited with ${code}`)));
  });
}

async function render(set, light) {
  const preview = set.frames === 1;
  const [width, height] = preview ? [540, 960] : [1080, 1920];
  const [cmd, ...args] = compiler();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cutout-set-"));
  const binary = path.join(tmp, process.platform === "win32" ? "set.exe" : "set");
  const pending = `${set.file}.${process.pid}.tmp${path.extname(set.file)}`;
  try {
    execFileSync(cmd, [...args, "-std=c++20", "-O2", set.source, "-o", binary], { stdio: "inherit", timeout: 180000 });
    const pixels = spawn(binary, [String(width), String(height), String(set.frames), light, ...set.palette],
      { stdio: ["ignore", "pipe", "inherit"], cwd: tmp, timeout: 300000 });
    const encoder = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
      "-s", `${width}x${height}`, "-r", "30", "-i", "pipe:0", "-an",
      ...(preview ? ["-frames:v", "1", "-update", "1"] : ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17"]),
      pending], { stdio: ["pipe", "ignore", "inherit"], timeout: 300000 });
    try {
      await Promise.all([finished(pixels, "C++ set"), finished(encoder, "FFmpeg"), pipeline(pixels.stdout, encoder.stdin)]);
    } catch (error) {
      pixels.kill();
      encoder.kill();
      throw error;
    }
    const info = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-count_frames", "-show_streams", "-of", "json", pending]));
    const [video] = info.streams;
    if (info.streams.length !== 1 || video.width !== width || video.height !== height ||
        Number(video.nb_read_frames) !== set.frames || (!preview && video.avg_frame_rate !== "30/1")) {
      throw new Error(`Expected ${set.frames} silent frames at ${width}x${height}. Check ${set.source}.`);
    }
    fs.renameSync(pending, set.file);
  } finally {
    fs.rmSync(pending, { force: true });
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  try {
    const [mode, id, light] = process.argv.slice(2);
    if (mode === "setup") {
      console.log(`[cpp3d] Compiler: ${compiler(true).join(" ")}`);
    } else {
      if (!["preview", "build"].includes(mode) || !id || !light) {
        throw new Error("Usage: node scripts/cpp3d.mjs setup | preview|build <EnvironmentId> day|sunset|night");
      }
      const style = styleNumber(JSON.parse(fs.readFileSync("series.json", "utf8")));
      if (!style) throw new Error("Only hybrid projects (look: cpp3d) can build C++ backgrounds.");
      const set = plate(style, id, light, mode === "preview");
      fs.mkdirSync("public/cpp3d", { recursive: true });
      const cached = fs.existsSync(set.file) && fs.statSync(set.file).size > 0;
      if (!cached) await render(set, light);
      console.log(JSON.stringify({ cached, environmentId: id, timeOfDay: light, plate: { src: set.src, frames: set.frames } }));
    }
  } catch (error) {
    console.error(`[cpp3d] ${error.message}`);
    process.exitCode = 1;
  }
}
