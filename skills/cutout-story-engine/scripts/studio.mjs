#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sections } from "../assets/engine/scripts/workspace.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const save = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, { flag: "wx" });
const mkdir = (dir) => fs.mkdirSync(dir, { recursive: true });
const cwd = fs.realpathSync(process.cwd());
const root = path.resolve(path.basename(cwd) === "Studio" ? "." : "Studio");
const engine = path.join(root, ".engine");
const marker = path.join(root, ".studio.json");
const sync = (dir) => execFileSync(process.execPath, [path.join(here, "init.mjs"), "--target", dir, "--sync"], { stdio: "inherit" });

function link(real, alias) {
  mkdir(real);
  mkdir(path.dirname(alias));
  if (!fs.existsSync(alias)) fs.symlinkSync(path.resolve(real), alias, process.platform === "win32" ? "junction" : "dir");
  if (fs.realpathSync(alias) !== fs.realpathSync(real)) throw new Error(`Unexpected directory at ${alias}; nothing was replaced.`);
}

function setup() {
  if (!fs.existsSync(marker)) {
    if (fs.existsSync(root) && fs.readdirSync(root).length) throw new Error(`Not an empty Studio: ${root}`);
    mkdir(root);
    save(marker, { version: 1, library: "Bilgehano/cutout-story-library", syncLibrary: false });
  }
  if (read(marker).version !== 1) throw new Error("Unknown Studio version.");
  for (const dir of [...Object.keys(sections), "Library"]) mkdir(path.join(root, dir));
  const catalog = path.join(root, "Library", "catalog.json");
  if (!fs.existsSync(catalog)) save(catalog, []);
  if (!fs.existsSync(path.join(root, ".gitignore"))) fs.writeFileSync(path.join(root, ".gitignore"), "*\n");
  sync(engine);
  if (read(marker).syncLibrary === true) {
    try {
      execFileSync(process.execPath, ["scripts/library.mjs", "connect"], { cwd: engine, stdio: "inherit" });
    } catch (error) {
      console.warn(`[studio] Library sync unavailable (${error.message}). Local assets are still available.`);
    }
  }
  console.log(`[studio] Shared setup: ${engine}`);
}

function list() {
  const projects = [];
  for (const section of Object.keys(sections)) {
    for (const entry of fs.readdirSync(path.join(root, section), { withFileTypes: true })) {
      if (entry.isDirectory() && fs.existsSync(path.join(root, section, entry.name, ".work", ".studio-project.json"))) {
        projects.push(`${section}/${entry.name}`);
      }
    }
  }
  console.log(JSON.stringify(projects.sort()));
}

function project(command, section, name) {
  if (!Object.hasOwn(sections, section) || !name || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(name) ||
      /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)) throw new Error("Choose a Studio section and a short English folder name (letters, numbers, hyphens or underscores).");
  const dir = path.join(root, section, name);
  const work = path.join(dir, ".work");
  const config = path.join(work, ".studio-project.json");
  const [look, format] = sections[section];
  if (!["node_modules", ".setup-complete", "story-bible.json"].every((file) => fs.existsSync(path.join(engine, file)))) {
    throw new Error("Complete /setup in Studio first.");
  }
  if (command === "new") {
    if (fs.existsSync(dir)) throw new Error(`${name} already exists. Use open or choose a different name.`);
    const defaults = read(path.join(engine, "story-bible.json"));
    const bible = read(path.join(engine, "story-bible.template.json"));
    for (const key of ["planTier", "defaultLanguage", "narratorVoiceId", "narratorVoiceSettings"]) {
      if (defaults[key] !== undefined) bible[key] = defaults[key];
    }
    const series = read(path.join(engine, "series.template.json"));
    Object.assign(series, { format, look, title: name, language: bible.defaultLanguage });
    if (format === "serial") series.rules = series.rules.filter((rule) => !rule.startsWith("Every video stands alone:"));
    mkdir(work);
    save(config, { section });
    save(path.join(work, "series.json"), series);
    save(path.join(work, "story-bible.json"), bible);
  } else if (!fs.existsSync(config) || read(config).section !== section) {
    throw new Error(`Unknown Studio project: ${dir}`);
  }
  for (const [folder, local] of [["Episodes", "sessions"], ["Renders", "out"], ["References", "refs"]]) {
    link(path.join(dir, folder), path.join(work, local));
  }
  for (const folder of ["node_modules", "bin", "scripts"]) link(path.join(engine, folder), path.join(work, folder));
  sync(work);
  for (const [folder, local] of [["Characters", "characters"], ["Environments", "backgrounds"]]) {
    // Webpack resolves relative rig imports from the real src tree, not the friendly alias.
    if (look === "cel") link(path.join(work, "src", "components", local), path.join(dir, folder));
    else link(path.join(dir, folder), path.join(work, "cpp3d", local));
  }
  console.log(`[studio] Project commands: ${work}`);
}

try {
  const [command, section, name, ...extra] = process.argv.slice(2);
  const skill = path.dirname(here);
  const checkout = path.resolve(skill, "..", "..");
  const blocked = fs.existsSync(path.join(checkout, "skills", "cutout-story-engine", "SKILL.md")) &&
    fs.existsSync(path.join(checkout, ".claude-plugin", "plugin.json")) ? checkout : skill;
  if (cwd === blocked || cwd.startsWith(`${blocked}${path.sep}`) || fs.existsSync("skills/cutout-story-engine/SKILL.md") ||
      fs.existsSync(".cutout-engine.json") || fs.existsSync(".work/.studio-project.json")) {
    throw new Error("Run from the Studio parent or Studio itself, outside the installed skill and legacy projects.");
  }
  if (command === "setup") setup();
  else if (!fs.existsSync(marker) || read(marker).version !== 1) throw new Error("Run /setup to create Studio first.");
  else if (command === "list") list();
  else if (["open", "new"].includes(command) && !extra.length) project(command, section, name);
  else throw new Error("Usage: studio.mjs setup | list | new|open <2D-Series|2D-Standalone|3D/Series|3D/Standalone> <name>");
} catch (error) {
  console.error(`[studio] ${error.message}`);
  process.exitCode = 1;
}
