import { isDeepStrictEqual } from "node:util";

// v3 has no neighbouring-text hints. Keep a continuous delivery in one aligned take
// only when no cue, pause or performance change depends on the split.
export function continuousTakes(scene) {
  const lines = [];
  const cues = [...scene.events, ...scene.sfx];
  const delivery = ({ text, atSec, durationSec, hold, ...settings }) => settings;
  for (const line of scene.lines) {
    const prev = lines.at(-1);
    if (prev && !line.hold && Math.abs(prev.atSec + prev.durationSec - line.atSec) < 1e-6 &&
        isDeepStrictEqual(delivery(prev), delivery(line)) &&
        !cues.some((c) => c.atSec > prev.atSec && c.atSec < line.atSec + line.durationSec)) {
      prev.text += ` ${line.text}`;
      prev.durationSec += line.durationSec;
    } else lines.push({ ...line });
  }
  return lines;
}

// The levelled effect is slightly louder than speech at unity gain. Leave the
// foreground to the voice unless the plan explicitly mixes this cue.
export function effectVolume(cue, segments) {
  if (cue.volume !== undefined) return cue.volume;
  const overlaps = segments.some((line) => line.startFrame < cue.startFrame + cue.durationInFrames &&
    cue.startFrame < line.startFrame + line.durationInFrames);
  return overlaps ? 0.35 : 0.85;
}

export function speechRequest(lines, index, voiceId, modelId, languageCode) {
  const line = lines[index];
  // Eleven v3 rejects both neighbouring-text continuity hints.
  const adjacent = (other) => modelId !== "eleven_v3" && other?.lineType === line.lineType &&
    (line.lineType === "dialogue" || other.speakerId === line.speakerId);
  const before = lines[index - 1];
  const after = lines[index + 1];
  return {
    voiceId,
    body: {
      model_id: modelId, language_code: languageCode,
      text: `${line.tags.map(tag => `[${tag}]`).join(" ")} ${line.text}`,
      voice_settings: line.voiceSettings,
      ...(adjacent(before) ? {previous_text: before.text} : {}),
      ...(adjacent(after) ? {next_text: after.text} : {}),
    },
  };
}

// Use the original-text alignment, not normalized_text (which can spell out numbers).
export function captionCues(alignment, spokenText) {
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = alignment ?? {};
  if (!Array.isArray(characters) || characters.length !== starts?.length || characters.length !== ends?.length) {
    throw new Error("Missing character timestamps from ElevenLabs.");
  }
  const text = characters.join("");
  const offset = text.indexOf(spokenText, text.match(/^(?:\s*\[[^\]]+\]\s*)*/)[0].length);
  if (offset < 0) throw new Error("ElevenLabs alignment does not match the clean spoken text.");
  const times = characters.flatMap((c, i) => Array(c.length).fill(i));
  const cues = [];
  for (const match of spokenText.matchAll(/\S+/gu)) {
    const word = match[0].replace(/\.{3,}|\u2026/g, "");
    if (!word) continue;
    const start = starts[times[offset + match.index]];
    const end = ends[times[offset + match.index + match[0].length - 1]];
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start || start < 0) throw new Error("Invalid speech alignment.");
    const prev = cues.at(-1);
    if (prev && start - prev.end < 0.24 && prev.text.length + word.length < 29 &&
        prev.text.split(" ").length < 4 && !/[.!?,;:]$/.test(prev.text)) {
      prev.text += ` ${word}`;
      prev.end = end;
    } else cues.push({text:word, start, end});
  }
  return cues;
}

/** On-screen caption chunks: at most this many words and characters, so the eye reads them in one glance. */
export const CHUNK_WORDS = 2;
export const CHUNK_CHARS = 16;

/**
 * Regroups caption cues (cached takes may hold older, longer groups) into short chunks that keep
 * each word's own timing, so the caption can light up the word being spoken.
 */
export function captionChunks(cues = []) {
  const words = [];
  for (const cue of cues) {
    const parts = cue.text.split(/\s+/).filter(Boolean);
    const total = parts.reduce((n, w) => n + w.length, 0) || 1;
    let at = cue.start;
    for (const text of parts) {
      const end = parts.length === 1 ? cue.end : at + ((cue.end - cue.start) * text.length) / total;
      words.push({ text, start: at, end });
      at = end;
    }
  }
  const chunks = [];
  for (const word of words) {
    const prev = chunks.at(-1);
    const text = prev ? `${prev.text} ${word.text}` : word.text;
    if (prev && prev.words.length < CHUNK_WORDS && text.length <= CHUNK_CHARS &&
        word.start - prev.end < 0.3 && !/[.!?;:]$/.test(prev.text)) {
      prev.text = text;
      prev.end = word.end;
      prev.words.push(word);
    } else chunks.push({ text: word.text, start: word.start, end: word.end, words: [word] });
  }
  // A chunk stays up until the next one starts (up to 0.4s), so captions never flicker off between words.
  chunks.forEach((c, i) => { const next = chunks[i + 1]; c.end = next ? Math.max(c.end, Math.min(next.start, c.end + 0.4)) : c.end + 0.15; });
  return chunks;
}

const FPS = 30;
/** Silence kept after a take that overflowed its slot, and the slack above which a slot is tightened. */
export const FIT_PAD = 0.12;
export const FIT_SLACK = 0.35;
/**
 * Pacing limits applied after fitting: the longest silent gap between two lines, the longest wait
 * before a scene's first line, and the longest hold after its last cue. A gap filled by a planned
 * sound or event, or a line marked `hold`, keeps its planned pause.
 */
export const MAX_GAP = 0.25;
export const MAX_LEAD = 0.3;
export const MAX_TAIL = 0.35;
/** Shortest hold a plan may ask for with cutTail (fast montages with a cut on every sentence). */
export const MIN_TAIL = 0.05;
const round = (seconds) => Math.round(seconds * FPS) / FPS;
/** An event ending this close to the planned scene end counts as "until the end". */
const END_TOLERANCE = 0.25;
/** Cards the viewer has to read: the fitter never shortens them to the tightened scene end. */
const READ_CARDS = new Set(["endCard", "choice"]);

/**
 * Fits a scene to its recorded speech. Every cue that starts at or after the end of a resized slot
 * moves by the same amount, so reactions, sound effects and camera moves keep their spacing.
 */
export function fitScene(scene, spoken, changes = [], { tail, authored = false } = {}) {
  const fitted = structuredClone(scene);
  const cues = () => [...fitted.lines, ...(fitted.sfx ?? []), ...(fitted.events ?? [])];
  fitted.lines.forEach((line, index) => {
    // A take that fits is left alone; one that overflows gets a short breath after it, and a slot
    // with more than FIT_SLACK of silence after the take keeps only that breath.
    const take = Math.ceil(spoken[index] * FPS) / FPS;
    let delta = 0;
    if (take > line.durationSec + 1e-9) delta = take + FIT_PAD - line.durationSec;
    else if (!authored && !fitted.lines[index + 1]?.hold && !(scene.holdEnd && index === fitted.lines.length - 1)
        && line.durationSec - take > FIT_SLACK) delta = -(line.durationSec - take - FIT_PAD);
    delta = round(delta);
    if (!delta) return;
    const end = line.atSec + line.durationSec;
    for (const cue of cues()) if (cue !== line && cue.atSec >= end - 1e-6) cue.atSec = round(Math.max(0, cue.atSec + delta));
    line.durationSec = round(line.durationSec + delta);
    fitted.durationSec = round(Math.max(1, fitted.durationSec + delta));
    changes.push({ scene: scene.id, line: index + 1, text: line.text, seconds: delta });
  });
  if (!authored) tightenScene(scene, fitted, cues, changes);
  const plannedEnd = scene.durationSec;
  // Events planned to last until the scene end (a held prop, a title, running in place) follow the new end,
  // so they neither cut off early nor hold a tightened scene at its old length. Cards the viewer has to read
  // (end card, choice) keep their planned length instead: tightened to the end, an end card got 4 frames.
  const toEnd = (fitted.events ?? []).filter((e, i) => {
    const planned = scene.events[i];
    if (READ_CARDS.has(e.type)) return false;
    return planned && planned.atSec + planned.durationSec >= plannedEnd - END_TOLERANCE;
  });
  const others = cues().filter((cue) => !toEnd.includes(cue));
  // A cue that ran past the old end (for example a camera move) still has to fit inside the scene.
  for (const cue of others) fitted.durationSec = Math.max(fitted.durationSec, round(cue.atSec + (cue.durationSec ?? 0)));
  // With speech, the scene ends a breath after its last line or cue instead of holding silence.
  if (fitted.lines.length && !scene.holdEnd && (!authored || tail !== undefined)) {
    tail ??= MAX_TAIL;
    const last = Math.max(...others.map((cue) => round(cue.atSec + (cue.durationSec ?? 0))));
    if (fitted.durationSec - last > tail + 1e-6) {
      changes.push({ scene: scene.id, tail: true, seconds: round(last + tail - fitted.durationSec) });
      fitted.durationSec = round(last + tail);
    }
  }
  for (const e of toEnd) {
    e.atSec = Math.min(e.atSec, round(fitted.durationSec - 1 / FPS));
    e.durationSec = round(fitted.durationSec - e.atSec);
  }
  return fitted;
}

/** Closes silent gaps between lines and before the first line (see MAX_GAP, MAX_LEAD). */
function tightenScene(scene, fitted, cues, changes) {
  const lines = [...fitted.lines].sort((a, b) => a.atSec - b.atSec);
  const fills = (from, to) => [...(fitted.sfx ?? []), ...(fitted.events ?? [])]
    .some((c) => c.type !== "camera" && c.atSec + c.durationSec > from && c.atSec < to - 1e-6);
  const shift = (from, delta) => {
    for (const cue of cues()) if (cue.atSec >= from - 1e-6) cue.atSec = round(Math.max(0, cue.atSec + delta));
    fitted.durationSec = round(Math.max(1, fitted.durationSec + delta));
  };
  if (lines[0] && !lines[0].hold && lines[0].atSec > MAX_LEAD && !fills(0, lines[0].atSec)) {
    const delta = round(MAX_LEAD - lines[0].atSec);
    changes.push({ scene: scene.id, line: fitted.lines.indexOf(lines[0]) + 1, text: lines[0].text, gap: true, seconds: delta });
    shift(lines[0].atSec, delta);
  }
  for (let k = 1; k < lines.length; k++) {
    const end = lines[k - 1].atSec + lines[k - 1].durationSec;
    const gap = lines[k].atSec - end;
    if (lines[k].hold || gap <= MAX_GAP + 1e-6 || fills(end, lines[k].atSec)) continue;
    const delta = round(MAX_GAP - gap);
    changes.push({ scene: scene.id, line: fitted.lines.indexOf(lines[k]) + 1, text: lines[k].text, gap: true, seconds: delta });
    shift(lines[k].atSec, delta);
  }
}
