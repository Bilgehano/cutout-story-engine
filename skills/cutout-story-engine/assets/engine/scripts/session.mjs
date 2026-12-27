import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import Ajv from "ajv";
import dotenv from "dotenv";

import { direct, withIntro } from "./direct.mjs";
import { rehearse, requireRehearsal, styleNumber } from "./cpp3d.mjs";
import { isMain, shared, workspace } from "./workspace.mjs";
import { archiveScript, collectAssets, renderReceipt } from "./library.mjs";
const json = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const validate = new Ajv({ allErrors: true }).compile(json(new URL("./plan.schema.json", import.meta.url)));
const check = (ok, message) => { if (!ok) throw new Error(message); };
const planned = (ok, message) => check(ok, `${message} Complete /create first.`);
const frames = (seconds) => Math.round(seconds * 30);
const kinds = { character: ["characters", "characters"], environment: ["environments", "backgrounds"] };
export const DEFAULT_VOICE = { stability: 0.5, similarity_boost: 0.8 };
/** How far a single line may move from its speaker's baseline. Eleven v3 only has stability steps of 0.5. */
const DRIFT = { stability: 0.25, similarity_boost: 0.15 };
const ASSET_KEYS = {
  characters: ["id","component","name","role","design","voiceId","voiceSettings","poses","outfits","conditions","gestureIntensity"],
  environments: ["id","component","name","design","timeOfDayVariants","props"],
};
const LOCKED = ["component", "design", "voiceId", "voiceSettings"];
const pick = (value, keys) => Object.fromEntries(keys.filter((k) => value[k] !== undefined).map((k) => [k, value[k]]));
const saveBible = (bible) => fs.writeFileSync("story-bible.json", `${JSON.stringify(bible, null, 2)}\n`);
const assetFile = (folder, component) => series()?.look === "cpp3d"
  ? `cpp3d/${folder}/${component}.hpp` : `src/components/${folder}/${component}.tsx`;
/** Line endings are normalised so a Windows checkout does not count as a change. */
const fingerprint = (file) => createHash("sha256").update(fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n")).digest("hex");

/** Returning assets only need {id, source: "reuse"} in a plan; the rest comes from the story bible. */
export function expand(plan, bible) {
  const full = structuredClone(plan);
  for (const [collection] of Object.values(kinds)) {
    if (!Array.isArray(full?.[collection])) continue;
    full[collection] = full[collection].map((asset) => {
      const entry = asset?.source === "reuse" && bible[collection]?.find((item) => item.id === asset.id);
      return entry ? { ...pick(entry, ASSET_KEYS[collection]), ...asset } : asset;
    });
  }
  return full;
}

function setup() {
  const missing = [shared(".setup-complete"), "story-bible.json"].filter((p) => !fs.existsSync(p));
  const env = shared(".env");
  if (!fs.existsSync(env) || !dotenv.parse(fs.readFileSync(env)).ELEVENLABS_API_KEY?.trim()) missing.push(".env: ELEVENLABS_API_KEY");
  if (!["bin/rhubarb", "bin/rhubarb.exe"].some((p) => fs.existsSync(p))) missing.push("bin/rhubarb(.exe)");
  check(!missing.length, `Missing ${missing.join(", ")}. Run /setup first.`);
  // The host owns the live OAuth connection; /create rechecks it on every invocation.
  const receipt = fs.readFileSync(shared(".setup-complete"), "utf8");
  check(receipt.startsWith("elevenlabs-mcp:verified "), "Missing ElevenLabs MCP verification. Run /setup first.");
  return json("story-bible.json");
}

const series = () => (fs.existsSync("series.json") ? json("series.json") : null);
export const storyFormat = (s = series()) => s?.format ?? (s?.arc?.some((a) => a.beat) ? "serial" : "standalone");

/** Plan edits by path, so revisions need no throwaway scripts: scene, character and environment ids name array items. */
function editPlan(file, command, where, value) {
  check(where, `Usage: npm run session -- ${command} <path> ${command === "remove" ? "" : "<json value>"}`);
  const plan = json(file);
  const keys = where.split(".");
  const last = keys.pop();
  const step = (node, key) => (Array.isArray(node) && !/^\d+$/.test(key) ? node.find((x) => x?.id === key) : node?.[key]);
  const parent = keys.reduce((node, key) => {
    const next = step(node, key);
    check(next !== undefined, `No ${key} in ${where}.`);
    return next;
  }, plan);
  const index = Array.isArray(parent) ? (/^\d+$/.test(last) ? Number(last) : last === "+" ? parent.length : parent.findIndex((x) => x?.id === last)) : last;
  check(index !== -1, `No ${last} in ${where}.`);
  if (command === "remove") {
    check(step(parent, last) !== undefined, `No ${last} in ${where}.`);
    if (Array.isArray(parent)) parent.splice(index, 1); else delete parent[index];
  } else {
    let parsed;
    try { parsed = JSON.parse(value); } catch { parsed = value; }
    if (command === "insert") { check(Array.isArray(parent), "insert needs an array position"); parent.splice(index, 0, parsed); }
    else parent[index] = parsed;
  }
  if (Array.isArray(plan.scenes)) plan.durationSec = plan.scenes.reduce((n, s) => n + frames(s.durationSec ?? 0), 0) / 30;
  fs.writeFileSync(file, `${JSON.stringify(plan, null, 2)}\n`);
  return { edited: where, durationSec: plan.durationSec, next: "npm run session -- lock" };
}

function unique(values, name) {
  planned(new Set(values).size === values.length, `Duplicate ${name}.`);
}

export function validatePlan(raw, bible, number, storyScenes = raw.scenes) {
  const p = expand(raw, bible);
  planned(!bible.voiceModel || raw.modelId === bible.voiceModel, `This series is locked to ${bible.voiceModel}.`);
  if (!validate(p)) planned(false, new Ajv().errorsText(validate.errors, { separator: "; " }));
  planned(p.episodeNumber === number && p.narratorVoiceId === bible.narratorVoiceId, "Episode number or storyteller voice mismatch.");
  unique([p.narratorVoiceId, ...p.characters.map((c) => c.voiceId)], "voice assignment");
  for (const [collection] of Object.values(kinds)) {
    unique(p[collection].map((a) => a.id), `${collection} id`);
    unique(p[collection].map((a) => a.component.toLowerCase()), `${collection} component`);
    // Registries discover components by file name and are looked up by id, so the two must match.
    p[collection].forEach((a) => planned(a.component === a.id, `${a.id}: component must equal its id (${a.component}).`));
  }
  planned(!p.characters.some((c) => c.id === "narrator"), "Reserved narrator ID.");
  unique(p.scenes.map((s) => s.id), "scene id");
  if (p.screenplay) {
    // Compare against the written cut, before withIntro inserts reusable footage.
    const expected = p.screenplay.flatMap((beat) => beat.shots);
    for (let i = 0; i < Math.max(expected.length, storyScenes.length); i++) {
      const actual = storyScenes[i]?.id;
      planned(expected[i] === actual,
        `Screenplay shot ${i + 1}: expected ${expected[i] ?? "end"}, found ${actual ?? "end"}. Restore the missing action or reconcile the revised screenplay.`);
    }
  }
  planned(frames(p.durationSec) === p.scenes.reduce((n, s) => n + frames(s.durationSec), 0), "Scene lengths do not sum to the episode length.");
  const cast = new Map(p.characters.map((a) => [a.id, a]));
  for (const s of p.scenes) {
    const require = (ok, why) => planned(ok, `${s.id}: ${why}.`);
    require(p.environments.find((e) => e.id === s.environmentId)?.timeOfDayVariants.includes(s.timeOfDay), "unplanned environment or lighting");
    unique(s.characters.map((c) => c.characterId), `${s.id} placement`);
    s.characters.forEach((c) => {
      const asset = cast.get(c.characterId);
      require(asset?.poses.includes(c.pose), `unknown cast/pose ${c.characterId}/${c.pose}`);
      require(!c.outfit || asset.outfits?.includes(c.outfit), `undeclared outfit ${c.characterId}/${c.outfit}`);
      (c.conditions ?? []).forEach((x) => require(asset.conditions?.includes(x), `undeclared condition ${c.characterId}/${x}`));
    });
    for (const cue of [...s.lines, ...s.sfx, ...s.events]) {
      require(frames(cue.durationSec) > 0 && frames(cue.atSec + cue.durationSec) <= frames(s.durationSec), "cue outside the scene");
    }
    let end = 0;
    for (const line of s.lines) {
      require(!/[\[\]]/.test(line.text), "put performance tags in tags, not spoken text");
      const speaker = line.speakerId === "narrator" ? bible.narratorVoiceSettings : cast.get(line.speakerId)?.voiceSettings;
      const base = speaker ?? DEFAULT_VOICE;
      line.voiceSettings = { ...base, ...line.voiceSettings };
      for (const [key, limit] of Object.entries(DRIFT)) {
        const allowed = p.modelId === "eleven_v3" && key === "stability" ? 0.5 : limit;
        require(Math.abs(line.voiceSettings[key] - base[key]) <= allowed + 1e-9, `${line.speakerId} ${key} drifts more than ${allowed} from the baseline ${base[key]}`);
      }
      require(p.modelId !== "eleven_v3" || [0, 0.5, 1].includes(line.voiceSettings.stability), "v3 stability must be 0, 0.5 or 1");
      require(line.lineType === "narration" ? line.speakerId === "narrator" : cast.has(line.speakerId), "unknown speaker or wrong speech mode");
      require(frames(line.atSec) >= end, "speech slots must be chronological and non-overlapping");
      end = frames(line.atSec) + frames(line.durationSec);
    }
    for (const e of s.events) {
      if (["eyeLook","mood","jump","characterEnter","eyes","standUp","fall","walk","mouthAlong"].includes(e.type)) require(s.characters.some((c) => c.characterId === e.characterId), "event target not on screen");
      const within = (v, min, max) => typeof v === "number" && v >= min && v <= max;
      if (e.type === "walk") require(within(e.value, 0, 1), "walk needs a target x between 0 and 1");
      if (e.type === "camera") require(within(e.value?.x, 0, 1080) && within(e.value?.y, 0, 1920) && within(e.value?.zoom, 1, 6), "camera needs {x, y, zoom}");
      if (["counter","stamp","prop"].includes(e.type)) require(typeof e.value === "string" && e.value.trim() && e.value.length <= 30, `${e.type} needs its text (max 30 characters)`);
      if (["typewriter","numberPop","slam","timeCard"].includes(e.type)) require(typeof e.value === "string" && e.value.trim() && e.value.length <= 80, `${e.type} needs its text (max 80 characters)`);
      if (e.type === "particles") require(["confetti","coins","leaves"].includes(e.value), "particles is confetti, coins or leaves");
      if (["shake","punchZoom"].includes(e.type)) require(e.value === undefined || (typeof e.value === "number" && e.value > 0 && e.value <= (e.type === "shake" ? 20 : 4)), `${e.type} value is a number (shake px up to 20, punchZoom start scale up to 4)`);
      if (e.type === "choice") require(e.value && typeof e.value === "object" && ["left","right"].every((k) => typeof e.value[k] === "string" && e.value[k].trim()), "choice needs {left, right} texts (top, bottom, leftIcon, rightIcon optional)");
      if (e.type === "hud") require(e.value && typeof e.value === "object" && (p.hud ?? []).some((h) => h.key === e.value.key) && typeof e.value.value === "string" && e.value.value.trim() &&
        (e.value.bar === undefined || (typeof e.value.bar === "number" && e.value.bar >= 0 && e.value.bar <= 1)) &&
        (e.value.countdown === undefined || (Number.isInteger(e.value.countdown) && e.value.countdown > 0 && e.value.countdown <= 600)) &&
        (e.value.zeroAt === undefined || (e.value.countdown !== undefined && p.scenes.findIndex((x) => x.id === e.value.zeroAt) > p.scenes.indexOf(s))),
        "hud needs {key, value, bar?, countdown?, zeroAt?} with a key from the plan's hud; countdown is whole seconds (1-600) and zeroAt a later scene id");
      if (e.type === "compare") {
        const v = e.value;
        require(v && typeof v === "object" && v.conditions && typeof v.conditions === "object", "compare needs {conditions: {characterId: [conditions before]}, outfits?, left?, right?}");
        for (const [id, list] of Object.entries(v.conditions)) {
          require(s.characters.some((c) => c.characterId === id) && Array.isArray(list), `compare: ${id} is not on screen or has no condition list`);
          list.forEach((x) => require(cast.get(id)?.conditions?.includes(x), `undeclared condition ${id}/${x}`));
        }
        for (const [id, outfit] of Object.entries(v.outfits ?? {})) require(cast.get(id)?.outfits?.includes(outfit), `undeclared outfit ${id}/${outfit}`);
        for (const k of ["left", "right"]) require(v[k] === undefined || (typeof v[k] === "string" && v[k].length <= 20), `compare ${k} label is max 20 characters`);
      }
      if (e.type === "endCard") require(typeof e.value === "string" && e.value.trim(), "endCard needs its text");
      if (e.type === "title") require(typeof e.value === "string" && e.value.trim() && e.value.length <= 60, "title needs its text (max 60 characters)");
      const choices = { mood: ["neutral","happy","sad","angry","surprised","worried"], characterEnter: ["left","right"], doorState: ["closed","ajar","open"], eyes: ["open","closed"], eyeLook: ["center","left","right","up","down","phone"] };
      if (e.type in choices) {
        const unit = (v, min) => typeof v === "number" && v >= min && v <= 1;
        require(choices[e.type].includes(e.value) || (e.type === "doorState" && unit(e.value,0)) ||
          (e.type === "eyeLook" && unit(e.value?.x,-1) && unit(e.value?.y,-1)), `invalid ${e.type} target`);
      }
    }
  }
  return p;
}

function inventory(plan, bible, kind) {
  const [collection, folder] = kinds[kind];
  return plan[collection].filter((asset) => {
    const entry = bible[collection].find((item) => item.id === asset.id);
    const file = assetFile(folder, asset.component);
    planned(!bible[collection].some((item) => item.id !== asset.id && (item.component ?? item.id).toLowerCase() === asset.component.toLowerCase()), `${file} belongs to another asset.`);
    const exists = fs.existsSync(file);
    planned(asset.source !== "reuse" || (entry && exists), `Cannot reuse unavailable ${kind} ${asset.id}.`);
    if (!entry || entry.needsUpdate) return true;
    for (const key of LOCKED) {
      planned(entry[key] === undefined || asset[key] === undefined || isDeepStrictEqual(entry[key], asset[key]), `${kind} ${asset.id} conflicts with the registered ${key}.`);
    }
    if (kind === "character") {
      for (const key of ["poses", "outfits", "conditions"]) {
        const extra = (asset[key] ?? []).filter((v) => !(entry[key] ?? (key === "poses" ? asset[key] : [])).includes(v));
        check(!extra.length, `${asset.id} has no artwork for ${key}: ${extra.join(", ")}. To extend it on purpose: npm run session -- unlock ${asset.id}`);
      }
    }
    check(!exists || !entry.fingerprint || entry.fingerprint === fingerprint(file),
      `Locked artwork changed: ${file}. Restore the approved file, or accept a deliberate change with: npm run session -- unlock ${asset.id}`);
    return !exists;
  }).map((a) => a.id);
}

/**
 * Retention checks learned from finished episodes. They do not block a lock: /create fixes each one
 * or keeps it on purpose and says why. Times are scene-relative seconds.
 */
export function lint(p) {
  const warnings = [];
  const warn = (scene, why) => warnings.push(scene ? `${scene.id}: ${why}` : why);
  const [first] = p.scenes;
  const settings = series();
  if (settings?.intro?.scenes?.some((s) => s.id === first.id)) warn(first, "the series intro precedes the incident; check that a new viewer can follow it");
  if (settings?.hud?.length && !p.hud?.length) warn(null, "series.json has a hud but the plan has none; check continuity");
  // A numberPop sits in the caption band: while someone speaks, show numbers as a stamp instead.
  for (const s of p.scenes) for (const e of s.events.filter((x) => x.type === "numberPop")) {
    const end = e.atSec + (e.durationSec ?? 0.6);
    if (s.lines.some((l) => l.caption !== false && l.atSec < end && l.atSec + l.durationSec > e.atSec)) warn(s, "numberPop over a spoken line covers the captions; use a stamp for the number");
  }
  const extreme = /whisper|shout|scream|yell|cry|crying|sob|tearful|loud|hush/i;
  for (const s of p.scenes) for (const l of s.lines) {
    if ((l.intensity ?? 1) < 3 && (l.tags ?? []).some((t) => extreme.test(t))) warn(s, `"${l.text.slice(0, 30)}" has tags [${l.tags}] but intensity ${l.intensity ?? 1}; use everyday tags or set intensity 3 on purpose`);
  }
  for (const s of p.scenes) {
    const talking = s.lines.filter((l) => l.lineType === "dialogue");
    if (s.events.some((e) => e.type === "mouthAlong")) warn(s, "mouthAlong makes two mouths move at once; viewers read it as both talking");
    for (const [k, a] of talking.entries()) for (const b of talking.slice(k + 1)) if (b.atSec < a.atSec + a.durationSec - 0.05) warn(s, "two dialogue lines overlap");
  }
  p.scenes.forEach((s, i) => {
    const before = p.scenes[i - 1];
    if (before && before.perspective !== s.perspective && (s.transition ?? "cut") === "cut" && !before.exit) warn(s, "time jump without a transition (flash, blink, eyesClose/eyesOpen)");
    if (before && before.perspective !== s.perspective && !s.label && s.perspective === "memory") warn(s, "memory without a time label (for example 'Vor 3 Tagen')");
    const lines = [...s.lines].sort((a, b) => a.atSec - b.atSec);
    lines.slice(1).forEach((line, k) => {
      const end = lines[k].atSec + lines[k].durationSec;
      const filled = s.ambience || (s.music !== false && (p.music || settings?.music)) ||
        [...s.sfx, ...s.events].some((c) => c.atSec + c.durationSec > end && c.atSec < line.atSec);
      if (p.direction !== "authored" && line.atSec - end > 0.6 && !filled && !line.hold) warn(s, `unmarked pause before "${line.text.slice(0, 30)}"; set hold to keep it`);
    });
    for (const e of s.events.filter((x) => x.type === "camera")) {
      const { x, y, zoom } = e.value;
      const over = Math.max(540 / zoom - x, x - (1080 - 540 / zoom), 960 / zoom - y, y - (1920 - 960 / zoom)) * zoom;
      if (over > 40) warn(s, `camera at ${e.atSec}s shows ${Math.round(over)}px past the edge of the set`);
    }
  });
  return warnings;
}

/** Enforce the creator's runtime and continuity contract, not a reference video's editing style. */
export function gate(p) {
  const errors = [];
  const fail = (key, message) => errors.push({ key, message });
  const s = series() ?? {};
  const intro = new Set((s.intro?.scenes ?? []).map((x) => x.id));
  const story = p.scenes.filter((x) => !intro.has(x.id));
  if (s.maxRuntimeSec != null && p.durationSec > s.maxRuntimeSec) {
    fail("runtime", `runtime ${p.durationSec}s exceeds the creator's ${s.maxRuntimeSec}s limit (series.json maxRuntimeSec)`);
  }
  // Standalone videos (series.json format "standalone"; the default unless an older series.json has an arc) never lean on earlier videos.
  if (storyFormat(s) === "standalone") {
    const lines = story.flatMap((x) => x.lines);
    const said = [...lines.map((l) => l.text), ...p.scenes.flatMap((x) => x.events.filter((e) => ["endCard", "title", "stamp", "slam"].includes(e.type) && typeof e.value === "string").map((e) => e.value))];
    const recap = said.find((t) => /\b(folge|episode|teil|part|bölüm)\s*\d|letzte[nr]? (folge|mal)|ihr habt (gewählt|entschieden)|last (episode|time)|you (voted|chose)|geçen bölüm|seçtiniz/i.test(t));
    if (recap) fail("standalone", `"${recap}" refers to another video; a standalone video never mentions episodes, earlier votes or a next part`);
    for (const x of p.scenes) for (const e of x.events) if (e.type === "choice" && e.value?.winner) fail("standalone", `${x.id}: a vote result card needs series.json format "serial"`);
  }
  const waived = s.waivers ?? {};
  return errors.filter((e) => !waived[e.key]);
}

/** Registers finished assets in the story bible and fingerprints their artwork. */
function approve(plan, bible, kind) {
  const [collection, folder] = kinds[kind];
  for (const asset of plan[collection]) {
    const file = assetFile(folder, asset.component);
    check(fs.existsSync(file), `Missing ${kind}: ${asset.id}. Run /${kind} first.`);
    const index = bible[collection].findIndex((item) => item.id === asset.id);
    const old = bible[collection][index];
    const fresh = pick(asset, ASSET_KEYS[collection]);
    const entry = !old || old.needsUpdate ? { ...old, ...fresh } : { ...fresh, ...old };
    if (kind === "character") entry.voiceSettings ??= { ...DEFAULT_VOICE };
    if (!old || old.needsUpdate || !old.fingerprint) entry.fingerprint = fingerprint(file);
    delete entry.needsUpdate;
    if (old) bible[collection][index] = entry;
    else bible[collection].push(entry);
  }
  saveBible(bible);
}

function unlock(bible, id) {
  const found = Object.values(kinds).flatMap(([collection]) => bible[collection]).filter((item) => item.id === id);
  check(found.length, `Unknown asset ${id}.`);
  found.forEach((item) => { item.needsUpdate = true; delete item.fingerprint; });
  saveBible(bible);
  return { unlocked: id };
}

function referenceImages(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return referenceImages(file);
    return entry.isFile() && /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(entry.name) ? [file] : [];
  });
}

/** Small continuity digest, so planning does not have to read old plans or components. */
function summary(bible, numbers) {
  const recent = numbers.sort((a, b) => a - b).slice(-3).flatMap((n) => {
    const file = `sessions/episode-${n}/plan.json`;
    if (!fs.existsSync(file)) return [];
    const { title, summary: story, ending } = json(file);
    const approved = bible.episodes.some((e) => e.episodeNumber === n);
    return [{ episodeNumber: n, approved, title, summary: story, ending }];
  });
  return {
    series: series(),
    voiceModel: bible.voiceModel,
    referenceImages: fs.existsSync("refs") ? referenceImages("refs").sort() : [],
    narratorVoiceId: bible.narratorVoiceId,
    characters: bible.characters.map((c) => pick(c, ["id","name","role","poses","outfits","conditions"])),
    environments: bible.environments.map((e) => pick(e, ["id","name","timeOfDayVariants","props"])),
    recent,
  };
}

export function session(command, arg) {
  const bible = setup();
  const studio = workspace();
  check(!fs.existsSync("../.studio.json") || path.basename(process.cwd()) !== ".engine" || command === "summary",
    "Choose a Studio project before working on an episode.");
  if (studio) {
    const current = series();
    check(current?.look === studio.look && current.format === studio.format, "Series format does not match the Studio section. Open the correct project.");
  }
  if (command === "unlock") return unlock(bible, arg);
  const numbers = fs.existsSync("sessions") ? fs.readdirSync("sessions", {withFileTypes:true})
    .filter((d) => d.isDirectory() && /^episode-[1-9]\d*$/.test(d.name)).map((d) => Number(d.name.slice(8))) : [];
  if (command === "summary") return summary(bible, numbers);
  const latest = Math.max(0, ...numbers);
  if (command === "new") {
    check(studio?.format !== "standalone" || (!latest && !bible.episodes.length), "One standalone per folder. Create another Studio project or revise this episode.");
    const number = Math.max(latest, ...bible.episodes.map((e) => e.episodeNumber)) + 1;
    const dir = `sessions/episode-${number}`;
    fs.mkdirSync("sessions", {recursive:true});
    fs.mkdirSync(dir);
    return { dir, episodeNumber: number };
  }
  const dir = `sessions/episode-${latest}`;
  const file = `${dir}/plan.json`;
  planned(latest && fs.existsSync(file), `Missing active episode plan (${file}).`);
  if (["set", "remove", "insert"].includes(command)) return editPlan(file, command, arg, process.argv[4]);
  const raw = fs.readFileSync(file, "utf8");
  let parsed;
  try { parsed = JSON.parse(raw); } catch (e) { planned(false, `${file}: ${e.message}`); }
  const style = styleNumber(series());
  const plan = direct(validatePlan(withIntro(parsed, series()), bible, latest, parsed.scenes), { native: Boolean(style) });
  if (style) unique(plan.scenes.map((s) => s.id.toLowerCase()), "C++ shot file name");
  const hash = createHash("sha256").update(raw).update(style ? `code-to-video-cpp:${style}` : "").digest("hex");
  const marked = (stage) => fs.existsSync(`${dir}/${stage}.lock`) && fs.readFileSync(`${dir}/${stage}.lock`, "utf8") === hash;
  const mark = (stage) => fs.writeFileSync(`${dir}/${stage}.lock`, hash);
  if (command !== "lock") planned(marked("create"), "No completed /create for this version of the active plan.");
  // Assets whose approved artwork is untouched keep their QA from earlier plans; only new or unlocked ones need a fresh receipt.
  const settled = (kind) => {
    const [collection, folder] = kinds[kind];
    return plan[collection].every((asset) => {
      const entry = bible[collection].find((item) => item.id === asset.id);
      const file = assetFile(folder, asset.component);
      return entry && !entry.needsUpdate && entry.fingerprint && fs.existsSync(file) && entry.fingerprint === fingerprint(file);
    });
  };
  const scan = () => Object.fromEntries(Object.keys(kinds).map((kind) => [kind, inventory(plan, bible, kind)]));
  let missing = scan();
  const out = `out/episode-${latest}`;
  const output = `${out}/episode_${latest}.mp4`;
  const receiptFile = `${dir}/render.json`;
  const currentReceipt = () => {
    if (![receiptFile, output, `${dir}/episode.json`].every((file) => fs.existsSync(file))) return null;
    const receipt = json(receiptFile);
    return isDeepStrictEqual(receipt, renderReceipt(dir, output, plan)) ? receipt : null;
  };
  const nextStep = () => {
    if (![`${dir}/render.started`, receiptFile, output, `${out}/episode_${latest}.raw.mp4`].some((file) => fs.existsSync(file))) return "video";
    if (missing.character.length || missing.environment.length || !currentReceipt()) return "check-attempt";
    const entry = bible.episodes.find((e) => e.episodeNumber === latest);
    if (entry?.acceptedReceipt !== fingerprint(receiptFile)) return "review";
    const present = (file) => fs.existsSync(file) && fs.statSync(file).size > 0;
    if (!entry.script || !present(path.join(studio.engine, entry.script))) return "archive";
    const rendered = fs.statSync(output).mtimeMs;
    const ready = [`${out}/share.md`, `${out}/cover.png`].every((file) => present(file) && fs.statSync(file).mtimeMs >= rendered);
    return ready && present(`${dir}/results.json`) ? "await-results" : "share";
  };
  if (command === "lock") {
    planned(plan.direction !== "authored" || plan.screenplay || marked("create"),
      "Map the full screenplay to its shots before locking an authored plan.");
    const errors = gate(plan);
    planned(!errors.length, `Plan gates failed:\n- ${errors.map((e) => `[${e.key}] ${e.message}`).join("\n- ")}\nFix the plan; only the creator can waive a gate in series.json waivers.`);
    // Pin the voice model once so later episodes cannot silently change how the cast sounds.
    bible.voiceModel ??= plan.modelId;
    bible.narratorVoiceSettings ??= { ...DEFAULT_VOICE };
    saveBible(bible);
    mark("create");
  } else if (command === "preview-3d") {
    rehearse(dir, plan, style, arg, Number(process.argv[4] ?? 0));
  } else if (command?.startsWith("finish-")) {
    const kind = command.slice(7);
    check(Object.hasOwn(kinds, kind), `Unknown stage ${kind}.`);
    approve(plan, bible, kind);
    missing = scan();
    mark(kind);
  } else if (command === "video" || command === "accept") {
    for (const kind of Object.keys(kinds)) {
      check(!missing[kind].length, `Missing ${kind}: ${missing[kind].join(", ")}. Resume /video to build assets.`);
      check(marked(kind) || settled(kind), `Resume /video: ${kind} QA is incomplete for this plan.`);
    }
    if (style) requireRehearsal(dir, plan, style);
    if (command === "accept") {
      check(studio, "Use /review for legacy projects. Studio acceptance requires a Studio project.");
      const receipt = currentReceipt();
      check(receipt, "No matching completed render for this plan. Review the current export first.");
      const episode = json(`${dir}/episode.json`);
      const script = archiveScript(studio, plan, episode, receipt);
      const assets = collectAssets(studio, episode, dir);
      const entry = { episodeNumber: latest, title: plan.title, languageCode: plan.languageCode, summary: plan.summary,
        acceptedReceipt: fingerprint(receiptFile), script: script.file,
        cliffhanger: plan.ending, characters: plan.characters.map((a) => a.id), environments: plan.environments.map((a) => a.id),
        durationSec: episode.totalDurationInFrames / episode.fps, renderedAt: fs.statSync(output).mtime.toISOString() };
      const index = bible.episodes.findIndex((e) => e.episodeNumber === latest);
      if (index < 0) bible.episodes.push(entry);
      else Object.assign(bible.episodes[index], entry);
      saveBible(bible);
      return { dir, accepted: latest, assets, script };
    }
  } else check(command === "status", `Unknown session command: ${command}`);
  return { dir, plan, bible, missing,
    ...(command === "status" ? { gates: gate(plan) } : {}),
    ...(command === "status" && studio ? { next: nextStep() } : {}),
    ...(["lock", "status"].includes(command) ? { warnings: lint(plan) } : {}) };
}

if (isMain(import.meta.url)) {
  try {
    const {plan, bible, ...result} = session(process.argv[2] ?? "status", process.argv[3]);
    console.log(JSON.stringify(result));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
