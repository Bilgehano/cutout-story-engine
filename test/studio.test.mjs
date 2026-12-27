import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { archiveScript, collectAssets, renderReceipt, reuseSound } from "../skills/cutout-story-engine/assets/engine/scripts/library.mjs";
import { workspace } from "../skills/cutout-story-engine/assets/engine/scripts/workspace.mjs";

const cli = fileURLToPath(new URL("../skills/cutout-story-engine/scripts/studio.mjs", import.meta.url));
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const save = (file, data) => fs.writeFileSync(file, typeof data === "string" ? data : JSON.stringify(data));

test("Studio isolates projects, accepts only current renders and reuses the selected assets", async (t) => {
  const original = process.cwd();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "cutout studio-"));
  t.after(() => { process.chdir(original); fs.rmSync(temp, { recursive: true, force: true }); });
  const studio = (...args) => execFileSync(process.execPath, [cli, ...args], { cwd: temp, encoding: "utf8", stdio: "pipe" });
  const root = path.join(temp, "Studio");
  const engine = path.join(root, ".engine");
  studio("setup");
  const modules = fs.existsSync("node_modules") ? path.resolve("node_modules") : path.resolve("skills/cutout-story-engine/assets/engine/node_modules");
  fs.symlinkSync(modules, path.join(engine, "node_modules"), "junction");
  const plan = read(path.join(engine, "examples", "episode-plan.json"));
  save(path.join(engine, ".env"), "ELEVENLABS_API_KEY=offline-test");
  save(path.join(engine, ".setup-complete"), "elevenlabs-mcp:verified offline");
  save(path.join(engine, "bin", "rhubarb"), "fixture");
  save(path.join(engine, "story-bible.json"), { narratorVoiceId: plan.narratorVoiceId, characters: [{ id: "Private" }] });
  const open = (section, name) => process.chdir(path.join(engine, "projects", section, name, ".work"));
  const library = (...args) => JSON.parse(execFileSync(process.execPath, ["scripts/library.mjs", ...args], { encoding: "utf8", stdio: "pipe" }));
  for (const key of ["2D-Series", "2D-Standalone", "3D/Series", "3D/Standalone"]) studio("new", key, "The-Key");
  for (const section of ["2D-Series", "2D-Standalone", "3D/Series", "3D/Standalone"]) {
    assert.deepEqual(fs.readdirSync(path.join(root, section)), []);
  }
  assert.throws(() => studio("new", "2D-Series", "../escape"));
  assert.throws(() => studio("new", "2D-Series", "The-Key"));
  assert.equal(JSON.parse(studio("list")).length, 4);
  const { session } = await import(pathToFileURL(path.join(engine, "scripts", "session.mjs")));
  open("3D/Series", "The-Key");
  assert.equal(workspace().look, "cpp3d");
  save("../Characters/Hero.hpp", "native model");
  assert.equal(fs.readFileSync("cpp3d/characters/Hero.hpp", "utf8"), "native model");
  open("2D-Series", "The-Key");
  assert.equal(fs.existsSync(".env"), false);
  assert.equal(fs.realpathSync("node_modules"), fs.realpathSync(modules));
  assert.equal(fs.realpathSync("scripts"), fs.realpathSync(path.join(engine, "scripts")));
  assert.deepEqual(session("summary").characters, []);
  assert.equal(session("new").episodeNumber, 1);
  assert.equal(session("new").episodeNumber, 2);
  open("2D-Standalone", "The-Key");
  const { dir } = session("new");
  assert.equal(dir, "sessions/episode-1");
  assert.throws(() => session("new"), /One standalone/);
  save("series.json", { ...read("series.json"), waivers: Object.fromEntries(["runtime", "wordsPerSec", "speechShare", "pace", "sets", "hookStart", "hookYou", "hookLore"].map((k) => [k, "fixture"])) });
  save("../Episodes/episode-1/plan.json", plan);
  session("lock");
  save("../Characters/Mara.tsx", "// model");
  save("../Environments/Hall.tsx", "// set");
  save("../Characters/Unused.tsx", "// not used");
  session("finish-character");
  session("finish-environment");
  assert.equal(session("status").next, "video");
  save(`${dir}/render.started`, "fixture");
  assert.equal(session("status").next, "check-attempt");
  assert.throws(() => execFileSync(process.execPath, ["scripts/produce.mjs"], { stdio: "pipe" }), /already has a render/);
  assert.throws(() => session("accept"), /matching completed render/);
  const key = "a".repeat(64);
  save(`public/sfx/${key}.mp3`, "cached sound");
  const output = "out/episode-1/episode_1.mp4";
  fs.mkdirSync("out/episode-1");
  save(output, "export");
  save(`${dir}/episode.json`, { fps: 30, totalDurationInFrames: 150, scenes: [{
    id: "wait", startFrame: 0, durationInFrames: 150,
    characters: [{ characterId: "Mara" }], environmentId: "Hall", transition: "flash",
    events: [{ type: "jump", characterId: "Mara", durationInFrames: 15 },
      { type: "title", value: "secret plot", durationInFrames: 20 }],
    sfx: [{ file: `sfx/${key}.lv16.mp3`, prompt: "two taps", durationSec: 0.85 }],
    segments: [{ speakerId: "Mara", lineType: "thought", text: "private dialogue" }],
  }] });
  save(`${dir}/render.json`, renderReceipt(dir, output, session("video").plan));
  save(`public/sfx/${key}.mp3`, "unreviewed replacement");
  assert.throws(() => session("accept"), /matching completed render/);
  assert.deepEqual(library("list"), []);
  assert.equal(fs.existsSync(path.join(engine, "Library", "Scripts")), false);
  save(`public/sfx/${key}.mp3`, "cached sound");
  assert.equal(session("status").next, "review");
  const accepted = session("accept");
  assert.equal(accepted.assets.added, 6);
  const script = path.join(engine, accepted.script.file);
  const archived = fs.readFileSync(script, "utf8");
  assert.match(archived, /0\.00-5\.00 s/);
  assert.match(archived, /Mara \(thought\).*private dialogue/);
  assert.ok(archived.includes(plan.scenes[0].beats[0]));
  assert.doesNotMatch(archived, /EXAMPLE_|offline-test|secret plot|\.mp3/);
  assert.equal(session("status").next, "share");
  save("out/episode-1/cover.png", "cover");
  save("out/episode-1/share.md", "kit");
  save(`${dir}/results.json`, { episode: 1 });
  assert.equal(session("status").next, "await-results");
  save(script, "local edit");
  assert.throws(() => session("accept"), /Archived script changed/);
  assert.equal(fs.readFileSync(script, "utf8"), "local edit");
  fs.unlinkSync(script);
  assert.equal(session("status").next, "archive");
  assert.equal(session("accept").assets.added, 0);
  assert.equal(fs.readFileSync(script, "utf8"), archived);
  const translated = archiveScript(workspace(), { ...plan, languageCode: "de" }, read(`${dir}/episode.json`),
    { ...read(`${dir}/render.json`), plan: "b".repeat(64) });
  assert.equal(translated.needsTranslation, true);
  assert.equal(fs.existsSync(path.join(engine, translated.file)), false);
  assert.equal(read("story-bible.json").episodes.length, 1);
  const catalog = read(path.join(engine, "Library", "catalog.json"));
  assert.equal(new Set(catalog.map((e) => e.category)).size, 6);
  for (const e of catalog) {
    const contents = fs.readFileSync(path.join(engine, "Library", e.category, `${e.id}.${e.extension}`), "utf8");
    assert.doesNotMatch(contents, /secret plot|private dialogue|not used/);
  }
  studio("setup");
  studio("open", "2D-Standalone", "The-Key");
  assert.equal(read("../Episodes/episode-1/plan.json").title, plan.title);
  save(output, "different export");
  assert.equal(session("status").next, "check-attempt");
  assert.throws(() => session("accept"), /matching completed render/);
  save(`${dir}/render.json`, renderReceipt(dir, output, session("video").plan));
  assert.equal(session("status").next, "review");
  open("2D-Series", "The-Key");
  const [character] = library("list", "Characters");
  assert.equal(library("list", "two taps")[0].durationSec, 0.85);
  const imported = library("use", character.id);
  assert.equal(fs.readFileSync(imported.file, "utf8"), "// model");
  save("../Characters/Mara.tsx", "// local edit");
  assert.throws(() => library("use", character.id), /EEXIST/);
  assert.equal(fs.readFileSync(imported.file, "utf8"), "// local edit");
  open("3D/Standalone", "The-Key");
  assert.deepEqual(library("list", "Characters"), []);
  assert.throws(() => library("use", character.id), /renderer/);
  assert.equal(fs.existsSync("../Episodes/episode-1/plan.json"), false);
  reuseSound(workspace(), key, "public/sfx/reused.mp3");
  assert.equal(fs.readFileSync("public/sfx/reused.mp3", "utf8"), "cached sound");
  fs.mkdirSync("cpp3d/actions");
  fs.mkdirSync(dir);
  save(`${dir}/film.hpp`, '#include "actions/jump.hpp"\n// private scene');
  save("cpp3d/actions/jump.hpp", "// portable motion");
  save("cpp3d/actions/shake.hpp", "// unused");
  const motion = { fps: 30, scenes: [{ characters: [], environmentId: "Room", sfx: [],
    events: [{ type: "jump", durationInFrames: 12 }, { type: "shake", durationInFrames: 8 }] }] };
  save("../Environments/Room.hpp", "// native set");
  collectAssets(workspace(), motion, dir);
  const actions = library("list").filter((e) => e.extension === "hpp" && e.category !== "Environments");
  assert.deepEqual(actions.map((e) => e.name), ["jump"]);
  open("3D/Series", "The-Key");
  const action = library("use", actions[0].id);
  assert.equal(fs.readFileSync(action.file, "utf8"), "// portable motion");
});

test("style recipes are searchable across Studio, renderer-specific in projects and never imported as source", (t) => {
  const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "studio styles-")));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  execFileSync(process.execPath, [cli, "setup"], { cwd: temp });
  const engine = path.join(temp, "Studio", ".engine");
  const run = (cwd, args, input) => JSON.parse(execFileSync(process.execPath,
    [path.join(engine, "scripts", "library.mjs"), ...args], { cwd, input: JSON.stringify(input), encoding: "utf8", stdio: "pipe" }));
  const style = { name: "Paper Shadows", tags: ["Suspense", "paper"], drawing: "Layered flat shapes",
    palette: "Ink and gold", motion: "Hold the silhouette", editing: "Cut on a clue",
    captions: "Leave the window clear", sound: "A soft tick before the cut" };
  assert.throws(() => run(engine, ["add-style"], { ...style, file: "reference.mp4" }), /Expected style fields/);
  assert.throws(() => run(engine, ["add-style"], { ...style, motion: "" }), /Expected style fields/);
  const first = run(engine, ["add-style"], style);
  assert.equal(first.added, true);
  assert.equal(run(engine, ["add-style"], { ...style, look: "cel", tags: ["paper", "suspense"] }).added, false);
  const project = (section) => {
    const work = path.join(engine, "projects", section, "Example", ".work");
    fs.mkdirSync(work, { recursive: true });
    save(path.join(work, ".studio-project.json"), { section });
    return work;
  };
  const two = project("2D-Standalone");
  const three = project("3D/Series");
  assert.deepEqual(run(engine, ["list", "Styles"]).map((e) => e.id), [first.id]);
  assert.equal(run(two, ["list", "SUSPENSE"])[0].id, first.id);
  assert.equal(read(run(two, ["get", first.id]).file).editing, style.editing);
  assert.throws(() => run(two, ["use", first.id]), /source asset/);
  assert.deepEqual(run(three, ["list", "Styles"]), []);
  assert.throws(() => run(three, ["add-style"], style), /same renderer/);
  const native = { ...style, look: "cpp3d", cppStyle: 569 };
  for (const cppStyle of [undefined, 0, 1.5, 631, "569"]) {
    assert.throws(() => run(engine, ["add-style"], { ...native, cppStyle }), /cppStyle/);
  }
  assert.throws(() => run(engine, ["add-style"], { ...native, look: "cel" }), /cppStyle/);
  assert.throws(() => run(engine, ["add-style"], { ...style, look: "lowpoly" }), /look/);
  assert.throws(() => run(two, ["add-style"], native), /same renderer/);
  const second = run(engine, ["add-style"], native);
  assert.equal(run(three, ["add-style"], native).added, false);
  assert.deepEqual(run(engine, ["list", "paper"]).map((e) => e.look), ["cel", "cpp3d"]);
  assert.deepEqual(run(two, ["list", "Styles"]).map((e) => e.id), [first.id]);
  assert.deepEqual(run(three, ["list", "Styles"]).map((e) => e.id), [second.id]);
  assert.equal(read(run(three, ["get", second.id]).file).cppStyle, 569);
  assert.throws(() => run(three, ["use", second.id]), /source asset/);
  save(first.file, "changed");
  assert.throws(() => run(engine, ["add-style"], style), /Library file changed/);
  assert.equal(fs.readFileSync(first.file, "utf8"), "changed");
});

test("migrate v1 projects and Library once, exposing only independent copies of finished media", (t) => {
  const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "studio migration-")));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  // Model macOS /var and /private/var even on runners without a linked temp directory.
  const physical = path.join(temp, "private");
  const alias = path.join(temp, "var");
  fs.mkdirSync(physical);
  fs.symlinkSync(physical, alias, "junction");
  const studio = (...args) => execFileSync(process.execPath, [cli, ...args], { cwd: physical, encoding: "utf8", stdio: "pipe" });
  const root = path.join(alias, "Studio");
  const engine = path.join(root, ".engine");
  const mkdir = (dir) => fs.mkdirSync(dir, { recursive: true });
  mkdir(path.join(root, "Library"));
  save(path.join(root, ".studio.json"), { version: 1, syncLibrary: false });
  save(path.join(root, ".gitignore"), "*\n");
  save(path.join(root, "Library", "catalog.json"), []);
  save(path.join(root, "Library", "keep.txt"), "library");
  const repo = path.join(temp, "repo");
  mkdir(repo);
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  git(repo, "init", "-q");
  git(repo, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--allow-empty", "-qm", "fixture");
  git(repo, "remote", "add", "origin", repo);
  git(repo, "worktree", "add", "--detach", path.join(root, "Library", ".remote"));
  mkdir(path.join(engine, "research"));
  save(path.join(engine, "research", "notes.md"), "[source](../../Library/keep.txt)");
  const sections = ["2D-Standalone", "2D-Series", "3D/Standalone", "3D/Series"];
  for (const section of sections) {
    const dir = path.join(root, section, "My-Story");
    const work = path.join(dir, ".work");
    mkdir(work);
    save(path.join(work, ".studio-project.json"), { section });
    const link = (real, alias) => {
      mkdir(path.join(dir, real));
      mkdir(path.dirname(path.join(dir, alias)));
      fs.symlinkSync(path.join(dir, real), path.join(dir, alias), "junction");
    };
    link("Renders", ".work/out");
    link("Episodes", ".work/sessions");
    if (section.startsWith("2D")) link(".work/src/components/characters", "Characters");
    else link("Characters", ".work/cpp3d/characters");
    save(path.join(dir, "Characters", "actor"), "model");
    save(path.join(dir, "Episodes", "notes"), "script");
    for (const n of section.endsWith("Series") ? [1, 2] : [1]) {
      const out = path.join(dir, "Renders", `episode-${n}`);
      mkdir(path.join(out, "revisions"));
      save(path.join(out, "revisions", "old.mp4"), "old");
      save(path.join(out, `episode_${n}.mp4`), `${section}-${n}`);
      save(path.join(out, "cover.png"), "cover");
      save(path.join(out, "sheet.png"), "sheet");
    }
  }
  assert.throws(() => studio("setup"), /migrate/);
  const collision = path.join(root, "3D", "Standalone", "My-Story-cover.png");
  save(collision, "user cover");
  assert.throws(() => studio("migrate"), /Output already exists/);
  assert.equal(fs.readFileSync(collision, "utf8"), "user cover");
  assert.ok(fs.existsSync(path.join(root, "Library", "keep.txt")));
  assert.equal(fs.existsSync(path.join(engine, "projects")), false);
  fs.unlinkSync(collision);
  const sessions = path.join(root, "2D-Series", "My-Story", ".work", "sessions");
  const original = fs.readlinkSync(sessions);
  fs.unlinkSync(sessions);
  fs.symlinkSync(path.join(root, "2D-Standalone", "My-Story", "Episodes"), sessions, "junction");
  assert.throws(() => studio("migrate"), /Unexpected project link/);
  assert.equal(fs.existsSync(path.join(engine, "projects")), false);
  fs.unlinkSync(sessions);
  fs.symlinkSync(original, sessions, "junction");
  // Resume a move interrupted before the project's absolute links were retargeted.
  const moved = path.join(engine, "projects", "2D-Standalone", "My-Story");
  mkdir(path.dirname(moved));
  fs.renameSync(path.join(root, "2D-Standalone", "My-Story"), moved);
  studio("migrate");
  studio("migrate");
  assert.equal(JSON.parse(studio("list")).length, 4);
  assert.equal(fs.existsSync(path.join(root, "Library")), false);
  assert.equal(fs.readFileSync(path.join(engine, "Library", "keep.txt"), "utf8"), "library");
  const cache = path.join(engine, "Library", ".remote");
  assert.ok(git(repo, "worktree", "list", "--porcelain").includes("Studio/.engine/Library/.remote"));
  assert.equal(git(cache, "status", "--porcelain"), "");
  assert.equal(git(cache, "remote", "get-url", "origin"), repo);
  git(cache, "fetch", "origin", "HEAD");
  assert.equal(fs.readFileSync(path.join(engine, "research", "notes.md"), "utf8"), "[source](../Library/keep.txt)");
  assert.match(fs.readFileSync(path.join(root, ".gitignore"), "utf8"), /^\/\.engine\/$/m);
  assert.match(fs.readFileSync(path.join(root, ".gitignore"), "utf8"), /^\*$/m);
  for (const section of sections) {
    const work = path.join(engine, "projects", section, "My-Story", ".work");
    const serial = section.endsWith("Series");
    const folder = path.join(root, section, serial ? "My-Story" : "");
    const base = serial ? "episode-1" : "My-Story";
    assert.deepEqual(fs.readdirSync(folder).sort(), (serial ? ["episode-1", "episode-2"] : [base])
      .flatMap((stem) => [`${stem}.mp4`, `${stem}-cover.png`]).sort());
    assert.equal(fs.readFileSync(path.join(work, "sessions", "notes"), "utf8"), "script");
    assert.equal(fs.readFileSync(path.join(work, "out", "episode-1", "revisions", "old.mp4"), "utf8"), "old");
    assert.equal(fs.readFileSync(path.join(work, section.startsWith("2D") ? "src/components" : "cpp3d", "characters", "actor"), "utf8"), "model");
    const target = path.join(folder, `${base}.mp4`);
    const internal = path.join(work, "out", "episode-1", "episode_1.mp4");
    assert.equal(fs.readFileSync(target, "utf8"), `${section}-1`);
    save(internal, "new take");
    studio("export", section, "My-Story");
    assert.equal(fs.readFileSync(target, "utf8"), "new take");
    save(target, "user edit");
    assert.throws(() => studio("export", section, "My-Story"), /edited file/);
    assert.equal(fs.readFileSync(internal, "utf8"), "new take");
    assert.equal(fs.readFileSync(target, "utf8"), "user edit");
  }
});
