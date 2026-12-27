import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileHash, isMain, workspace } from "./workspace.mjs";

const json = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const categories = ["Characters", "Environments", "Animations", "Effects", "Transitions", "SoundEffects", "Styles"];
const animations = new Set(["characterEnter", "eyeLook", "mood", "jump", "eyes", "standUp", "fall", "walk", "mouthAlong", "doorState", "phoneVibrate"]);
const fileFor = (entry) => `${entry.category}/${entry.id}.${entry.extension}`;
const library = (studio) => path.join(studio.engine, "Library");
const remote = (studio) => path.join(library(studio), ".remote");
const modelFolders = { Characters: "characters", Environments: "backgrounds" };
const modelId = /^[A-Z][A-Za-z0-9]*$/;
const checksum = /^[a-f0-9]{64}$/;

// Only direct includes named for a cue in the shot list are reusable, never the film itself.
export function nativeActions(dir, scenes) {
  const cues = new Map();
  for (const scene of scenes) {
    for (const name of [scene.transition, scene.exit]) if (name) cues.set(name, "Transitions");
    if (scene.effect) cues.set(scene.effect, "Effects");
    for (const { type } of scene.events) cues.set(type, animations.has(type) ? "Animations" : "Effects");
  }
  const source = fs.readFileSync(`${dir}/film.hpp`, "utf8");
  const includes = new Set([...source.matchAll(/^\s*#include\s+"actions\/([a-zA-Z0-9]+)\.hpp"/gm)].map((m) => m[1]));
  return [...cues].filter(([name]) => includes.has(name)).map(([name, category]) =>
    ({ name, category, file: `cpp3d/actions/${name}.hpp` }));
}

function soundKey(cue) {
  const key = /^sfx\/([a-f0-9]{64})(?:\.lv\d+)?\.mp3$/.exec(cue.file)?.[1];
  if (!key) throw new Error(`Unexpected sound effect: ${cue.file}`);
  return key;
}

export function renderReceipt(dir, output, plan) {
  const native = workspace()?.look === "cpp3d";
  const episode = json(`${dir}/episode.json`);
  const sounds = new Set(episode.scenes.flatMap((scene) => scene.sfx.map(soundKey)));
  const artwork = [];
  for (const [kind, folder] of [["characters", "characters"], ["environments", "backgrounds"]]) {
    for (const asset of plan[kind]) {
      const file = native ? `cpp3d/${folder}/${asset.id}.hpp` : `src/components/${folder}/${asset.id}.tsx`;
      artwork.push(fileHash(file));
    }
  }
  return { plan: hash(JSON.stringify(plan)), timeline: fileHash(`${dir}/episode.json`), video: fileHash(output),
    artwork, sounds: [...sounds].map((key) => fileHash(`public/sfx/${key}.mp3`)),
    ...(native ? { film: fileHash(`${dir}/film.hpp`),
      actions: nativeActions(dir, episode.scenes).map(({ file }) => fileHash(file)) } : {}) };
}

const styleText = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const styleTags = (tags) => Array.isArray(tags) && tags.length > 0 && tags.length <= 12 && tags.every((tag) => styleText(tag, 48));

function validEntry(e) {
  if (!e || !categories.includes(e.category) || typeof e.name !== "string" ||
      !checksum.test(e.id) || !checksum.test(e.sha256)) return false;
  if (e.category === "SoundEffects") return e.look === "shared" && e.extension === "mp3" && checksum.test(e.cacheKey);
  if (!["cel", "cpp3d"].includes(e.look)) return false;
  if (e.category === "Styles") return e.extension === "json" && styleText(e.name, 80) && styleTags(e.tags);
  if (modelFolders[e.category]) return modelId.test(e.name) && e.extension === (e.look === "cel" ? "tsx" : "hpp");
  return e.extension === "json" || (e.look === "cpp3d" && e.extension === "hpp" && /^[a-zA-Z0-9]+$/.test(e.name));
}

function catalog(file) {
  if (!fs.existsSync(file)) return [];
  const entries = json(file);
  if (!Array.isArray(entries) || !entries.every(validEntry)) throw new Error(`Invalid library catalogue: ${file}`);
  return entries;
}

function writeCatalog(file, entries) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(entries, null, 2)}\n`, { flag: "wx" });
  fs.renameSync(tmp, file);
}

// Full stories stay local, separate from the reusable (potentially shared) asset catalogue.
export function archiveScript(studio, plan, episode, receipt) {
  const project = path.join(studio.section, studio.name);
  const revision = hash(`${receipt.plan}:${receipt.timeline}`).slice(0, 12);
  const file = path.join("Library", "Scripts", project, `episode-${plan.episodeNumber}-${revision}.md`).split(path.sep).join("/");
  const dest = path.join(studio.engine, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!/^en(?:-|$)/i.test(plan.languageCode)) {
    return { file, needsTranslation: !fs.existsSync(dest) || !fs.statSync(dest).size };
  }

  const seconds = (frame) => (frame / episode.fps).toFixed(2);
  const lines = [`# ${plan.title}`, "", `${plan.languageCode} | ${seconds(episode.totalDurationInFrames)} seconds | ${episode.scenes.length} scenes`,
    "", plan.summary, "", `**Opening:** ${plan.openingHook}`, ""];
  if (episode.scenes.length !== plan.scenes.length) throw new Error("Script and timeline have different scene counts.");
  for (const [i, scene] of episode.scenes.entries()) {
    const shot = plan.scenes[i];
    if (scene.id !== shot.id) throw new Error(`Script and timeline differ at scene ${i + 1}.`);
    lines.push(`## ${i + 1}. ${scene.id} | ${seconds(scene.startFrame)}-${seconds(scene.startFrame + scene.durationInFrames)} s | ${scene.environmentId}`,
      "", shot.beats.join(" "), "");
    for (const line of scene.segments) lines.push(`**${line.speakerId} (${line.lineType}):** ${line.text}`, "");
    for (const cue of scene.sfx) if (cue.prompt) lines.push(`**Sound:** ${cue.prompt}`, "");
  }
  lines.push(`**Ending:** ${plan.ending}`, "", `**Closing:** ${plan.closingHook}`, "");
  const text = lines.join("\n");
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, text, { flag: "wx" });
  else if (fs.readFileSync(dest, "utf8") !== text) throw new Error(`Archived script changed: ${file}`);
  return { file, needsTranslation: false };
}

function storeAsset(root, known, look, category, name, extension, data, extra = {}) {
  const sha256 = hash(data);
  const id = hash(JSON.stringify([category, look, name, sha256, extra.cacheKey]));
  const entry = { id, category, name, look, extension, sha256, ...extra };
  if (!validEntry(entry)) throw new Error(`Invalid library asset: ${name}`);
  const dest = path.join(root, fileFor(entry));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, data, { flag: "wx" });
  else if (fileHash(dest) !== sha256) throw new Error(`Library file changed: ${dest}`);
  known.set(id, entry);
  return id;
}

function addStyle(studio, local, input) {
  const { look = "cel", cppStyle, ...recipe } = input ?? {};
  if (!["cel", "cpp3d"].includes(look)) throw new Error("Expected style look cel or cpp3d.");
  if (studio.look && studio.look !== look) throw new Error("Save styles from Studio or a project with the same renderer.");
  const native = look === "cpp3d";
  if (native ? !Number.isInteger(cppStyle) || cppStyle < 1 || cppStyle > 630 : cppStyle !== undefined) {
    throw new Error("Only cpp3d styles require a cppStyle number from 1 to 630.");
  }
  const fields = ["name", "tags", "drawing", "palette", "motion", "editing", "captions", "sound"];
  if (!styleTags(recipe.tags) || Object.keys(recipe).some((key) => !fields.includes(key)) ||
      !fields.every((key) => key === "tags" || styleText(recipe[key], key === "name" ? 80 : 500))) {
    throw new Error(`Expected style fields: ${fields.join(", ")}. Supply tags as a non-empty array.`);
  }
  const tags = [...new Set(recipe.tags.map((tag) => tag.trim().toLowerCase()))].sort();
  const style = Object.fromEntries(fields.map((key) => [key, key === "tags" ? tags : recipe[key].trim()]));
  // Keep the original cel serialization so existing content-addressed IDs stay stable.
  if (native) Object.assign(style, { look, cppStyle });
  const root = library(studio);
  const known = new Map(local.map((e) => [e.id, e]));
  const id = storeAsset(root, known, look, "Styles", style.name, "json", `${JSON.stringify(style, null, 2)}\n`, { tags });
  const added = known.size > local.length;
  if (added) writeCatalog(path.join(root, "catalog.json"), [...known.values()]);
  return { id, added, file: path.join(root, fileFor(known.get(id))) };
}

export function collectAssets(studio, episode, dir) {
  const root = library(studio);
  const index = path.join(root, "catalog.json");
  const known = new Map(catalog(index).map((e) => [e.id, e]));
  const oldCount = known.size;
  const used = new Set();
  const add = (category, name, extension, data, cacheKey, durationSec) => {
    const look = category === "SoundEffects" ? "shared" : studio.look;
    used.add(storeAsset(root, known, look, category, name, extension, data, cacheKey ? { cacheKey, durationSec } : {}));
  };
  const native = studio.look === "cpp3d";
  const ext = native ? "hpp" : "tsx";
  const model = (folder, id) => {
    if (!modelId.test(id)) throw new Error(`Invalid model ID: ${id}`);
    const file = `${native ? "cpp3d" : "src/components"}/${folder}/${id}.${ext}`;
    add(folder === "characters" ? "Characters" : "Environments", id, ext, fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
  };
  for (const id of new Set(episode.scenes.flatMap((s) => s.characters.map((c) => c.characterId)))) model("characters", id);
  for (const id of new Set(episode.scenes.map((s) => s.environmentId))) model("backgrounds", id);
  if (native) {
    for (const { name, category, file } of nativeActions(dir, episode.scenes)) {
      add(category, name, "hpp", fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
    }
  }
  for (const scene of episode.scenes) {
    for (const key of ["transition", "exit", "effect"]) {
      if (scene[key]) add(key === "effect" ? "Effects" : "Transitions", scene[key], "json", JSON.stringify({ [key]: scene[key] }));
    }
    for (const e of scene.events) {
      const preset = { type: e.type, durationSec: e.durationInFrames / episode.fps };
      if (e.characterId) preset.characterId = "<character>";
      // Save reusable movement, not titles, votes, dialogue or messages from the story.
      if (typeof e.value === "number" || typeof e.value === "boolean" ||
          ["mood", "eyes", "eyeLook", "particles", "doorState", "characterEnter"].includes(e.type) && typeof e.value === "string") preset.value = e.value;
      else if (e.type === "camera") preset.value = { x: e.value.x, y: e.value.y, zoom: e.value.zoom };
      else if (e.type === "eyeLook") preset.value = { x: e.value.x, y: e.value.y };
      else if (e.value !== undefined) preset.value = "<replace>";
      add(animations.has(e.type) ? "Animations" : "Effects", e.type, "json", JSON.stringify(preset));
    }
    for (const cue of scene.sfx) {
      const key = soundKey(cue);
      add("SoundEffects", cue.prompt || key, "mp3", fs.readFileSync(`public/sfx/${key}.mp3`), key, cue.durationSec);
    }
  }
  writeCatalog(index, [...known.values()]);
  return { used: used.size, added: known.size - oldCount };
}

export function reuseSound(studio, key, dest) {
  const root = library(studio);
  const entry = catalog(path.join(root, "catalog.json")).find((e) => e.category === "SoundEffects" && e.cacheKey === key);
  if (!entry) return;
  const file = path.join(root, fileFor(entry));
  if (fileHash(file) !== entry.sha256) throw new Error(`Library sound changed: ${file}`);
  fs.copyFileSync(file, dest, fs.constants.COPYFILE_EXCL);
}

function git(dir, ...args) {
  return execFileSync("git", ["-C", dir, "-c", "credential.interactive=false", ...args],
    { env: { ...process.env, GIT_TERMINAL_PROMPT: "0" }, timeout: 90000, maxBuffer: 64 * 1024 * 1024 });
}

function connect(studio) {
  const root = library(studio);
  const repo = json(path.join(studio.root, ".studio.json")).library;
  if (!/^[\w-]+\/[\w.-]+$/.test(repo)) throw new Error("Expected a GitHub owner/repository in .studio.json.");
  const url = `https://github.com/${repo}.git`;
  const dir = remote(studio);
  if (!fs.existsSync(dir)) git(root, "clone", "--quiet", "--filter=blob:none", "--no-checkout", "--depth=1", url, ".remote");
  if (git(dir, "remote", "get-url", "origin").toString().trim() !== url) throw new Error("Library remote does not match Studio.");
  git(dir, "fetch", "--quiet", "--depth=1", "--filter=blob:none", "origin", "HEAD");
  const ref = git(dir, "rev-parse", "FETCH_HEAD").toString().trim();
  const tmp = path.join(root, `.incoming-${process.pid}.json`);
  try {
    fs.writeFileSync(tmp, git(dir, "show", `${ref}:catalog.json`), { flag: "wx" });
    const entries = catalog(tmp);
    writeCatalog(path.join(root, ".shared.json"), entries.map((e) => ({ ...e, ref })));
    return { repo, available: entries.length };
  } finally { fs.rmSync(tmp, { force: true }); }
}

function run(command, value) {
  const studio = workspace() ?? (path.basename(process.cwd()) === ".engine" && fs.existsSync("../.studio.json")
    ? { root: path.resolve(".."), engine: process.cwd() } : null);
  if (!studio) throw new Error("Run from Studio's .engine or a project's .work folder.");
  if (command === "connect") return connect(studio);
  const root = library(studio);
  const index = path.join(root, "catalog.json");
  const local = catalog(index);
  if (command === "add-style") return addStyle(studio, local, json(value ?? 0));
  const all = new Map([...catalog(path.join(root, ".shared.json")), ...local].map((e) => [e.id, e]));
  if (command === "list") return [...all.values()].filter((e) =>
    (!studio.look || e.look === "shared" || e.look === studio.look) &&
    [e.category, e.name, e.look, ...(e.category === "Styles" ? e.tags : [])].join(" ").toLowerCase().includes((value ?? "").toLowerCase()));
  const entry = all.get(value);
  if (!["get", "use"].includes(command) || !entry) throw new Error("Usage: library list [term] | get <id> | use <id> | add-style [file] | connect");
  const dest = path.join(root, fileFor(entry));
  if (command === "use") {
    if (!studio.look || entry.look !== studio.look || !["tsx", "hpp"].includes(entry.extension)) {
      throw new Error("Choose a source asset for this project's renderer.");
    }
    if (!local.some((e) => e.id === value)) throw new Error("Run library get and inspect the source first.");
    const source = fs.readFileSync(dest);
    if (hash(source) !== entry.sha256) throw new Error("Local asset checksum mismatch.");
    const file = path.join(studio.look === "cel" ? "src/components" : "cpp3d",
      modelFolders[entry.category] ?? "actions", `${entry.name}.${entry.extension}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, source, { flag: "wx" });
    return { file, next: modelFolders[entry.category] ? "Confirm the build declaration and run normal asset QA." :
      "Include this action in film.hpp, call it for the matching cue and rehearse." };
  }
  if (!local.some((e) => e.id === entry.id)) {
    if (!/^[a-f0-9]{40}$/.test(entry.ref)) throw new Error("Refresh the library catalogue first.");
    const data = git(remote(studio), "show", `${entry.ref}:${fileFor(entry)}`);
    if (hash(data) !== entry.sha256) throw new Error("Shared asset checksum mismatch.");
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest)) fs.writeFileSync(dest, data, { flag: "wx" });
    if (fileHash(dest) !== entry.sha256) throw new Error("A different local file exists.");
    const { ref, ...asset } = entry;
    writeCatalog(index, [...local, asset]);
  }
  if (fileHash(dest) !== entry.sha256) throw new Error("Local asset checksum mismatch.");
  return { file: dest };
}

if (isMain(import.meta.url)) {
  try { console.log(JSON.stringify(run(...process.argv.slice(2)))); }
  catch (error) { console.error(`[library] ${error.message}`); process.exitCode = 1; }
}
