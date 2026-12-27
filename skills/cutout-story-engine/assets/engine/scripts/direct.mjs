/**
 * Direction before lint and production. Authored shots keep their framing and cuts;
 * only automatic SVG plans get the camera and transition defaults below.
 *
 * - Series intro: `series.json` `intro.scenes` follow the hook (the first scene) in every episode unless
 *   the plan sets `intro: false`; `introAfter` names another scene, or "start" to open on the intro.
 * - Event sounds: an event's `sfx` becomes a scene sound effect starting with the event, so a sound
 *   can never run ahead of what it shows (the writing sound starts when the writing starts).
 * - Transitions: a scene that changes set or carries a time label gets a visible, audible
 *   transition when it is planned as a plain `cut` (flash for a time jump, whip + whoosh otherwise).
 *   `hardCut` keeps a deliberate hard cut.
 * - Sound design: every scene change gets a cut sound (whoosh, shimmer or swoosh, by transition) and every
 *   text or number pop gets its own sound (pop, impact, ding, reveal, rewind), unless the plan sets
 *   `autoSfx: false`, the event sets `sfx: false`, or a planned sound already starts there.
 * - Camera: a scene with two or more characters and no planned camera move glides to whoever
 *   speaks or thinks; any other scene without camera moves gets a slow 4% push-in, so no shot
 *   is ever static. Planning any camera event switches this off for that scene.
 */
const W = 1080;
const H = 1920;
export const WHOOSH = "one quick airy whoosh swish, short camera whip pan";
/** Fixed prompts, so each sound is generated once per project and then comes from the cache. */
export const AUTO_SFX = {
  whip: { prompt: WHOOSH, volume: 0.5 },
  flash: { prompt: "short bright camera flash shimmer whoosh, sparkle, no music", volume: 0.45 },
  cut: { prompt: "very short soft swoosh, quick paper swipe transition, no music", volume: 0.35 },
  pop: { prompt: "short cartoon pop, bubbly bright UI pop sound, no music", volume: 0.5 },
  impact: { prompt: "deep punchy cartoon impact hit with a short boom, no music", volume: 0.55 },
  ding: { prompt: "bright positive level up ding chime, game reward sound, no music", volume: 0.45 },
  reveal: { prompt: "game show reveal whoosh rising into a bright ding, no music", volume: 0.5 },
  rewind: { prompt: "quick tape rewind whirr with a clock tick, no music", volume: 0.45 },
};
const CUT_SOUND = { whip: "whip", glitch: "whip", flash: "flash", bloom: "flash", blink: "cut", cut: "cut", eyesOpen: null, fadeFromBlack: null };
const EVENT_SOUND = { title: "pop", stamp: "pop", counter: "pop", numberPop: "pop", compare: "reveal", slam: "impact", punchZoom: "impact", hud: "ding", choice: "reveal", timeCard: "rewind" };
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

export function direct(plan, { native = false } = {}) {
  const out = structuredClone(plan);
  const automatic = !native && plan.direction !== "authored";
  const autoSfx = plan.autoSfx ?? automatic;
  out.scenes.forEach((s, i) => {
    // Event sounds start with their event.
    for (const e of s.events) {
      if (!e.sfx) continue;
      const { prompt, volume, durationSec } = e.sfx;
      const length = Math.min(Math.max(0.5, durationSec ?? e.durationSec), s.durationSec - e.atSec);
      if (plan.direction === "authored" && (length < 0.5 || length > 30 || (durationSec && length + 1e-6 < durationSec))) {
        throw new Error(`${s.id}: leave room for the ${e.type} sound at ${e.atSec}s (0.5-30s, within the shot).`);
      }
      if (length >= 0.5) s.sfx.push({ prompt, atSec: e.atSec, durationSec: r2(length), ...(volume !== undefined ? { volume } : {}) });
      delete e.sfx;
    }
    // Visible, audible scene changes.
    const before = out.scenes[i - 1];
    if (automatic && before && s.transition === "cut" && !before.exit) {
      if (s.label) s.transition = "flash";
      else if (before.environmentId !== s.environmentId) s.transition = "whip";
    }
    const hard = s.transition === "hardCut";
    if (hard) s.transition = "cut";
    if (autoSfx) {
      const add = (kind, atSec) => {
        const free = !s.sfx.some((x) => Math.abs(x.atSec - atSec) < 0.15);
        const length = Math.min(0.5, s.durationSec - atSec);
        if (free && length >= 0.5) s.sfx.push({ prompt: AUTO_SFX[kind].prompt, atSec, durationSec: 0.5, volume: AUTO_SFX[kind].volume });
      };
      const cut = CUT_SOUND[s.transition];
      if (before && !hard && cut) add(cut, 0);
      for (const e of s.events) {
        if (e.sfx === false) { delete e.sfx; continue; }
        if (EVENT_SOUND[e.type]) add(EVENT_SOUND[e.type], e.atSec);
      }
    }
    for (const e of s.events) if (e.sfx === false) delete e.sfx;
    if (!automatic) return;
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
