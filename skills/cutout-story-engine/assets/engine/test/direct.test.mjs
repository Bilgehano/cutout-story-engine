import assert from "node:assert/strict";
import test from "node:test";
import { AUTO_SFX, WHOOSH, direct, faceShot, withIntro } from "../scripts/direct.mjs";
import { continuousTakes, effectVolume, fitScene } from "../scripts/performance.mjs";

test("authored cuts keep their framing, event sounds and silence across locations", () => {
  const door = scene("door", { environmentId: "Hall", events: [
    { type: "title", atSec: 0, durationSec: 1, value: "Listen" },
    { type: "doorState", atSec: 2, durationSec: 1, value: "ajar", sfx: { prompt: "hinge" } },
  ] });
  const draft = plan([scene("room"), door]);
  const shot = direct({ ...draft, direction: "authored" }).scenes[1];
  assert.equal(shot.transition, "cut");
  assert.deepEqual(shot.events.map((e) => e.type), ["title", "doorState"]);
  assert.deepEqual(shot.sfx, [{ prompt: "hinge", atSec: 2, durationSec: 1 }]);
  assert.deepEqual(direct({ ...draft, autoSfx: false }).scenes[1].sfx, shot.sfx);
  door.events[1].atSec = 3.8;
  door.events[1].durationSec = 0.2;
  assert.throws(() => direct({ ...draft, direction: "authored" }), /doorState sound/);
});

test("authored timing preserves short takes and reactions, moving later cues only for overflow", () => {
  const shot = scene("wait", { durationSec: 10, lines: [line("A", 1, 2), line("B", 6, 2)],
    events: [{ type: "mood", atSec: 5, durationSec: 0.5 }], sfx: [{ atSec: 5, durationSec: 0.5 }] });
  assert.deepEqual(fitScene(shot, [0.5, 0.5], [], { authored: true }), shot);
  const longer = fitScene(shot, [3, 1], [], { authored: true });
  assert.ok(longer.durationSec > 11);
  assert.equal(longer.events[0].atSec, longer.sfx[0].atSec);
  assert.equal(longer.lines[1].atSec - longer.events[0].atSec, 1);
  shot.lines.forEach((l) => { l.hold = true; });
  shot.holdEnd = true;
  assert.deepEqual(fitScene(shot, [0.5, 0.5]), shot);
});

test("a continuous v3 performance never joins across a cue, pause or delivery change", () => {
  const a = line("A", 0);
  const b = { ...line("A", 1), text: "Warte." };
  const shot = scene("a", { lines: [a, b] });
  assert.deepEqual(continuousTakes(shot), [{ ...a, text: "Hallo. Warte.", durationSec: 2 }]);
  assert.equal(a.text, "Hallo.");
  for (const change of [{ hold: true }, { speakerId: "B" }, { space: "door" }, { atSec: 1.1 },
    { tags: ["afraid"] }, { lineType: "thought" }, { intent: "plead" }, { tempo: 1.1 }]) {
    assert.equal(continuousTakes({ ...shot, lines: [a, { ...b, ...change }] }).length, 2);
  }
  assert.deepEqual(continuousTakes({ ...shot, events: [{ atSec: 1 }] }), shot.lines);
});

test("effect gain follows the fitted speech interval unless explicitly mixed", () => {
  const voice = [{ startFrame: 20, durationInFrames: 30 }];
  const cue = { startFrame: 10, durationInFrames: 11 };
  assert.ok(effectVolume(cue, voice) < effectVolume({ ...cue, durationInFrames: 10 }, voice));
  assert.equal(effectVolume({ ...cue, volume: 0 }, voice), 0);
  assert.equal(effectVolume({ ...cue, volume: 0.7 }, voice), 0.7);
});

const scene = (id, o = {}) => ({ id, durationSec: 4, environmentId: "Room", timeOfDay: "day", perspective: "present", transition: "cut",
  ambience: null, characters: [], lines: [], sfx: [], events: [], beats: ["x"], turn: "x", ...o });
const line = (speakerId, atSec, durationSec = 1) => ({ lineType: "dialogue", speakerId, text: "Hallo.", atSec, durationSec, intent: "x", tags: ["calm"] });
const plan = (scenes) => ({ scenes, characters: [], environments: [], durationSec: 0 });

test("a new set gets a whip with a whoosh, a time label gets a flash, hardCut stays a cut", () => {
  const out = direct(plan([scene("a"), scene("b", { environmentId: "Street" }), scene("c", { label: "Später" }), scene("d", { environmentId: "Car", transition: "hardCut" })]));
  assert.equal(out.scenes[0].transition, "cut");
  assert.equal(out.scenes[1].transition, "whip");
  assert.equal(out.scenes[1].sfx[0].prompt, WHOOSH);
  assert.equal(out.scenes[2].transition, "flash");
  assert.equal(out.scenes[3].transition, "cut");
  assert.equal(out.scenes[3].sfx.length, 0);
});

test("the camera glides to each new speaker unless the scene plans its own camera", () => {
  const cast = [{ characterId: "A", pose: "sitting_desk", x: 0.3, flip: false }, { characterId: "B", pose: "standing", x: 0.7, flip: false }];
  const out = direct(plan([scene("a", { characters: cast, lines: [line("A", 0.2), line("B", 1.4), line("B", 2.5)] })]));
  const cams = out.scenes[0].events.filter((e) => e.type === "camera");
  assert.equal(cams.length, 2);
  assert.deepEqual(cams[1].value, faceShot(cast[1]));
  const manual = direct(plan([scene("a", { characters: cast, lines: [line("A", 0.2)], events: [{ type: "camera", atSec: 0, durationSec: 1, value: { x: 540, y: 960, zoom: 1 } }] })]));
  assert.equal(manual.scenes[0].events.length, 1);
  const shot = faceShot({ x: 1, pose: "standing" });
  assert.ok(shot.x <= 1080 - 540 / shot.zoom);
});

test("an event sound starts with its event and moves with it when the scene is fitted", () => {
  const s = scene("a", { lines: [line("A", 0, 1)], events: [{ type: "prop", atSec: 1.5, durationSec: 2, value: "write", sfx: { prompt: "pencil", volume: 0.6 } }] });
  const out = direct(plan([s])).scenes[0];
  assert.deepEqual(out.sfx, [{ prompt: "pencil", atSec: 1.5, durationSec: 2, volume: 0.6 }]);
  assert.equal(out.events[0].sfx, undefined);
  const fitted = fitScene(out, [1.8]);
  assert.equal(fitted.sfx[0].atSec, fitted.events[0].atSec);
});

test("an event planned to the scene end keeps running to the fitted end", () => {
  const s = scene("a", { lines: [line("A", 0, 1)], events: [{ type: "prop", atSec: 0.2, durationSec: 3.6, value: "write" }] });
  const fitted = fitScene(s, [2]);
  const e = fitted.events[0];
  assert.ok(Math.abs(e.atSec + e.durationSec - fitted.durationSec) < 1e-6);
});

test("the series intro follows the hook once, adds its assets and can be skipped", () => {
  const series = { intro: { scenes: [scene("intro1", { environmentId: "Dark", characters: [{ characterId: "Hero", pose: "standing", x: 0.5, flip: false }] })] } };
  const out = withIntro(plan([scene("a")]), series);
  assert.deepEqual(out.scenes.map((s) => s.id), ["a", "intro1"]);
  assert.deepEqual(withIntro({ ...plan([scene("a")]), introAfter: "start" }, series).scenes.map((s) => s.id), ["intro1", "a"]);
  assert.deepEqual(out.environments, [{ id: "Dark", source: "reuse" }]);
  assert.deepEqual(out.characters, [{ id: "Hero", source: "reuse" }]);
  assert.equal(out.durationSec, 8);
  assert.equal(withIntro(out, series).scenes.length, 2);
  assert.equal(withIntro({ ...plan([scene("a")]), intro: false }, series).scenes.length, 1);
});

test("the intro can follow the hook, and a shot without camera moves still drifts", () => {
  const series = { intro: { scenes: [scene("intro1")] } };
  const out = withIntro({ ...plan([scene("hook"), scene("a")]), introAfter: "hook" }, series);
  assert.deepEqual(out.scenes.map((s) => s.id), ["hook", "intro1", "a"]);
  assert.throws(() => withIntro({ ...plan([scene("a")]), introAfter: "nope" }, series));
  const drift = direct(plan([scene("a")])).scenes[0].events.find((e) => e.type === "camera");
  assert.equal(drift.durationSec, 4);
  assert.ok(drift.value.zoom > 1);
  const card = direct(plan([scene("a", { events: [{ type: "timeCard", atSec: 0, durationSec: 1, value: "Später" }] })])).scenes[0];
  assert.ok(!card.events.some((e) => e.type === "camera"));
});

test("a tightened scene ends with its last line even when a prop is held to the end", () => {
  const s = scene("a", { durationSec: 5, lines: [line("A", 0.5, 3)], events: [{ type: "prop", atSec: 0, durationSec: 5, value: "news" }] });
  const fitted = fitScene(s, [1.5]);
  assert.ok(fitted.durationSec < 4);
  assert.equal(fitted.events[0].durationSec, fitted.durationSec);
});

test("every cut and every pop gets its sound unless a sound is planned there or it is switched off", () => {
  const s = scene("b", { transition: "flash", events: [
    { type: "title", atSec: 0.5, durationSec: 1, value: "Hi" },
    { type: "hud", atSec: 2, durationSec: 1, value: {} },
    { type: "slam", atSec: 3, durationSec: 0.5, value: "X", sfx: false },
    { type: "stamp", atSec: 1, durationSec: 1, value: "Y", sfx: { prompt: "own" } },
  ] });
  const out = direct(plan([scene("a"), s])).scenes[1];
  const prompts = out.sfx.map((x) => `${x.atSec}:${x.prompt}`);
  assert.ok(prompts.includes(`0:${AUTO_SFX.flash.prompt}`));
  assert.ok(prompts.includes(`0.5:${AUTO_SFX.pop.prompt}`));
  assert.ok(prompts.includes(`2:${AUTO_SFX.ding.prompt}`));
  assert.ok(prompts.includes("1:own") && !prompts.includes(`1:${AUTO_SFX.pop.prompt}`));
  assert.ok(!prompts.some((x) => x.startsWith("3:")));
  assert.ok(out.events.every((e) => e.sfx === undefined));
  const off = direct({ ...plan([scene("a"), scene("b", { transition: "flash" })]), autoSfx: false });
  assert.equal(off.scenes[1].sfx.length, 0);
  assert.equal(direct(plan([scene("a")])).scenes[0].sfx.length, 0, "the first scene has no cut sound");
});

test("a plan can shorten the hold after the last line for a fast montage", () => {
  const s = { id: "m", durationSec: 3, lines: [{ lineType: "thought", speakerId: "A", text: "Ja.", atSec: 0.1, durationSec: 1 }], sfx: [], events: [] };
  assert.equal(fitScene(s, [1]).durationSec, Math.round((1.1 + 0.35) * 30) / 30);
  assert.equal(fitScene(s, [1], [], { tail: 0.1 }).durationSec, Math.round((1.1 + 0.1) * 30) / 30);
});

test("an end card keeps its planned length when the scene tightens", () => {
  const s = { id: "end", durationSec: 3.6, lines: [{ lineType: "thought", speakerId: "A", text: "Danke.", atSec: 0.2, durationSec: 1.4 }], sfx: [],
    events: [{ type: "title", atSec: 0.2, durationSec: 3.4, value: "x" }, { type: "endCard", atSec: 1.8, durationSec: 1.8, value: "ENDE." }] };
  const fitted = fitScene(s, [1], [], { tail: 0.1 });
  const card = fitted.events.find((e) => e.type === "endCard");
  assert.ok(card.durationSec >= 1.8 - 1e-6, `end card shown ${card.durationSec}s`);
  assert.ok(fitted.durationSec >= card.atSec + card.durationSec - 1e-6);
});
