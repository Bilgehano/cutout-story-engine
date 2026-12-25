#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { exportEpisode, sections, workspace } from "../assets/engine/scripts/workspace.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const save = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, { flag: "wx" });
const mkdir = (dir) => fs.mkdirSync(dir, { recursive: true });
const cwd = fs.realpathSync(process.cwd());
const root = path.basename(cwd) === "Studio" ? cwd : path.join(cwd, "Studio");
const engine = path.join(root, ".engine");
const projects = path.join(engine, "projects");
const library = path.join(engine, "Library");
const marker = path.join(root, ".studio.json");
const sync = (dir) => execFileSync(process.execPath, [path.join(here, "init.mjs"), "--target", dir, "--sync"], { stdio: "inherit" });

function link(real, alias) {
  mkdir(real);
  mkdir(path.dirname(alias));
  if (!fs.existsSync(alias)) fs.symlinkSync(path.resolve(real), alias, process.platform === "win32" ? "junction" : "dir");
  if (fs.realpathSync(alias) !== fs.realpathSync(real)) throw new Error(`Unexpected directory at ${alias}; nothing was replaced.`);
}

function layout() {
  for (const section of Object.keys(sections)) {
    mkdir(path.join(root, section));
    mkdir(path.join(projects, section));
  }
  mkdir(library);
  const catalog = path.join(library, "catalog.json");
  if (!fs.existsSync(catalog)) save(catalog, []);
  const ignore = path.join(root, ".gitignore");
  const rules = fs.existsSync(ignore) ? fs.readFileSync(ignore, "utf8") : "*\n";
  const missing = ["/.engine/", "/.studio.json"].filter((rule) => !rules.split(/\r?\n/).includes(rule));
  if (missing.length) fs.writeFileSync(ignore, `${rules}${rules && !rules.endsWith("\n") ? "\n" : ""}${missing.join("\n")}\n`);
}

function hideInternals() {
  if (process.platform === "win32") {
    for (const file of [engine, marker, path.join(root, ".gitignore")]) execFileSync("attrib.exe", ["+H", file]);
  }
}

function setup() {
  if (!fs.existsSync(marker)) {
    if (fs.existsSync(root) && fs.readdirSync(root).length) throw new Error(`Not an empty Studio: ${root}`);
    mkdir(root);
    save(marker, { version: 2, library: "Bilgehano/cutout-story-library", syncLibrary: false });
  }
  requireLayout();
  layout();
  sync(engine);
  hideInternals();
  if (read(marker).syncLibrary === true) {
    try {
      execFileSync(process.execPath, ["scripts/library.mjs", "connect"], { cwd: engine, stdio: "inherit" });
    } catch (error) {
      console.warn(`[studio] Library sync unavailable (${error.message}). Local assets are still available.`);
    }
  }
  console.log(`[studio] Shared setup: ${engine}`);
}

function requireLayout() {
  if (!fs.existsSync(marker)) throw new Error("Run /setup to create Studio first.");
  if (read(marker).version === 1) throw new Error("Studio v1: confirm the layout move, then run studio.mjs migrate.");
  if (read(marker).version !== 2) throw new Error("Unknown Studio version.");
}

function stories(base) {
  const result = [];
  for (const section of Object.keys(sections)) {
    const folder = path.join(base, section);
    if (!fs.existsSync(folder)) continue;
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const config = path.join(folder, entry.name, ".work", ".studio-project.json");
      if (entry.isDirectory() && fs.existsSync(config)) {
        if (read(config).section !== section) throw new Error(`Wrong Studio section: ${config}`);
        result.push({ section, name: entry.name });
      }
    }
  }
  return result;
}

function exportRenders(work) {
  const studio = workspace(work);
  const out = path.join(work, "out");
  for (const entry of fs.readdirSync(out, { withFileTypes: true })) {
    const match = /^episode-([1-9]\d*)$/.exec(entry.name);
    if (!entry.isDirectory() || !match || !fs.existsSync(path.join(out, entry.name, `episode_${match[1]}.mp4`))) continue;
    console.log(`[studio] Export: ${exportEpisode(studio, Number(match[1]))}`);
  }
}

function localLinks(look) {
  const pairs = [["Episodes", ".work/sessions"], ["Renders", ".work/out"], ["References", ".work/refs"]];
  for (const [folder, local] of [["Characters", "characters"], ["Environments", "backgrounds"]]) {
    pairs.push(look === "cel" ? [`.work/src/components/${local}`, folder] : [folder, `.work/cpp3d/${local}`]);
  }
  return pairs;
}

function matchesProjectLink(target, expected) {
  if (target === expected) return true;
  // Only the path to Studio may be aliased. The old project may already have moved.
  const suffix = path.sep + path.relative(root, expected);
  if (!path.isAbsolute(target) || !target.endsWith(suffix)) return false;
  const studio = target.slice(0, -suffix.length);
  return fs.existsSync(studio) && fs.realpathSync(studio) === root;
}

function migrate() {
  const config = read(marker);
  if (config.version === 2) return hideInternals();
  if (config.version !== 1) throw new Error("Unknown Studio version.");
  const oldLibrary = path.join(root, "Library");
  if (fs.existsSync(oldLibrary) && fs.existsSync(library)) throw new Error("Two Library folders found. Nothing moved.");
  const moves = [...stories(root), ...stories(projects)].map(({ section, name }) => {
    const from = path.join(root, section, name);
    const to = path.join(projects, section, name);
    const moving = fs.existsSync(path.join(from, ".work", ".studio-project.json"));
    if (moving && fs.existsSync(to)) throw new Error(`Project already exists: ${to}`);
    if (moving && sections[section][1] === "standalone") {
      for (const target of [`${from}.mp4`, `${from}-cover.png`]) {
        if (fs.lstatSync(target, { throwIfNoEntry: false })) throw new Error(`Output already exists: ${target}. Nothing moved.`);
      }
    }
    const links = localLinks(sections[section][0]);
    for (const [real, alias] of links) {
      const file = path.join(moving ? from : to, alias);
      const stat = fs.lstatSync(file, { throwIfNoEntry: false });
      if (!stat) continue;
      const target = stat.isSymbolicLink() && fs.readlinkSync(file);
      if (!target || ![from, to].some((dir) => matchesProjectLink(target, path.join(dir, real)))) {
        throw new Error(`Unexpected project link: ${file}. Nothing moved.`);
      }
    }
    return { from, to, moving, links };
  });
  // A move can be resumed after interruption. Only retarget known Studio links.
  for (const { from, to, moving, links } of moves) {
    mkdir(path.dirname(to));
    if (moving) fs.renameSync(from, to);
    for (const [real, alias] of links) {
      const file = path.join(to, alias);
      if (fs.lstatSync(file, { throwIfNoEntry: false }) && matchesProjectLink(fs.readlinkSync(file), path.join(from, real))) fs.unlinkSync(file);
      link(path.join(to, real), file);
    }
    exportRenders(path.join(to, ".work"));
  }
  if (fs.existsSync(oldLibrary)) fs.renameSync(oldLibrary, library);
  const cache = path.join(library, ".remote");
  if (fs.lstatSync(path.join(cache, ".git"), { throwIfNoEntry: false })?.isFile()) {
    // A linked worktree also stores its location in the main repository.
    execFileSync("git", ["worktree", "repair", cache], { cwd: cache, stdio: "inherit" });
  }
  const research = path.join(engine, "research");
  if (fs.existsSync(research)) {
    for (const entry of fs.readdirSync(research, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
      const file = path.join(research, entry.name);
      const original = fs.readFileSync(file, "utf8");
      const updated = original.replaceAll("](../../Library/", "](../Library/");
      if (updated !== original) fs.writeFileSync(file, updated);
    }
  }
  layout();
  sync(engine);
  const tmp = `${marker}.${process.pid}.tmp`;
  save(tmp, { ...config, version: 2 });
  fs.renameSync(tmp, marker);
  hideInternals();
  console.log(`[studio] Migrated ${moves.length} project(s). Library: ${library}`);
}

function project(command, section, name) {
  if (!Object.hasOwn(sections, section) || !name || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(name) ||
      /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)) throw new Error("Choose a Studio section and a short English folder name (letters, numbers, hyphens or underscores).");
  const dir = path.join(projects, section, name);
  const work = path.join(dir, ".work");
  const config = path.join(work, ".studio-project.json");
  const [look, format] = sections[section];
  if (command === "export") {
    if (!fs.existsSync(config) || read(config).section !== section) throw new Error(`Unknown Studio project: ${dir}`);
    return exportRenders(work);
  }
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
  for (const [real, alias] of localLinks(look)) link(path.join(dir, real), path.join(dir, alias));
  for (const folder of ["node_modules", "bin", "scripts"]) link(path.join(engine, folder), path.join(work, folder));
  sync(work);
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
  else if (command === "migrate") migrate();
  else {
    requireLayout();
    if (command === "list") console.log(JSON.stringify(stories(projects).map(({ section, name }) => `${section}/${name}`).sort()));
    else if (["open", "new", "export"].includes(command) && !extra.length) project(command, section, name);
    else throw new Error("Usage: studio.mjs setup | migrate | list | new|open|export <2D-Series|2D-Standalone|3D/Series|3D/Standalone> <name>");
  }
} catch (error) {
  console.error(`[studio] ${error.message}`);
  process.exitCode = 1;
}
