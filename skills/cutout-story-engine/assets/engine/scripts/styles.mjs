import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const revision = "21d98c164488e72c8a36d21b4824247d39ea9118";
const cache = path.join(os.homedir(), ".cutout-story-engine", "cpp-3d-styles", revision);
const skill = "skills/code-to-video-cpp";
const library = `${skill}/library`;
const git = (dir, ...args) => execFileSync("git", ["-C", dir, ...args], { stdio: "inherit", timeout: 120000 });

function catalog() {
  if (fs.existsSync(path.join(cache, library, "index.sqlite"))) return;
  fs.mkdirSync(path.dirname(cache), { recursive: true });
  const tmp = fs.mkdtempSync(`${cache}-`);
  try {
    git(tmp, "init", "--quiet");
    git(tmp, "remote", "add", "origin", "https://github.com/petergpt/cpp-3d-styles.git");
    git(tmp, "fetch", "--quiet", "--depth=1", "--filter=blob:none", "origin", revision);
    git(tmp, "sparse-checkout", "set", "--no-cone", "/LICENSE", `/${skill}/scripts/styles.py`,
      `/${library}/index.sqlite`, `/${library}/recipes/`);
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
  if (!fs.existsSync(path.join(cache, source))) git(cache, "sparse-checkout", "add", `/${source}/`);
  fs.mkdirSync("cpp3d", { recursive: true });
  fs.copyFileSync(path.join(cache, "LICENSE"), "cpp3d/LICENSE");
  fs.copyFileSync(path.join(cache, file), `cpp3d/${number}.json`);
  console.log(JSON.stringify({ number, style: recipe.style, recipe: recipe.recipe, transfer: recipe.transfer,
    palette: recipe.visual?.palette, source: path.join(cache, source), take: recipe.id }));
}

try {
  const [command, value, ...extra] = process.argv.slice(2);
  if (extra.length || !(command === "find" && value?.trim() ||
      command === "select" && /^\d{1,3}$/.test(value) && Number(value) >= 1 && Number(value) <= 630)) {
    throw new Error('Usage: node scripts/styles.mjs find "lighting and material" | select <1-630>');
  }
  catalog();
  if (command === "select") select(Number(value));
  else {
    const python = ["python3", "python"].find((cmd) =>
      spawnSync(cmd, ["-I", "-c", "import sys; sys.exit(sys.version_info < (3, 9))"]).status === 0);
    if (!python) throw new Error("Style search needs Python 3.9+. Selecting by number still works.");
    execFileSync(python, ["-I", "-X", "utf8", path.join(cache, skill, "scripts/styles.py"), "find", "--", value],
      { stdio: "inherit" });
  }
} catch (error) {
  console.error(`[styles] ${error.message}`);
  process.exitCode = 1;
}
