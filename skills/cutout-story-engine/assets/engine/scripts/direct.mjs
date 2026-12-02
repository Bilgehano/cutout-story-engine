/**
 * Automatic direction applied to every locked plan before it is linted or produced, so the
 * basics of a watchable episode never depend on the planner remembering them:
 *
 * - Series intro: `series.json` `intro.scenes` follow the hook (the first scene) in every episode unless
 *   the plan sets `intro: false`; `introAfter` names another scene, or "start" to open on the intro.
 * - Event sounds: an event's `sfx` becomes a scene sound effect starting with the event, so a sound
 *   can never run ahead of what it shows (the writing sound starts when the writing starts).
 * - Transitions: a scene that changes set or carries a time label gets a visible, audible
 *   transition when it is planned as a plain `cut` (flash for a time jump, whip + whoosh otherwise).
 *   `hardCut` keeps a deliberate hard cut.
 * - Camera: a scene with two or more characters and no planned camera move glides to whoever
 *   speaks or thinks; any other scene without camera moves gets a slow 4% push-in, so no shot
 *   is ever static. Planning any camera event switches this off for that scene.
 */
const W = 1080;
const H = 1920;
export const WHOOSH = "one quick airy whoosh swish, short camera whip pan";
const HEAD_Y = { standing: 700, sitting_desk: 820, lying_floor: 1300 };
const SPEAKER_ZOOM = 2.2;
const GLIDE = 0.35;
const r2 = (n) => Math.round(n * 100) / 100;

/** Camera target framing a character's face, kept inside the set. */
export function faceShot(character, zoom = SPEAKER_ZOOM) {
  const halfW = W / 2 / zoom;
  const halfH = H / 2 / zoom;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  return {
    x: clamp(Math.round(character.x * W), Math.ceil(halfW), Math.floor(W - halfW)),
    y: clamp(HEAD_Y[character.pose] ?? 760, Math.ceil(halfH), Math.floor(H - halfH)),
    zoom,
  };
}

/** Prepends the series intro (once) and adds the intro's assets as reuse entries. */
export function withIntro(plan, series) {
  const intro = series?.intro?.scenes;
  if (!Array.isArray(intro) || !intro.length || plan.intro === false) return plan;
  if (plan.scenes?.some((s) => intro.some((i) => i.id === s.id))) return plan;
  const out = structuredClone(plan);
  // The hook comes first: by default the intro follows the first scene; "start" puts it at the very beginning.
  const target = plan.introAfter ?? out.scenes[0]?.id;
  const after = target === "start" ? 0 : out.scenes.findIndex((s) => s.id === target) + 1;
  if (target !== "start" && after === 0) throw new Error(`introAfter: no scene ${plan.introAfter}.`);
  out.scenes.splice(after, 0, ...structuredClone(intro));
  for (const [collection, key] of [["characters", "characterId"], ["environments", null]]) {
    const ids = key ? intro.flatMap((s) => s.characters.map((c) => c[key])) : intro.map((s) => s.environmentId);
    for (const id of new Set(ids)) if (!out[collection].some((a) => a.id === id)) out[collection].push({ id, source: "reuse" });
  }
  const frames = (s) => Math.round(s * 30);
  out.durationSec = out.scenes.reduce((n, s) => n + frames(s.durationSec), 0) / 30;
  return out;
}

export function direct(plan) {
  const out = structuredClone(plan);
  out.scenes.forEach((s, i) => {
    // Event sounds start with their event.
    for (const e of s.events) {
      if (!e.sfx) continue;
      const { prompt, volume, durationSec } = e.sfx;
      const length = Math.min(Math.max(0.5, durationSec ?? e.durationSec), s.durationSec - e.atSec);
      if (length >= 0.5) s.sfx.push({ prompt, atSec: e.atSec, durationSec: r2(length), ...(volume !== undefined ? { volume } : {}) });
      delete e.sfx;
    }
    // Visible, audible scene changes.
    const before = out.scenes[i - 1];
    if (before && s.transition === "cut" && !before.exit) {
      if (s.label) s.transition = "flash";
      else if (before.environmentId !== s.environmentId) {
        s.transition = "whip";
        if (!s.sfx.some((x) => x.atSec < 0.2 && /whoosh|swish/i.test(x.prompt))) s.sfx.push({ prompt: WHOOSH, atSec: 0, durationSec: 0.5, volume: 0.5 });
      }
    }
    if (s.transition === "hardCut") s.transition = "cut";
    // The camera follows the voice.
    if (s.characters.length >= 2 && !s.events.some((e) => e.type === "camera")) {
      let current = null;
      for (const line of [...s.lines].sort((a, b) => a.atSec - b.atSec)) {
        const who = s.characters.find((c) => c.characterId === line.speakerId);
        if (!who || who.pose === "lying_floor" || current === who.characterId) continue;
        const at = r2(Math.max(0, line.atSec - 0.1));
        s.events.push({ type: "camera", atSec: at, durationSec: r2(Math.min(GLIDE, s.durationSec - at)), value: faceShot(who) });
        current = who.characterId;
      }
    }
    if (!s.events.some((e) => e.type === "camera" || e.type === "timeCard" || e.type === "choice")) {
      s.events.push({ type: "camera", atSec: 0, durationSec: s.durationSec, value: { x: 540, y: 960, zoom: 1.04 } });
    }
  });
  return out;
}
