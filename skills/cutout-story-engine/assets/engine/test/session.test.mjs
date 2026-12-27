import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import test from "node:test";
import { speechRequest, captionCues } from "../scripts/performance.mjs";
import { session, validatePlan } from "../scripts/session.mjs";
import { writeShot } from "../scripts/cpp3d.mjs";

const example = JSON.parse(fs.readFileSync(new URL("../examples/episode-plan.json", import.meta.url)));
const spoken = { ...example.scenes[0].lines[0], voiceSettings:{stability:0.5, similarity_boost:0.8} };

test("authored lighting reports a dark reference miss but still rejects blank frames", async (t) => {
  if (spawnSync("ffmpeg", ["-version"]).error?.code === "ENOENT") return t.skip("ffmpeg unavailable");
  const { auditStill } = await import("../scripts/audit.mjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lighting-"));
  const file = path.join(dir, "frame.pgm");
  t.after(() => { fs.rmSync(file, { force: true }); fs.rmdirSync(dir); });
  const write = (pixels) => fs.writeFileSync(file, Buffer.concat([Buffer.from("P5\n64 64\n255\n"), pixels]));
  write(Buffer.alloc(4096, 12));
  assert.equal(auditStill(file, { authored: true }).ok, false);
  write(Buffer.alloc(4096, 12).fill(150, 0, 512));
  assert.equal(auditStill(file).ok, false);
  const result = auditStill(file, { authored: true });
  assert.equal(result.ok, true);
  assert.ok(result.checks.some((c) => c.key === "brightness" && !c.ok && c.soft));
});

test("perform the tagged line but caption only its words, with a gap for the pause", () => {
  const line = {...spoken, text:"Wait ... Mama.", tags:["sorrowful","sighs"]};
  const {body} = speechRequest([line], 0, "voice", example.modelId, "de");
  assert.equal(body.text, "[sorrowful] [sighs] Wait ... Mama.");
  assert.deepEqual(body.voice_settings, line.voiceSettings);
  const chars = [...body.text];
  const starts = chars.map((_,i) => i * 0.05 + (i >= body.text.indexOf("Mama") ? 1 : 0));
  const cues = captionCues({characters:chars, character_start_times_seconds:starts, character_end_times_seconds:starts.map(n=>n+0.05)}, line.text);
  assert.deepEqual(cues.map(c=>c.text), ["Wait","Mama."]);
  assert.ok(cues[1].start - cues[0].end > 1);
});

test("send nearby turns as context, not as words to speak or private thoughts to overhear", () => {
  const line = { ...spoken, lineType:"dialogue" };
  const lines = [
    {...line, speakerId:"Mother", text:"Alles okay?"},
    {...line, text:"Ja, klar."},
    {...line, speakerId:"Mother", text:"Sicher?"},
    {...line, lineType:"thought", text:"Sie darf es nicht wissen."},
  ];
  const request = i => speechRequest(lines, i, "voice", example.modelId, "de").body;
  assert.equal(request(1).previous_text, lines[0].text);
  assert.equal(request(1).next_text, lines[2].text);
  assert.equal(request(1).text, "[whispering] Ja, klar.");
  assert.equal(request(0).previous_text, undefined);
  assert.equal(request(2).next_text, undefined);
  assert.equal(request(3).previous_text, undefined);
  const v3 = speechRequest(lines, 1, "voice", "eleven_v3", "de").body;
  assert.equal("previous_text" in v3, false);
  assert.equal("next_text" in v3, false);
  assert.equal(v3.text, request(1).text);
});

test("incomplete or inconsistent creative decisions cannot lock", () => {
  for (const edit of [
    (p) => { p.scenes[0].beats = []; },
    (p) => { p.scenes[0].characters[0].outfit = "unknown"; },
    (p) => { p.scenes[0].lines[0].voiceSettings = {stability:0.5, similarity_boost:0.2}; },
    (p) => delete p.characters[0].voiceId,
    (p) => { p.scenes[0].lines[0].speakerId = "unknown"; },
    (p) => { p.scenes[0].sfx[0].atSec = 5; },
    (p) => { p.scenes[0].lines.push(p.scenes[0].lines[0]); },
    (p) => { p.durationSec++; },
    (p) => delete p.openingHook,
    (p) => delete p.scenes[0].transition,
    (p) => { p.scenes[0].lines[0].text = "[sighs] Hello"; },
    (p) => { p.modelId = "eleven_v3"; p.scenes[0].lines[0].voiceSettings = {stability:0.8, similarity_boost:0.8}; },
  ]) {
    const plan = structuredClone(example);
    edit(plan);
    assert.throws(() => validatePlan(plan, example, 1), /Complete \/create first/);
  }
});

test("screenplay order survives shot splits but catches a lost cause, reversal or duplicate", () => {
  const plan = structuredClone(example);
  plan.screenplay = [
    { passage: "Mara tries her only key. It will not turn.", shots: ["wait", "try"] },
    { passage: "Someone turns the lock from inside.", shots: ["open"] },
  ];
  const shot = (id) => ({ ...example.scenes[0], id });
  const check = (...ids) => validatePlan({ ...plan, scenes: ids.map(shot), durationSec: ids.length * 5 }, example, 1);
  assert.doesNotThrow(() => check("wait", "try", "open"));
  assert.throws(() => check("wait", "open"), /screenplay.*try.*open/i);
  assert.throws(() => check("try", "wait", "open"), /screenplay.*wait.*try/i);
  assert.throws(() => check("wait", "try", "open", "extra"), /screenplay.*extra/i);
  plan.screenplay[1].shots.unshift("try");
  assert.throws(() => check("wait", "try", "open"), /screenplay.*try/i);
});

test("a sequel keeps its own plan, reuses built assets and renders only after both stages", (t) => {
  const root = process.cwd();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "cutout-session-test-"));
  t.after(() => { process.chdir(root); fs.rmSync(temp, {recursive:true, force:true}); });
  process.chdir(temp);
  const save = (file, value) => {
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
  };
  assert.throws(() => session("new"), /setup/);
  for (const file of [".setup-complete", "bin/rhubarb"]) save(file, "fixture");
  save(".env", "ELEVENLABS_API_KEY=offline-test");
  const bible = { narratorVoiceId:example.narratorVoiceId, characters:[], environments:[], episodes:[] };
  save("series.json", {});

  save("story-bible.json", bible);
  assert.throws(() => session("new"), /MCP verification/);
  save(".setup-complete", "elevenlabs-mcp:verified 2026-01-01T00:00:00Z");
  assert.deepEqual(session("summary").referenceImages, []);
  save("refs/.gitkeep", "");
  save("refs/cast/Hero.JPG", "fixture");
  save("refs/palette.webp", "fixture");
  save("refs/notes.txt", "fixture");
  assert.deepEqual(session("summary").referenceImages, ["refs/cast/Hero.JPG", "refs/palette.webp"]);
  const one = session("new").dir;
  assert.throws(() => session("status"), /Complete \/create/);
  const legacy = structuredClone(example);
  delete legacy.screenplay;
  save(`${one}/plan.json`, legacy);
  assert.throws(() => session("lock"), /screenplay/);
  delete legacy.direction;
  save(`${one}/plan.json`, legacy);
  assert.doesNotThrow(() => session("lock"));
  save("series.json", { intro: { scenes: [{ ...example.scenes[0], id: "intro" }] } });
  save(`${one}/plan.json`, example);
  assert.deepEqual(session("lock").plan.scenes.map((s) => s.id), ["wait", "intro"]);
  save("series.json", {});
  save(`${one}/plan.json`, example);
  assert.deepEqual(session("lock").missing, {character:["Mara"], environment:["Hall"]});
  for (const [collection, folder] of [["characters","characters"],["environments","backgrounds"]]) {
    bible[collection] = [...example[collection]];
    save(`src/components/${folder}/${bible[collection][0].component}.tsx`, "// fixture");
  }
  save("story-bible.json", bible);
  session("finish-character");
  session("finish-environment");
  session("video");

  const two = session("new").dir;
  assert.throws(() => session("video"), /Complete \/create/);
  const sequel = structuredClone(example);
  sequel.episodeNumber = 2;
  sequel.characters[0].source = sequel.environments[0].source = "reuse";
  const yard = {...sequel.environments[0], id:"Yard", component:"Yard", source:"build"};
  sequel.environments.push(yard);
  sequel.scenes.push({...structuredClone(sequel.scenes[0]), id:"outside", environmentId:"Yard", transition:"hardCut"});
  sequel.screenplay[0].shots.push("outside");
  sequel.durationSec *= 2;
  // A silent fixture exercises real production scheduling without paid APIs or binaries.
  for (const scene of sequel.scenes) Object.assign(scene, {lines:[], sfx:[], ambience:null});
  save(`${two}/plan.json`, { ...sequel, scenes: sequel.scenes.slice(1), durationSec: 5 });
  assert.throws(() => session("lock"), /Screenplay shot 1: expected wait, found outside/);
  assert.equal(fs.existsSync(`${two}/create.lock`), false);
  save(`${two}/plan.json`, sequel);
  assert.deepEqual(session("lock").missing, {character:[], environment:["Yard"]});
  session("finish-character");
  assert.throws(() => session("video"), /Missing environment: Yard/);
  bible.environments.push(yard);
  save("src/components/backgrounds/Yard.tsx", "// fixture");
  save("story-bible.json", bible);
  assert.throws(() => session("video"), /environment QA is incomplete/);
  session("finish-environment");

  fs.cpSync(path.join(root, "scripts"), "scripts", {recursive:true});
  fs.symlinkSync(path.join(root, "node_modules"), "node_modules", "junction");
  fs.mkdirSync("src/data", {recursive:true});
  execFileSync(process.execPath, ["scripts/produce.mjs", "--no-render"]);
  const episode = JSON.parse(fs.readFileSync(`${two}/episode.json`));
  assert.equal(episode.totalDurationInFrames, 300);
  assert.equal(episode.scenes[1].startFrame, 150);
  assert.equal(episode.scenes[1].events[2].frame, 90);
  assert.deepEqual(JSON.parse(fs.readFileSync(`${one}/plan.json`)), example);

  // A review or a small edit must not start another production pass.
  const output = "out/episode-2/episode_2.mp4";
  save("offline.cjs", `
    global.fetch = () => { throw new Error("Unexpected network request"); };
    const fs = require("node:fs");
    const cp = require("node:child_process");
    cp.spawnSync = (cmd, args) => {
      if (cmd === "npx") {
        fs.appendFileSync("renders", "1");
        if (fs.existsSync("fail-render")) return { status: 1 };
        const props = args.find(a => a.startsWith("--props=")).slice(8);
        JSON.parse(fs.readFileSync(props));
        fs.writeFileSync(args[4], "raw");
        return { status: 0 };
      }
      if (cmd === "ffmpeg") return { stderr: "lavfi.signalstats.YAVG=80 lavfi.signalstats.SATAVG=10 lavfi.signalstats.YMIN=12 lavfi.signalstats.YMAX=185" };
      throw new Error(cmd);
    };
    cp.execFileSync = (cmd, args) => {
      if (cmd === "ffprobe") return JSON.stringify({format:{duration:"10"}, streams:[{codec_type:"video"}]});
      if (cmd === "ffmpeg") return fs.writeFileSync(args.at(-1), "original");
      throw new Error(cmd);
    };
    require("node:module").syncBuiltinESMExports();
  `);
  const produce = (...args) => spawnSync(process.execPath, ["--require", "./offline.cjs", "scripts/produce.mjs", ...args], {
    encoding: "utf8",
  });
  const first = produce();
  assert.equal(first.status, 0, first.stderr);
  const audit = JSON.parse(fs.readFileSync(`${two}/audit.json`));
  assert.equal(audit.ok, false);
  assert.deepEqual(audit.checks.filter((c) => !c.ok && !c.soft).map((c) => c.key), ["audio"]);
  for (const flags of [[], ["--no-render"], ["--approve-audio"]]) {
    const result = produce(...flags);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /--approve-rerender/);
    assert.equal(fs.readFileSync(output, "utf8"), "original");
  }
  assert.equal(fs.readFileSync("renders", "utf8"), "1");

  save("fail-render", "");
  const failed = produce("--approve-rerender");
  assert.match(failed.stderr, /Remotion render failed/);
  assert.equal(fs.readFileSync(output, "utf8"), "original");
  fs.unlinkSync("fail-render");
  const approved = produce("--approve-rerender");
  assert.equal(approved.status, 0, approved.stderr);
  assert.equal(fs.readdirSync("out/episode-2/revisions").length, 1);
  assert.match(produce().stderr, /--approve-rerender/);
  assert.equal(fs.readFileSync("renders", "utf8"), "111");

  save("series.json", { ...JSON.parse(fs.readFileSync("series.json")), music: { prompt: "new music" } });
  const visualOnly = produce("--approve-rerender");
  assert.notEqual(visualOnly.status, 0);
  assert.match(visualOnly.stderr, /--approve-audio/);
  assert.doesNotMatch(visualOnly.stderr, /Unexpected network request/);
  assert.equal(fs.readFileSync(output, "utf8"), "original");
  assert.deepEqual(JSON.parse(fs.readFileSync(`${two}/episode.json`)), episode);

  sequel.title = "Revised sequel";
  save(`${two}/plan.json`, sequel);
  assert.throws(() => session("video"), /Complete \/create/);
  session("lock");
  assert.throws(() => session("video"), /character QA is incomplete/);
});

test("standalone covers omit numbering in both looks; serials and legacy arcs keep it", (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "cutout-cover-"));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  fs.cpSync("scripts", path.join(cwd, "scripts"), {recursive:true});
  fs.symlinkSync(path.resolve("node_modules"), path.join(cwd, "node_modules"), "junction");
  const dir = path.join(cwd, "sessions", "episode-2");
  fs.mkdirSync(dir, {recursive:true});
  fs.writeFileSync(path.join(dir, "plan.json"), JSON.stringify({title: "The Key"}));
  fs.writeFileSync(path.join(dir, "episode.json"), JSON.stringify({ languageCode: "en", scenes: [{ events: [] }] }));
  fs.writeFileSync(path.join(cwd, "offline.cjs"), `
    require("node:child_process").execFileSync = () => {};
    require("node:module").syncBuiltinESMExports();
  `);
  const coverTitle = (settings) => {
    fs.writeFileSync(path.join(cwd, "series.json"), JSON.stringify(settings));
    execFileSync(process.execPath, ["--require", "./offline.cjs", "scripts/cover.mjs"], { cwd });
    const cover = JSON.parse(fs.readFileSync(path.join(cwd, "src/data/cover.json")));
    return cover.scenes[0].events.find((e) => e.type === "title").value;
  };
  for (const look of ["cel", "lowpoly"]) {
    assert.equal(coverTitle({look, format:"standalone"}), "*The Key*");
    assert.equal(coverTitle({look, format:"serial"}), "Episode 2|*The Key*");
  }
  assert.equal(coverTitle({arc:[{beat:"A sequel"}]}), "Episode 2|*The Key*");
});

test("an existing key does not opt into Gemini or start media processing", () => {
  for (const command of ["listen", "watch"]) {
    const result = spawnSync(process.execPath, [`scripts/${command}.mjs`, "missing.mp4"], {
      encoding: "utf8", env: { ...process.env, GEMINI_API_KEY: "offline-test" },
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /--gemini/);
  }
});

test("optional Gemini analysis stops on a busy response without retrying other models", async (t) => {
  const { analyseMedia } = await import("../scripts/gemini.mjs");
  const request = t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 503 }));
  await assert.rejects(analyseMedia("fixture", "audio/mp3", "Check the voice"), /HTTP 503/);
  assert.equal(request.mock.callCount(), 1);
});

test("approved artwork is locked, states are checked and reuse plans stay short", (t) => {
  const root = process.cwd();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "cutout-lock-test-"));
  t.after(() => { process.chdir(root); fs.rmSync(temp, {recursive:true, force:true}); });
  process.chdir(temp);
  const save = (file, value) => {
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
  };
  const bible = () => JSON.parse(fs.readFileSync("story-bible.json"));
  for (const file of [".setup-complete", "bin/rhubarb"]) save(file, "elevenlabs-mcp:verified fixture");
  save(".env", "ELEVENLABS_API_KEY=offline-test");
  save("story-bible.json", { planTier:"free", narratorVoiceId:example.narratorVoiceId, characters:[], environments:[], episodes:[] });
  save("series.json", {});

  save(`${session("new").dir}/plan.json`, example);
  session("lock");
  assert.equal(bible().voiceModel, "eleven_v4");
  const art = "src/components/characters/Mara.tsx";
  save(art, "line one\nline two\n");
  save("src/components/backgrounds/Hall.tsx", "// hall");
  session("finish-character");
  session("finish-environment");
  session("video");
  assert.ok(bible().characters[0].fingerprint);

  const dir = session("new").dir;
  const plan = structuredClone(example);
  plan.episodeNumber = 2;
  plan.characters = [{ id:"Mara", source:"reuse" }];
  plan.environments = [{ id:"Hall", source:"reuse" }];
  plan.scenes[0].characters[0].conditions = ["tired"];
  save(`${dir}/plan.json`, plan);
  session("lock");

  save(art, "line one\r\nline two\r\n");
  session("status");
  save(art, "redrawn");
  assert.throws(() => session("finish-character"), /Locked artwork changed/);
  session("unlock", "Mara");
  assert.deepEqual(session("status").missing.character, ["Mara"]);
  assert.throws(() => session("video"), /Missing character/);
  session("finish-character");
  session("finish-environment");
  session("video");

  plan.characters = [{ id:"Mara", source:"reuse", voiceSettings:{ stability:0.1, similarity_boost:0.1 } }];
  save(`${dir}/plan.json`, plan);
  assert.throws(() => session("lock"), /registered voiceSettings/);
  plan.characters = [{ id:"Mara", source:"reuse" }];
  plan.modelId = "eleven_v3";
  save(`${dir}/plan.json`, plan);
  assert.throws(() => session("lock"), /locked to eleven_v4/);
  plan.modelId = "eleven_v4";
  plan.characters = [{ id:"Mara", source:"reuse", conditions:["tired","acne"] }];
  save(`${dir}/plan.json`, plan);
  assert.throws(() => session("lock"), /no artwork for conditions: acne/);
  plan.characters = [{ id:"Mara", source:"reuse" }];
  save(`${dir}/plan.json`, plan);
  session("lock");
  assert.deepEqual(session("status").plan.scenes[0].lines[0].voiceSettings, {stability:0.5, similarity_boost:0.8});
  assert.equal(session("summary").characters[0].id, "Mara");
});

test("Code to Video needs native actors, sets and a motion rehearsal before recording", (t) => {
  const root = process.cwd();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "cutout-native-"));
  t.after(() => { process.chdir(root); fs.rmSync(temp, {recursive:true, force:true}); });
  process.chdir(temp);
  const save = (file, value) => {
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
  };
  save(".setup-complete", "elevenlabs-mcp:verified fixture");
  save("bin/rhubarb", "fixture");
  save(".env", "ELEVENLABS_API_KEY=offline-test");
  save("story-bible.json", { narratorVoiceId:example.narratorVoiceId, characters:[], environments:[], episodes:[] });
  const series = { look:"cpp3d", cppStyle:503 };
  save("series.json", series);
  const dir = session("new").dir;
  const plan = structuredClone(example);
  Object.assign(plan.scenes[0], { lines:[], sfx:[], ambience:null });
  save(`${dir}/plan.json`, plan);
  const locked = session("lock");
  assert.deepEqual(locked.plan.scenes[0].events, plan.scenes[0].events);
  save("src/components/characters/Mara.tsx", "// actor");
  save("src/components/backgrounds/Hall.tsx", "// foreground");
  assert.throws(() => session("finish-character"), /Missing character/);
  assert.throws(() => session("finish-environment"), /Missing environment/);
  save("cpp3d/characters/Mara.hpp", "// original");
  save("cpp3d/backgrounds/Hall.hpp", "// hall");
  session("finish-character");
  session("finish-environment");
  assert.throws(() => session("video"), /rehearsal/);
  save("cpp3d/characters/Mara.hpp", "// edited");
  assert.throws(() => session("video"), /Locked artwork changed/);
  save("series.json", { ...series, cppStyle:113 });
  assert.throws(() => session("video"), /No completed \/create/);
});

test("native shots put captions, action and dialogue mouths on the fitted local clock", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cutout-shot-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const line = { speakerId: "Mara", startFrame: 5, durationInFrames: 10,
    captions: [{ start: 0.1, end: 0.5, text: "Aç kapıyı" }], mouthCues: [{ start: 0, end: 0.1, value: "B" }] };
  const shot = writeShot(root, { id: "arrival", durationInFrames: 60, startFrame: 90,
    events: [{ frame: 2, durationInFrames: 8, type: "doorState", value: "ajar" }],
    segments: [{ ...line, lineType: "dialogue", highlight: true }, { ...line, lineType: "thought", startFrame: 30 }] });
  assert.equal(shot.frames, 60);
  assert.deepEqual(fs.readFileSync(path.join(root, shot.inputs[0]), "utf8").split("\n"), [
    "2\t8\tdoorState\t-\tajar", "5\t3\tmouth\tMara\tB", "8\t7\thighlight\tMara\tAç kapıyı", "33\t7\tcaption\tMara\tAç kapıyı",
  ]);
});

test("speech slots follow the recorded takes and later cues keep their spacing", async () => {
  const { fitScene } = await import("../scripts/performance.mjs");
  const scene = {
    id: "s", durationSec: 6,
    lines: [
      { text: "long", atSec: 0, durationSec: 1 },
      { text: "short", atSec: 2, durationSec: 2 },
    ],
    sfx: [{ atSec: 1.5, durationSec: 0.5 }],
    events: [{ type: "camera", atSec: 4.5, durationSec: 1 }],
  };
  const changes = [];
  const fitted = fitScene(scene, [1.5, 0.5], changes);
  const f = (seconds) => Math.round(seconds * 30);
  // The first take overflows by 15 frames (+ a breath), pushing the sfx and the second line back 19 frames.
  assert.equal(f(fitted.lines[0].durationSec), 49);
  assert.equal(f(fitted.sfx[0].atSec), 64);
  assert.equal(f(fitted.lines[1].atSec), 79);
  // The second slot had 45 frames of silence; it keeps only the breath, and the camera follows.
  assert.equal(f(fitted.lines[1].durationSec), 19);
  assert.equal(f(fitted.events[0].atSec), 113);
  // The scene then ends a breath (0.35s) after the camera move instead of holding 0.5s of silence.
  assert.equal(f(fitted.durationSec), 154);
  assert.equal(changes.length, 3, "two slots and the tail");
  assert.equal(scene.lines[0].durationSec, 1, "the plan itself is not changed");
  const held = { ...scene, holdEnd: true };
  const exact = fitScene(held, [0.95, 1.8]);
  assert.deepEqual(exact, held, "takes that fit their slots leave the timing alone");
});

test("a slow opening is allowed but an unmarked memory is flagged", async () => {
  const { lint } = await import("../scripts/session.mjs");
  const quiet = { atSec: 0, durationSec: 1 };
  const scene = (id, extra) => ({ id, durationSec: 10, perspective: "present", lines: [], sfx: [], events: [], ...extra });
  const warnings = lint({ durationSec: 20, scenes: [
    scene("open", { lines: [{ ...quiet, atSec: 2, text: "Hallo" }] }),
    scene("memory", { perspective: "memory" }),
  ] });
  assert.ok(!warnings.some((w) => w.startsWith("runtime ")));
  for (const expected of ["time jump without a transition", "memory without a time label"]) {
    assert.ok(warnings.some((w) => w.includes(expected)), `missing warning: ${expected}`);
  }
});

test("lint distinguishes deliberate quiet from timing risks and caption collisions", async () => {
  const { lint } = await import("../scripts/session.mjs");
  const say = (speaker, atSec, type = "dialogue") => ({ lineType: type, speakerId: speaker, text: "Ja.", atSec, durationSec: 0.5 });
  const scene = (id, lines) => ({ id, durationSec: 2, perspective: "present", lines, sfx: [], events: [] });
  const wait = scene("wait", [say("A", 0), say("B", 1.5)]);
  assert.ok(lint({ scenes: [wait] }).some((w) => w.includes("unmarked pause")));
  assert.deepEqual(lint({ direction: "authored", scenes: [wait, scene("quiet", [])] }), []);
  assert.deepEqual(lint({ scenes: [{ ...wait, ambience: "room tone" }] }), []);
  wait.lines[1].hold = true;
  assert.deepEqual(lint({ scenes: [wait] }), []);
  const muted = lint({ durationSec: 2, music: { prompt: "lofi" }, scenes: [{ ...scene("beat", []), music: false }] });
  const popped = lint({ durationSec: 2, scenes: [{ ...scene("pop", [say("A", 0)]), events: [{ type: "numberPop", value: "3", atSec: 0.2, durationSec: 0.6 }] }] });
  assert.ok(popped.some((w) => w.includes("numberPop over a spoken line")));
  assert.ok(!muted.some((w) => w.includes("without a word") || w.includes("no music bed")));
});

test("silent gaps between lines close to a breath unless a sound fills them or the line holds", async () => {
  const { fitScene, MAX_GAP, MAX_LEAD } = await import("../scripts/performance.mjs");
  const scene = {
    id: "g", durationSec: 9, holdEnd: true,
    lines: [
      { text: "eins", atSec: 1.2, durationSec: 1 },
      { text: "zwei", atSec: 3.5, durationSec: 1 },
      { text: "drei", atSec: 6, durationSec: 1, hold: true },
    ],
    sfx: [], events: [{ type: "mood", atSec: 3.5, durationSec: 0.5 }],
  };
  const fitted = fitScene(scene, [1, 1, 1]);
  assert.equal(fitted.lines[0].atSec, MAX_LEAD, "the wait before the first line shrinks");
  assert.ok(Math.abs(fitted.lines[1].atSec - (MAX_LEAD + 1 + MAX_GAP)) < 0.04, "a silent gap closes");
  assert.equal(fitted.events[0].atSec, fitted.lines[1].atSec, "cues move with their line");
  assert.ok(Math.abs(fitted.lines[2].atSec - fitted.lines[1].atSec - 2.5) < 0.04, "a held pause stays");
});

test("captions come in chunks of at most two words that keep each word's timing", async () => {
  const { captionChunks } = await import("../scripts/performance.mjs");
  const chunks = captionChunks([{ text: "Ich hab im Lotto", start: 0, end: 1.6 }, { text: "gewonnen.", start: 1.7, end: 2.3 }, { text: "Aber", start: 2.5, end: 2.8 }]);
  assert.deepEqual(chunks.map((c) => c.text), ["Ich hab", "im Lotto", "gewonnen.", "Aber"]);
  assert.equal(chunks[2].words[0].start, 1.7);
  assert.ok(chunks[0].words.every((w, i, a) => i === 0 || w.start >= a[i - 1].end - 1e-9));
});

test("a visual opening and a return to the same setting do not require narration", async () => {
  const { lint } = await import("../scripts/session.mjs");
  const thought = { lineType: "thought", speakerId: "A", text: "Heute bin ich gestorben.", atSec: 0.1, durationSec: 1.5 };
  const scene = (id, extra) => ({ id, durationSec: 2, environmentId: "Room", timeOfDay: "night", perspective: "present", lines: [thought], sfx: [], events: [], ...extra });
  const hook = scene("hook", { events: [{ type: "title", atSec: 0, durationSec: 2, value: "*03:11*" }] });
  const warnings = lint({ durationSec: 6, scenes: [hook, scene("clock"), scene("street", { environmentId: "Street" })] });
  assert.ok(!warnings.some((w) => w.includes("spoken promise") || w.includes("reuse a later shot")), warnings.join("\n"));
  const silent = lint({ durationSec: 6, scenes: [{ ...hook, lines: [] }, scene("street", { environmentId: "Street" }), scene("back")] });
  assert.deepEqual(silent, []);
});

test("lock permits a quiet single location but respects standalone continuity and creator limits", async () => {
  const { gate, lint } = await import("../scripts/session.mjs");
  const home = process.cwd();
  process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), "gate-")));
  const say = (text, atSec = 0, durationSec = 1.8) => ({ lineType: "narration", speakerId: "narrator", text, atSec, durationSec });
  const scene = (id, environmentId, lines, events = []) => ({ id, environmentId, durationSec: 4, perspective: "present", lines, sfx: [], events });
  try {
    fs.writeFileSync("series.json", JSON.stringify({ narration: "storyteller" }));
    const slow = { durationSec: 80, characters: [{ id: "Brueckner", name: "Herr Brückner" }], scenes: [
      scene("hook", "Door", [say("Wer laut ist, ist dran.")]),
      scene("vote", "Door", [say("Ihr habt gewählt.")], [{ type: "choice", atSec: 0, value: { winner: "right" } }]),
      scene("more", "Door", [say("Brückner wartet.")]),
      ...Array.from({ length: 17 }, (_, i) => scene(`s${i}`, i % 2 ? "Door" : "Hall", [say("Ja.")])),
    ] };
    const keys = gate(slow).map((e) => e.key);
    assert.ok(!keys.includes("runtime"), "a long story needs no runtime waiver by default");
    assert.ok(!lint(slow).some((w) => w.startsWith("runtime ")));
    assert.ok(keys.length && keys.every((key) => key === "standalone"));
    const quiet = { durationSec: 120, scenes: Array.from({ length: 3 }, (_, i) =>
      ({ ...scene(`s${i}`, "Door", i ? [say("Brückner wartet.", 3)] : []), durationSec: 40 })) };
    assert.deepEqual(gate(quiet), []);
    assert.deepEqual(lint(quiet), []);
    fs.writeFileSync("series.json", JSON.stringify({ format: "serial" }));
    assert.deepEqual(gate(slow), []);
    fs.writeFileSync("series.json", JSON.stringify({ narration: "storyteller", maxRuntimeSec: 45 }));
    assert.ok(gate(slow).some((e) => e.key === "runtime"), "honor the creator's explicit limit");
    fs.writeFileSync("series.json", JSON.stringify({ narration: "storyteller", maxRuntimeSec: 45, waivers: { runtime: "creator wants the longer cut" } }));
    assert.ok(!gate(slow).some((e) => e.key === "runtime"), "a creator waiver lifts the gate");
  } finally {
    process.chdir(home);
  }
});
