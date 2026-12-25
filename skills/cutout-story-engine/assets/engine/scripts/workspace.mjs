import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Node resolves import.meta.url through the shared scripts link; argv retains the story path.
export function isMain(url) {
  return Boolean(process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fileURLToPath(url));
}

export function projectRoot() {
  return path.resolve(path.dirname(process.argv[1]), "..");
}

export const sections = {
  "2D-Series": ["cel", "serial"],
  "2D-Standalone": ["cel", "standalone"],
  "3D/Series": ["cpp3d", "serial"],
  "3D/Standalone": ["cpp3d", "standalone"],
};

export function workspace(cwd = process.cwd()) {
  const file = path.join(cwd, ".studio-project.json");
  if (!fs.existsSync(file)) return null;
  const { section } = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Object.hasOwn(sections, section)) throw new Error("Unknown Studio section.");
  const parent = path.resolve(cwd, "..", "..");
  const root = path.resolve(parent, ...section.split("/").map(() => ".."));
  if (path.join(root, section) !== parent || !fs.existsSync(path.join(root, ".studio.json"))) {
    throw new Error("Project is outside its Studio section. Open it through studio.mjs.");
  }
  const [look, format] = sections[section];
  return { root, look, format };
}

export function shared(file, cwd = process.cwd()) {
  const studio = workspace(cwd);
  return path.join(studio ? path.join(studio.root, ".engine") : cwd, file);
}
