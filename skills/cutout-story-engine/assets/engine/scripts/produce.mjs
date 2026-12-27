#!/usr/bin/env node
/**
 * produce.mjs - Episode production pipeline.
 *
 *   locked session plan -> ElevenLabs TTS / ambience / SFX / music bed (cached by SHA-256)
 *                     -> ffmpeg + Rhubarb Lip Sync (ONLY for "dialogue" lines)
 *                     -> ffprobe durations -> src/data/episode.json
 *                     -> Remotion (SVG) or Code to Video (C++) -> out/episode-<n>/episode_<n>.mp4
 *                        (the previous render moves to out/episode-<n>/revisions/)
 *
 * Usage: node scripts/produce.mjs [--no-render] [--keep-timing] [--approve-rerender] [--approve-audio]
 *
 * Timing is fitted to the recorded speech: a line longer than its slot pushes everything after it
 * (and the scene end) later, and a slot with more than FIT_SLACK seconds of trailing silence is
 * tightened, pulling later cues earlier. The plan stays as written; sessions/episode-N/timing.json
 * lists every change. --keep-timing renders the planned timing as is and fails on an overflow.
 */
import crypto from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { session } from "./session.mjs";
import { printFilm, checkTools } from "./cpp3d.mjs";
import { exportEpisode, projectRoot, shared, workspace } from "./workspace.mjs";
import { renderReceipt, reuseSound } from "./library.mjs";
import { speechRequest, captionCues, captionChunks, continuousTakes, effectVolume, fitScene } from "./performance.mjs";
import { auditVideo, report as auditReport, lufs } from "./audit.mjs";

const ROOT = projectRoot();
process.chdir(ROOT);
dotenv.config({ path: shared(".env", ROOT), quiet: true });
const studio = workspace();

const FPS = 30;
const WIDTH = 1080;
const HEIGHT = 1920;
const API = "https://api.elevenlabs.io/v1";
const IS_WINDOWS = process.platform === "win32";

const stats = { ttsNew: 0, ttsCached: 0, sfxNew: 0, sfxCached: 0, ambNew: 0, ambCached: 0, musicNew: 0, musicCached: 0, chars: 0 };
/** Integrated loudness of the finished episode; TikTok, Reels and Shorts play back around -14 LUFS. */
const LOUDNESS = -14;
const warnings = [];

const log = (message) => console.log(`[produce] ${message}`);
const warn = (message) => {
  warnings.push(message);
  console.warn(`[produce] WARNING: ${message}`);
};
const fail = (message) => {
  throw new Error(message);
};

const sha256 = (value) =>
  crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function elevenPost(endpoint, body, label) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const response = await fetch(`${API}${endpoint}`, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: endpoint.endsWith("/with-timestamps") ? "application/json" : "audio/mpeg",
      },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      return Buffer.from(await response.arrayBuffer());
    }
    const detail = await response.text();
    lastError = Object.assign(
      new Error(`${label} failed (HTTP ${response.status}): ${detail}`),
      { status: response.status },
    );
    // Only a rejected rate-limited request is safe to retry; a failed POST may already have been billed.
    const retryable = response.status === 429;
    if (!retryable || attempt === 4) {
      break;
    }
    const waitMs = 1500 * 2 ** (attempt - 1);
    log(`${label}: HTTP ${response.status}, retrying in ${waitMs}ms...`);
    await sleep(waitMs);
  }
  throw lastError;
}

let allowNewAudio = false;
class AudioApprovalRequired extends Error {}

async function cachedAudio(dir, hash, generate) {
  const file = path.join("public", dir, `${hash}.mp3`);
  if (studio && dir === "sfx" && !fs.existsSync(file)) reuseSound(studio, hash, file);
  if (fs.existsSync(file) && fs.statSync(file).size > 0) {
    return { file, publicPath: `${dir}/${hash}.mp3`, cached: true };
  }
  if (!allowNewAudio) {
    throw new AudioApprovalRequired(`Uncached ${dir} for an existing production. Ask the creator before spending ElevenLabs credits (--approve-audio).`);
  }
  fs.writeFileSync(file, await generate());
  return { file, publicPath: `${dir}/${hash}.mp3`, cached: false };
}

/**
 * Generated sounds arrive at wildly different levels (a phone buzz near -3 LUFS, a kitchen bed near -41),
 * so a cue's `volume` only means something once the file is levelled. Writes `<hash>.lv<target>.mp3`
 * next to the cached original (which stays untouched) and returns its public path.
 */
const LEVEL = { speech: -17, sfx: -16, ambience: -18 };
function leveled(publicPath, target) {
  const out = publicPath.replace(/\.mp3$/, `.lv${Math.abs(target)}.mp3`);
  const file = path.join("public", out);
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return out;
  const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", path.join("public", publicPath),
    "-af", `loudnorm=I=${target}:TP=-1.5:LRA=11`, "-ar", "44100", "-b:a", "192k", file], { encoding: "utf8" });
  if (run.status !== 0 || !fs.existsSync(file)) {
    log(`WARNING: could not level ${publicPath}; using it as recorded.`);
    return publicPath;
  }
  return out;
}

async function synthesizeSpeech(lines, index, voiceId, modelId, languageCode) {
  const line = lines[index];
  const request = speechRequest(lines, index, voiceId, modelId, languageCode);
  const hash = sha256({kind:"aligned-tts", ...request});
  const cueFile = path.join("public", "audio", `${hash}.json`);
  const result = await cachedAudio("audio", hash, async () => {
    const endpoint = `/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps`;
    const { audio_base64, alignment } = JSON.parse((await elevenPost(endpoint, request.body, "Directed speech")).toString());
    if (!audio_base64) fail("ElevenLabs returned no speech audio.");
    fs.writeFileSync(cueFile, JSON.stringify(captionCues(alignment, line.text)));
    return Buffer.from(audio_base64, "base64");
  });
  if (result.cached) {
    stats.ttsCached++;
  } else {
    stats.ttsNew++;
    stats.chars += request.body.text.length;
  }
  if (!fs.existsSync(cueFile)) fail(`Missing speech alignment ${cueFile}; restore the cache pair before rendering.`);
  const captions = JSON.parse(fs.readFileSync(cueFile, "utf8"));
  return spaced(tempoed({ ...result, hash, captions }, speechTempo(lines[index])), lines[index].space);
}

/**
 * A voice heard through something: `space: "wall"` (muffled, bass-heavy, through plaster) or `"door"`
 * (thin, boxy, through a wooden door). Filtered after the tempo change into `<file>.<space>.mp3`; no new credits.
 */
const SPACES = {
  wall: "highpass=f=120,lowpass=f=1400,aecho=0.8:0.5:22:0.25,volume=1.1",
  door: "highpass=f=260,lowpass=f=3000,aecho=0.8:0.45:30:0.18,volume=1.2",
  // Deep, distorted monster voice: pitched down (length kept), some grit and a dark room tail.
  monster: "asetrate=44100*0.72,aresample=44100,atempo=1.3889,highpass=f=60,lowpass=f=3800,acrusher=bits=12:mix=0.25,aecho=0.8:0.6:45|90:0.35|0.2,volume=1.5",
  doorMonster: "asetrate=44100*0.72,aresample=44100,atempo=1.3889,highpass=f=120,lowpass=f=2600,acrusher=bits=12:mix=0.25,aecho=0.8:0.6:30|80:0.35|0.2,volume=1.5",
};
const SERIES = fs.existsSync("series.json") ? JSON.parse(fs.readFileSync("series.json", "utf8")) : {};
function spaced(take, space) {
  if (!space || !SPACES[space]) return take;
  const publicPath = take.publicPath.replace(/\.mp3$/, `.${space}.mp3`);
  const file = path.join("public", publicPath);
  if (!(fs.existsSync(file) && fs.statSync(file).size > 0)) {
    const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", take.file,
      "-af", SPACES[space], "-ar", "44100", "-b:a", "192k", file], { encoding: "utf8" });
    if (run.status !== 0 || !fs.existsSync(file)) {
      log(`WARNING: could not apply the ${space} filter to ${take.publicPath}; using it dry.`);
      return take;
    }
  }
  return { ...take, file, publicPath, hash: `${take.hash}.${space}` };
}

/** The plan's speechTempo (default 1), unless a line sets its own. */
let planTempo = 1;
const speechTempo = (line) => line.tempo ?? planTempo;

/**
 * eleven_v3/v4 ignore voice_settings.speed, so a faster delivery is made afterwards: ffmpeg atempo keeps the
 * pitch, writes `<hash>.t<tempo*100>.mp3` next to the untouched original (no new credits on a tempo change)
 * and scales the caption times. Lip sync and levelling then run on the faster take.
 */
function tempoed(take, tempo) {
  if (!tempo || Math.abs(tempo - 1) < 0.005) return take;
  const tag = `t${Math.round(tempo * 100)}`;
  const publicPath = take.publicPath.replace(/\.mp3$/, `.${tag}.mp3`);
  const file = path.join("public", publicPath);
  if (!(fs.existsSync(file) && fs.statSync(file).size > 0)) {
    const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", take.file,
      "-af", `atempo=${tempo}`, "-ar", "44100", "-b:a", "192k", file], { encoding: "utf8" });
    if (run.status !== 0 || !fs.existsSync(file)) {
      log(`WARNING: could not change the tempo of ${take.publicPath}; using it as recorded.`);
      return take;
    }
  }
  const captions = take.captions.map((c) => ({ ...c, start: c.start / tempo, end: c.end / tempo }));
  return { ...take, file, publicPath, hash: `${take.hash}.${tag}`, captions };
}

async function generateAmbience(prompt) {
  const hash = sha256({ kind: "ambience", prompt, duration: 10, loop: true });
  const result = await cachedAudio("ambience", hash, () =>
    elevenPost(
      "/sound-generation",
      { text: prompt, duration_seconds: 10, loop: true, prompt_influence: 0.4 },
      "Ambience generation",
    ),
  );
  result.cached ? stats.ambCached++ : stats.ambNew++;
  return result;
}

async function generateSfx(prompt, durationSec) {
  const hash = sha256({ kind: "sfx", prompt, durationSec });
  const result = await cachedAudio("sfx", hash, () =>
    elevenPost(
      "/sound-generation",
      { text: prompt, duration_seconds: durationSec, prompt_influence: 0.5 },
      "Sound effect generation",
    ),
  );
  result.cached ? stats.sfxCached++ : stats.sfxNew++;
  return result;
}

/**
 * The music bed: a track in public/ (`file`) or an instrumental generated from `prompt` with ElevenLabs
 * Music. Generated lengths round up to 10s steps, so a re-fitted episode usually reuses the cached track.
 */
/**
 * Music level follows loudness, not a fixed factor: a bed at volume 0.22 ducked by 0.4 sat about 20 dB under the
 * narrator and nobody heard a beat. The bed is set `gapDb` (default 10) under the speech between lines and
 * `underDb` (default 16) under it while anyone speaks, measured from the files. `fixedLevel: true` keeps volume/duck.
 */
function bedLevel(spec, file, speechLufs) {
  const fixed = { file, volume: spec.volume ?? 0.35, duck: spec.duck ?? 0.55 };
  if (spec.fixedLevel || !Number.isFinite(speechLufs)) return fixed;
  const bed = lufs(path.join("public", file));
  if (!Number.isFinite(bed)) return fixed;
  const gap = spec.gapDb ?? 10;
  const under = spec.underDb ?? 16;
  const volume = Math.min(1, Math.max(0.03, 10 ** ((speechLufs - gap - bed) / 20)));
  const duck = Math.min(1, 10 ** (-(under - gap) / 20));
  log(`Music bed ${file}: ${bed.toFixed(1)} LUFS, speech ${speechLufs.toFixed(1)} LUFS -> volume ${volume.toFixed(2)}, duck ${duck.toFixed(2)} (${gap} dB under the voice between lines, ${under} dB while speaking).`);
  return { file, volume: Math.round(volume * 1000) / 1000, duck: Math.round(duck * 1000) / 1000 };
}

async function musicBed(spec, seconds, speechLufs) {
  if (spec.file) {
    if (!fs.existsSync(path.join("public", spec.file))) fail(`Music file public/${spec.file} not found.`);
    return bedLevel(spec, spec.file, speechLufs);
  }
  if (!spec.prompt) fail("music needs a prompt or a file.");
  const lengthSec = Math.min(300, Math.max(10, Math.ceil((seconds + 2) / 10) * 10));
  const hash = sha256({ kind: "music", prompt: spec.prompt, lengthSec });
  const result = await cachedAudio("music", hash, () =>
    elevenPost("/music", { prompt: spec.prompt, music_length_ms: lengthSec * 1000, force_instrumental: true }, "Music generation"),
  );
  result.cached ? stats.musicCached++ : stats.musicNew++;
  return bedLevel(spec, result.publicPath, speechLufs);
}

function probeDuration(file) {
  const output = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", file],
    { encoding: "utf8" },
  ).trim();
  const seconds = Number.parseFloat(output);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    fail(`ffprobe could not read a valid duration from ${file}`);
  }
  return seconds;
}

/** Length of a take without its trailing silence (TTS takes end with 0.3-0.5s of air), plus a short tail. */
function spokenDuration(file) {
  const total = probeDuration(file);
  const log = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", "silencedetect=n=-40dB:d=0.12", "-f", "null", "-"], { encoding: "utf8" }).stderr ?? "";
  const marks = [...log.matchAll(/silence_(start|end): ([0-9.]+)/g)].map((m) => ({ kind: m[1], at: Number(m[2]) }));
  const last = marks.at(-1);
  const start = last?.kind === "start" ? last.at : last?.kind === "end" && last.at >= total - 0.05 ? marks.at(-2)?.at : undefined;
  return start !== undefined && start > 0.2 ? Math.min(total, start + 0.06) : total;
}

function resolveRhubarb() {
  const candidates = IS_WINDOWS ? ["bin/rhubarb.exe", "bin/rhubarb"] : ["bin/rhubarb", "bin/rhubarb.exe"];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    fail("Rhubarb binary not found in bin/. Run /setup first.");
  }
  return path.resolve(found);
}

const CLOSED_MOUTH_CUES = () => [{ start: 0, end: 999, value: "X" }];

function runRhubarb(ttsFile, hash, rhubarbBinary, languageCode) {
  // Rhubarb's default recognizer only understands English; "phonetic" is for every other language.
  const recognizer = /^en\b/i.test(languageCode) ? "pocketSphinx" : "phonetic";
  const cacheFile = path.join("public", "lipsync", `${hash}.${recognizer}.json`);
  if (fs.existsSync(cacheFile)) {
    return JSON.parse(fs.readFileSync(cacheFile, "utf8")).mouthCues;
  }
  const wavFile = path.join("public", "lipsync", `${hash}.wav`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", ttsFile, "-ar", "16000", "-ac", "1", wavFile]);
  execFileSync(rhubarbBinary, ["-r", recognizer, "-f", "json", "-q", "-o", cacheFile, wavFile], { stdio: "inherit" });
  fs.rmSync(wavFile, { force: true });
  const { mouthCues } = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
  if (!Array.isArray(mouthCues) || mouthCues.length === 0) {
    fail(`Rhubarb returned no mouth cues for ${ttsFile}`);
  }
  return mouthCues;
}

/** Voice IDs come from the story bible; line settings were validated against each baseline at lock time. */
function resolveVoice(speakerId, plan, bible) {
  if (speakerId === "narrator") {
    if (!bible.narratorVoiceId) {
      fail('story-bible.json has no "narratorVoiceId". Run /setup.');
    }
    return { voiceId: bible.narratorVoiceId };
  }
  const character = bible.characters.find((c) => c.id === speakerId) ?? plan.characters.find((c) => c.id === speakerId);
  if (!character?.voiceId) {
    fail(`Character "${speakerId}" has no voiceId.`);
  }
  return { voiceId: character.voiceId };
}

async function produceScene(planned, sceneIndex, draft, ctx) {
  const authored = draft.direction === "authored";
  if (authored && ctx.modelId === "eleven_v3" && !ctx.keepTiming) {
    planned = { ...planned, lines: continuousTakes(planned) };
  }
  const segments = [];
  const takes = [];
  for (const [index, line] of (planned.lines ?? []).entries()) {
    const { voiceId } = resolveVoice(line.speakerId, draft, ctx.bible);
    const tts = await synthesizeSpeech(planned.lines, index, voiceId, ctx.modelId, draft.languageCode);
    takes.push({ tts, audioDurationSec: spokenDuration(tts.file) });
  }
  const scene = ctx.keepTiming ? planned : fitScene(planned, takes.map((t) => t.audioDurationSec), ctx.changes, { tail: draft.cutTail, authored });

  for (const [index, line] of (scene.lines ?? []).entries()) {
    const { tts, audioDurationSec } = takes[index];
    const durationInFrames = Math.ceil(audioDurationSec * FPS);
    if (durationInFrames > Math.round(line.durationSec * FPS)) {
      fail(`${scene.id} line ${index + 1} needs ${durationInFrames} frames, exceeding its planned slot. Run without --keep-timing, or revise the timing in /create.`);
    }
    // Rhubarb runs ONLY for dialogue; thought and narration keep every mouth closed.
    const mouthCues =
      line.lineType === "dialogue"
        ? runRhubarb(tts.file, tts.hash, ctx.rhubarb(), draft.languageCode)
        : CLOSED_MOUTH_CUES();
    segments.push({
      index,
      lineType: line.lineType,
      speakerId: line.speakerId,
      text: line.text,
      // Most viewers watch muted, so every spoken line is captioned unless the plan opts out.
      // series.json `captionThoughts: false` leaves inner monologue uncaptioned (a line can force `caption: true`).
      captions: line.caption === false || (line.caption !== true && line.lineType === "thought" && SERIES.captionThoughts === false)
        ? [] : captionChunks(tts.captions),
      ...(line.highlight ? { highlight: true } : {}),
      audioFile: leveled(tts.publicPath, LEVEL.speech),
      startFrame: Math.round(line.atSec * FPS),
      durationInFrames,
      audioDurationSec,
      mouthCues,
    });
  }

  let ambienceFile = null;
  if (scene.ambience) {
    ambienceFile = leveled((await generateAmbience(scene.ambience)).publicPath, LEVEL.ambience);
  }

  const end = Math.round(scene.durationSec * FPS);

  const sfx = [];
  for (const cue of scene.sfx ?? []) {
    const generated = await generateSfx(cue.prompt, cue.durationSec);
    const startFrame = Math.round(cue.atSec * FPS);
    const durationInFrames = Math.round(cue.durationSec * FPS);
    const volume = authored ? effectVolume({ startFrame, durationInFrames, volume: cue.volume }, segments) : cue.volume;
    sfx.push({ file: leveled(generated.publicPath, LEVEL.sfx), startFrame, durationInFrames, volume,
      ...(studio ? { prompt: cue.prompt, durationSec: cue.durationSec } : {}) });
  }

  const events = (scene.events ?? []).map((event) => {
    const frame = Math.round(event.atSec * FPS);
    const durationInFrames = Math.round(event.durationSec * FPS);
    return {
      type: event.type,
      frame,
      durationInFrames,
      ...(event.characterId ? { characterId: event.characterId } : {}),
      ...(event.value !== undefined ? { value: event.value } : {}),
    };
  });

  return {
    id: scene.id ?? `scene_${sceneIndex + 1}`,
    environmentId: scene.environmentId,
    transition: scene.transition,
    perspective: scene.perspective,
    exit: scene.exit,
    effect: scene.effect,
    label: scene.label,
    timeOfDay: scene.timeOfDay ?? "day",
    ...(scene.music === false ? { musicMute: true } : {}),
    ambienceFile,
    characters: scene.characters.map((c) => ({
      characterId: c.characterId,
      pose: c.pose ?? "standing",
      x: c.x ?? 0.5,
      ...(c.flip ? { flip: true } : {}),
      ...(c.outfit ? { outfit: c.outfit } : {}),
      ...(c.conditions ? { conditions: c.conditions } : {}),
      gestureIntensity: draft.characters.find((asset) => asset.id === c.characterId).gestureIntensity,
    })),
    durationInFrames: end,
    segments,
    sfx,
    events,
  };
}

async function main() {
  const skipRender = process.argv.includes("--no-render");

  const { dir, plan: draft, bible } = session("video");
  const native = SERIES.look === "cpp3d";
  const outDir = `out/episode-${draft.episodeNumber}`;
  const output = `${outDir}/episode_${draft.episodeNumber}.mp4`;
  const raw = `${outDir}/episode_${draft.episodeNumber}.raw.mp4`;
  const props = `${dir}/episode.json`;
  const attempt = `${dir}/render.started`;
  const repeat = [output, raw, attempt].some((file) => fs.existsSync(file));
  if (repeat && (skipRender || !process.argv.includes("--approve-rerender"))) {
    fail(`Episode ${draft.episodeNumber} already has a render or an attempted render. Keep the existing files. Ask the creator before a full retry (--approve-rerender).`);
  }
  allowNewAudio = (!repeat && !fs.existsSync(props)) || process.argv.includes("--approve-audio");
  if (native) checkTools();
  // Claim the first pass before any paid work. A failed render also needs approval to retry.
  if (!skipRender && !repeat) fs.writeFileSync(attempt, new Date().toISOString(), { flag: "wx" });

  for (const dir of ["audio", "sfx", "ambience", "lipsync", "music"]) {
    fs.mkdirSync(path.join("public", dir), { recursive: true });
  }
  fs.mkdirSync("out", { recursive: true });

  const modelId = draft.modelId;
  planTempo = draft.speechTempo ?? 1;
  log(`Plan tier: ${bible.planTier} | TTS model: ${modelId} | language: ${draft.languageCode}${planTempo !== 1 ? ` | speech tempo: ${planTempo}` : ""}`);

  let rhubarbPath = null;
  const ctx = {
    modelId,
    bible,
    keepTiming: process.argv.includes("--keep-timing"),
    changes: [],
    rhubarb: () => (rhubarbPath ??= resolveRhubarb()),
  };

  const scenes = [];
  let startFrame = 0;
  for (const [index, scene] of draft.scenes.entries()) {
    const produced = await produceScene(scene, index, draft, ctx);
    produced.startFrame = startFrame;
    startFrame += produced.durationInFrames;
    scenes.push(produced);
  }

  // Delivery check: a line far louder or quieter than the speaker's usual level was probably whispered or shouted.
  const level = (file) => {
    const out = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
    const m = /mean_volume:\s*(-?[\d.]+) dB/.exec(out.stderr ?? "");
    return m ? Number(m[1]) : null;
  };
  const bySpeaker = new Map();
  for (const s of scenes) for (const seg of s.segments) {
    const db = level(path.join("public", seg.audioFile.replace(/\.lv\d+\.mp3$/, ".mp3")));
    if (db === null) continue;
    if (!bySpeaker.has(seg.speakerId)) bySpeaker.set(seg.speakerId, []);
    bySpeaker.get(seg.speakerId).push({ db, scene: s.id, text: seg.text });
  }
  for (const [speaker, takes] of bySpeaker) {
    if (takes.length < 3) continue;
    const median = [...takes].map((t) => t.db).sort((a, b) => a - b)[Math.floor(takes.length / 2)];
    for (const t of takes) {
      const diff = t.db - median;
      if (Math.abs(diff) > 4) {
        warn(`${t.scene}: "${t.text.slice(0, 30)}" is ${Math.abs(diff).toFixed(1)} dB ${diff > 0 ? "louder" : "quieter"} than ${speaker}'s usual level. Advisory only; keep the take.`);
      }
    }
  }

  // The music bed runs under the whole episode; the plan's music overrides the series default.
  const musicSpec = draft.music ?? (fs.existsSync("series.json") ? JSON.parse(fs.readFileSync("series.json", "utf8")).music : undefined);
  let music = null;
  if (musicSpec && draft.scenes.some((s) => s.music !== false)) {
    try {
      // Takes are levelled to LEVEL.speech, so the bed sits at a fixed distance under the voice.
      music = await musicBed(musicSpec, startFrame / FPS, LEVEL.speech);
    } catch (error) {
      if (error instanceof AudioApprovalRequired) throw error;
      warn(`No music bed: ${error.message}`);
    }
  }

  const episode = {
    ...(native ? { renderer: "code-to-video-cpp" } : {}),
    episodeNumber: draft.episodeNumber,
    languageCode: draft.languageCode,
    ...(music ? { music } : {}),
    ...(draft.hud?.length ? { hud: draft.hud } : {}),
    ...(typeof SERIES.saturation === "number" ? { saturation: Math.min(1.3, Math.max(0.4, SERIES.saturation)) } : {}),
    fps: FPS,
    width: WIDTH,
    height: HEIGHT,
    totalDurationInFrames: startFrame,
    scenes,
  };
  const planned = draft.scenes.reduce((n, s) => n + Math.round(s.durationSec * FPS), 0);
  const timing = { plannedSec: planned / FPS, fittedSec: startFrame / FPS, changes: ctx.changes };
  const saveTimeline = () => {
    fs.writeFileSync(props, `${JSON.stringify(episode, null, 2)}\n`);
    if (!native) fs.copyFileSync(props, "src/data/episode.json");
    fs.writeFileSync(`${dir}/timing.json`, `${JSON.stringify(timing, null, 2)}\n`);
  };
  if (ctx.changes.length) {
    const longer = ctx.changes.filter((c) => c.seconds > 0).length;
    log(`Timing fitted to the recorded speech: ${longer} slot(s) lengthened, ${ctx.changes.length - longer} tightened, ` +
      `${(planned / FPS).toFixed(1)}s -> ${(startFrame / FPS).toFixed(1)}s (details in ${dir}/timing.json).`);
  }
  log(
    `Timeline: ${startFrame} frames (${(startFrame / FPS).toFixed(1)}s). ` +
      `TTS new/cached ${stats.ttsNew}/${stats.ttsCached}, SFX ${stats.sfxNew}/${stats.sfxCached}, ` +
      `ambience ${stats.ambNew}/${stats.ambCached}, music ${stats.musicNew}/${stats.musicCached}. New TTS characters billed: ${stats.chars}.`,
  );

  if (skipRender) {
    saveTimeline();
    log("--no-render set: skipping render.");
    return;
  }
  // Each episode keeps its own folder: the current render, its sheet, QA stills and earlier renders.
  fs.mkdirSync(`${outDir}/revisions`, { recursive: true });
  const pending = `${outDir}/episode_${draft.episodeNumber}.pending.mp4`;
  log(`Rendering ${output} ...`);
  if (native) printFilm(dir, episode, draft, SERIES.cppStyle, pending, LOUDNESS);
  else renderSvg(dir, episode, raw, pending);
  // Keep the previous MP4 and its timeline usable until both render and mux succeed.
  if (fs.existsSync(output)) {
    const stamp = fs.statSync(output).mtime.toISOString().replace(/[:.]/g, "-");
    fs.renameSync(output, `${outDir}/revisions/episode_${draft.episodeNumber}_${stamp}.mp4`);
    for (const name of ["sheet", "cover"]) {
      const file = `${outDir}/${name}.png`;
      if (fs.existsSync(file)) fs.renameSync(file, `${outDir}/revisions/${name}_${stamp}.png`);
    }
  }
  fs.renameSync(pending, output);
  saveTimeline();
  if (studio) fs.writeFileSync(`${dir}/render.json`, JSON.stringify(renderReceipt(dir, output, draft)));
  fs.rmSync(`${dir}/audit.json`, { force: true });
  const audit = auditVideo(output, { authored: draft.direction === "authored" });
  fs.writeFileSync(`${dir}/audit.json`, `${JSON.stringify(audit, null, 2)}\n`);
  console.log(auditReport(audit));
  if (!audit.ok) warn(`Review ${dir}/audit.json with the creator. Keep the MP4 and audio; no automatic retry.`);
  exportEpisode(studio, draft.episodeNumber);
  log(`Done: ${output}${warnings.length ? ` (${warnings.length} warning(s) above)` : ""}. Run /review next.`);
}

function renderSvg(dir, episode, raw, pending) {
  const pendingProps = `${dir}/episode.pending.json`;
  fs.writeFileSync(pendingProps, JSON.stringify(episode));
  const render = spawnSync(
    "npx",
    ["remotion", "render", "src/index.ts", "Episode", raw, `--props=${pendingProps}`, "--pixel-format=yuv420p", "--color-space=bt709", "--log=error"],
    { stdio: "inherit", shell: true },
  );
  fs.rmSync(pendingProps);
  if (render.status !== 0) fail(`Remotion render failed: ${render.error?.message ?? `exit code ${render.status}`}. Ask the creator before retrying.`);
  // Standard limited-range yuv420p / bt709 (phones and Instagram show full-range yuvj420p washed out).
  // Platform loudness: normalise to LOUDNESS LUFS, then a limiter keeps peaks under -1.5 dBFS.
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-c:v", "copy",
    "-af", `loudnorm=I=${LOUDNESS}:TP=-1.5:LRA=11,alimiter=limit=0.84:level=false`, "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-movflags", "+faststart", pending]);
  fs.rmSync(raw);
}

main().catch((error) => {
  console.error(`[produce] ERROR: ${error.message}`);
  process.exit(1);
});
