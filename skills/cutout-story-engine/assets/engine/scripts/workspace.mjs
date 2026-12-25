import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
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
  const name = path.basename(path.dirname(cwd));
  const parent = path.resolve(cwd, "..", "..");
  const projects = path.resolve(parent, ...section.split("/").map(() => ".."));
  const root = path.resolve(projects, "..", "..");
  const engine = path.join(root, ".engine");
  if (path.join(engine, "projects", section, name, ".work") !== path.resolve(cwd) || !fs.existsSync(path.join(root, ".studio.json"))) {
    throw new Error("Project is outside its Studio section. Open it through studio.mjs.");
  }
  const [look, format] = sections[section];
  return { root, engine, section, name, look, format, work: path.resolve(cwd) };
}

export function shared(file, cwd = process.cwd()) {
  const studio = workspace(cwd);
  return path.join(studio ? studio.engine : cwd, file);
}

export function fileHash(file) {
  const fd = fs.openSync(file, "r");
  const digest = createHash("sha256");
  const buf = Buffer.alloc(1024 * 1024);
  try {
    let n;
    while ((n = fs.readSync(fd, buf)) > 0) digest.update(buf.subarray(0, n));
    return digest.digest("hex");
  } finally { fs.closeSync(fd); }
}

// Keep editable exports independent of the private originals and render receipts.
export function exportEpisode(studio, number) {
  if (!studio) return;
  if (!Number.isSafeInteger(number) || number < 1 || (studio.format === "standalone" && number !== 1)) {
    throw new Error(`Invalid episode for ${studio.name}: ${number}`);
  }
  const source = path.join(studio.work, "out", `episode-${number}`);
  const folder = path.join(studio.root, studio.section);
  const base = studio.format === "standalone" ? path.join(folder, studio.name)
    : path.join(folder, studio.name, `episode-${number}`);
  const receipt = path.join(source, "delivery.json");
  const previous = fs.existsSync(receipt) ? JSON.parse(fs.readFileSync(receipt, "utf8")) : {};
  const files = [[`episode_${number}.mp4`, `${base}.mp4`], ["cover.png", `${base}-cover.png`]];
  fs.mkdirSync(path.dirname(base), { recursive: true });
  if (fs.realpathSync(path.dirname(base)) !== path.dirname(base)) throw new Error(`Unexpected output link: ${base}`);
  const copies = [];
  for (const [name, target] of files) {
    const file = path.join(source, name);
    if (name === "cover.png" && !fs.existsSync(file)) continue;
    const digest = fileHash(file);
    const stat = fs.lstatSync(target, { throwIfNoEntry: false });
    if (stat) {
      if (!stat.isFile()) throw new Error(`Expected an output file: ${target}`);
      const current = fileHash(target);
      if (current === digest) {
        previous[name] = digest;
        continue;
      }
      if (current !== previous[name]) throw new Error(`Preserve the edited file before exporting: ${target}`);
    }
    copies.push({ file, name, target, digest });
  }
  for (const { file, name, target, digest } of copies) {
    const tmp = `${file}.${process.pid}.tmp`;
    fs.copyFileSync(file, tmp, fs.constants.COPYFILE_EXCL);
    try { fs.renameSync(tmp, target); } finally { fs.rmSync(tmp, { force: true }); }
    previous[name] = digest;
  }
  fs.writeFileSync(receipt, `${JSON.stringify(previous, null, 2)}\n`);
  return base;
}
