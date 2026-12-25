import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const revision = "21d98c164488e72c8a36d21b4824247d39ea9118";
const cache = path.join(os.homedir(), ".cutout-story-engine", "cpp-3d-styles", revision);
const skill = "skills/code-to-video-cpp";
const library = `${skill}/library`;
const git = (dir, ...args) => execFileSync("git", ["-C", dir, ...args], { stdio: "inherit", timeout: 120000 });

const files = ["/LICENSE", `/${skill}/SKILL.md`, `/${skill}/agents/`, `/${skill}/references/`,
  `/${skill}/scripts/`, `/${library}/print_study.py`, `/${library}/index.sqlite`, `/${library}/recipes/`];
export const skillRoot = path.join(cache, skill);

export function python() {
  const cmd = ["python3", "python"].find((name) =>
    spawnSync(name, ["-I", "-c", "import sys; sys.exit(sys.version_info < (3, 11))"]).status === 0);
  if (!cmd) throw new Error("Code to Video requires Python 3.11+.");
  return cmd;
}

function catalog() {
  if (fs.existsSync(cache)) {
    const head = execFileSync("git", ["-C", cache, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    if (head !== revision) throw new Error(`Unexpected Code to Video revision in ${cache}`);
    if (!files.every((file) => fs.existsSync(path.join(cache, file)))) git(cache, "sparse-checkout", "add", ...files);
    return;
  }
  fs.mkdirSync(path.dirname(cache), { recursive: true });
  const tmp = fs.mkdtempSync(`${cache}-`);
  try {
    git(tmp, "init", "--quiet");
    git(tmp, "remote", "add", "origin", "https://github.com/petergpt/cpp-3d-styles.git");
    git(tmp, "fetch", "--quiet", "--depth=1", "--filter=blob:none", "origin", revision);
    git(tmp, "sparse-checkout", "set", "--no-cone", ...files);
    git(tmp, "checkout", "--quiet", "--detach", revision);
    fs.renameSync(tmp, cache);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function select(number) {
  const file = `${library}/recipes/${number}.json`;
  const recipe = JSON.parse(fs.readFileSync(path.join(cache, file), "utf8"));
  if (recipe.number !== number || !/^\d{2,3}[a-d]$/.test(recipe.id)) throw new Error("Invalid style metadata.");
  // The first 500 studies share one C++ build per group of four.
  const unit = recipe.extension ? recipe.id : recipe.id.slice(0, -1);
  const source = `${library}/source/${unit}`;
  const still = `${library}/stills/${number}.webp`;
  const preview = `${library}/previews/${number}.mp4`;
  if (!fs.existsSync(path.join(cache, source)) || !fs.existsSync(path.join(cache, still))) {
    git(cache, "sparse-checkout", "add", `/${source}/`, `/${still}`, `/${preview}`);
  }
  fs.mkdirSync("cpp3d", { recursive: true });
  fs.copyFileSync(path.join(cache, "LICENSE"), "cpp3d/LICENSE");
  fs.copyFileSync(path.join(cache, file), `cpp3d/${number}.json`);
  console.log(JSON.stringify({ skillRoot, number, style: recipe.style, recipe: recipe.recipe, transfer: recipe.transfer,
    palette: recipe.visual?.palette, source: path.join(cache, source), take: recipe.id,
    still: path.join(cache, still), preview: fs.existsSync(path.join(cache, preview)) ? path.join(cache, preview) : null }));
}

function main() {
  const [command, value, ...extra] = process.argv.slice(2);
  if (extra.length || !(command === "skill" && value === undefined || command === "find" && value?.trim() ||
      command === "select" && /^\d{1,3}$/.test(value) && Number(value) >= 1 && Number(value) <= 630)) {
    throw new Error('Usage: node scripts/styles.mjs skill | find "lighting and material" | select <1-630>');
  }
  catalog();
  if (command === "skill") console.log(skillRoot);
  else if (command === "select") select(Number(value));
  else {
    execFileSync(python(), ["-I", "-X", "utf8", path.join(skillRoot, "scripts/styles.py"), "find", "--", value],
      { stdio: "inherit" });
  }
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) {
    console.error(`[styles] ${error.message}`);
    process.exitCode = 1;
  }
}
