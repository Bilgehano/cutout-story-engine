import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { EpisodeEvent, EpisodeScene, HudItem } from "../types";
import { onScreenWords } from "./locale";

const clamp = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const font = "Arial, sans-serif";

/** Camera move across the picture. Each "camera" event glides from the previous framing to its target {x, y, zoom}. */
export const cameraStyle = (events: EpisodeEvent[], frame: number): React.CSSProperties => {
  const moves = events.filter((e) => e.type === "camera").sort((a, b) => a.frame - b.frame);
  if (!moves.length) return {};
  let cam = { x: 540, y: 960, zoom: 1 };
  for (const move of moves) {
    if (frame < move.frame) break;
    const to = move.value as typeof cam;
    const p = interpolate(frame, [move.frame, move.frame + move.durationInFrames], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
    cam = { x: cam.x + (to.x - cam.x) * p, y: cam.y + (to.y - cam.y) * p, zoom: cam.zoom + (to.zoom - cam.zoom) * p };
  }
  return { transformOrigin: "0 0", transform: `translate(${540 - cam.x * cam.zoom}px, ${960 - cam.y * cam.zoom}px) scale(${cam.zoom})` };
};

/** Things that belong to the room and move with the camera: knocking at the door, notifications over the phone. */
export const RoomEffects: React.FC<{ events: EpisodeEvent[]; languageCode?: string }> = ({ events, languageCode }) => {
  const words = onScreenWords(languageCode);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const active = (e: EpisodeEvent) => frame >= e.frame && frame < e.frame + e.durationInFrames;
  const knock = events.find((e) => e.type === "knock" && active(e));
  const notify = events.find((e) => e.type === "notify" && active(e));
  if (!knock && !notify) return null;
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        {knock ? [0, 9, 18].map((delay, i) => {
          const age = frame - knock.frame - delay;
          if (age < 0) return null;
          const grow = spring({ frame: age, fps, config: { damping: 12, stiffness: 220 } });
          return (
            <g key={delay} transform={`translate(${150 + i * 62} ${860 + i * 58}) scale(${grow}) rotate(${-10 + i * 9})`} opacity={interpolate(age, [14, 26], [1, 0], clamp)}>
              <text textAnchor="middle" fontFamily={font} fontSize={50} fontWeight={900} fill="#FFF4D6" stroke="#1E1B18" strokeWidth={9} paintOrder="stroke">{words.knock}</text>
            </g>
          );
        }) : null}
        {notify ? [0, 8, 15, 21, 27, 33].map((delay, i) => {
          const age = frame - notify.frame - delay;
          if (age < 0) return null;
          const pop = spring({ frame: age, fps, config: { damping: 14, stiffness: 190 } });
          const y = 1188 - i * 30 - age * 0.35;
          return (
            <g key={delay} transform={`translate(${874 + (i % 2) * 16} ${y}) scale(${pop})`} opacity={interpolate(age, [34, 46], [1, 0], clamp)}>
              <rect x={-66} y={-13} width={132} height={27} rx={9} fill="#fff" stroke="#1E1B18" strokeWidth={2} />
              <circle cx={-52} cy={1} r={6} fill="#D7263D" />
              <text x={-40} y={6} fontFamily={font} fontSize={17} fontWeight={700} fill="#1E1B18">{words.reactions[i]}</text>
            </g>
          );
        }) : null}
      </svg>
    </AbsoluteFill>
  );
};

/** Small phone-style time stamp that drops in at the top of a scene. */
export const TimeLabel: React.FC<{ text?: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!text) return null;
  const drop = spring({ frame: frame - 5, fps, config: { damping: 13, stiffness: 170 } });
  const typed = text.slice(0, Math.max(0, Math.floor((frame - 8) * 1.1)));
  const hand = frame * -14;
  return (
    <div style={{ position: "absolute", top: 230, left: 130, display: "flex", transform: `translateY(${(drop - 1) * 190}px)`, opacity: Math.min(1, drop) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 30px 14px 20px", borderRadius: 50, background: "rgba(18,18,22,0.9)", border: "2px solid rgba(255,255,255,0.28)", boxShadow: "0 10px 30px rgba(0,0,0,0.45)" }}>
        <svg width={44} height={44} viewBox="-22 -22 44 44">
          <circle r={19} fill="none" stroke="#fff" strokeWidth={4} />
          <path d="M0 0 V-12" stroke="#fff" strokeWidth={4} strokeLinecap="round" transform={`rotate(${hand})`} />
          <path d="M0 0 H8" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
        </svg>
        {/* The hidden full text keeps the pill from resizing while it types. */}
        <div style={{ display: "grid", font: `700 40px/1.2 ${font}`, color: "#fff", whiteSpace: "pre" }}>
          <span style={{ gridArea: "1 / 1", visibility: "hidden" }}>{text}</span>
          <span style={{ gridArea: "1 / 1" }}>{typed}</span>
        </div>
      </div>
    </div>
  );
};

/**
 * Big hook text in the upper middle, below the top UI zone, so the opening reads with the sound off.
 * Words wrapped in *stars* turn red and never split across lines; `|` forces a line break, and lines that
 * would not fit shrink the text. Each word pops in, and the block fades out at the end of the event.
 */
export const TitleCard: React.FC<{ scene: EpisodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const card = scene.events.find((e) => e.type === "title" && frame >= e.frame && frame < e.frame + e.durationInFrames);
  if (!card) return null;
  const age = frame - card.frame;
  const fade = interpolate(card.frame + card.durationInFrames - frame, [0, 5], [0, 1], clamp);
  const lines = String(card.value).split("|").map((line) =>
    line.split("*").flatMap((part, i) => (i % 2 === 1 ? [{ text: part.trim(), red: true }] : part.split(" ").filter(Boolean).map((text) => ({ text, red: false })))).filter((w) => w.text)
      // Punctuation right after a *starred* word stays attached to it instead of floating as its own word.
      .reduce<{ text: string; red: boolean; tail?: string }[]>((out, w) => {
        if (out.length && /^[.,!?:;]+$/.test(w.text)) out[out.length - 1] = { ...out[out.length - 1], tail: w.text };
        else out.push(w);
        return out;
      }, []));
  const longest = Math.max(...lines.map((words) => words.map((w) => w.text).join(" ").length));
  const size = lines.length > 1 ? Math.min(96, Math.floor(1000 / (longest * 0.62))) : 96;
  const outline = "-4px -4px 0 #1E1B18, 4px -4px 0 #1E1B18, -4px 4px 0 #1E1B18, 4px 4px 0 #1E1B18, 0 6px 0 #1E1B18, 0 10px 30px rgba(0,0,0,0.85)";
  let index = 0;
  return (
    <div style={{ position: "absolute", top: 320, left: 130, right: 230, display: "flex", justifyContent: "center", opacity: fade }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "16px 34px 22px", borderRadius: 30, border: "4px solid #FF2436", background: "rgba(16,10,12,0.82)", boxShadow: "0 0 40px rgba(255,36,54,0.35), 0 14px 40px rgba(0,0,0,0.55)", transform: `scale(${spring({ frame: age, fps, config: { damping: 14, stiffness: 180 } })})` }}>
      {lines.map((words, row) => (
        <div key={row} style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 22px" }}>
          {words.map((word) => {
            const pop = spring({ frame: age - index++ * 4, fps, config: { damping: 12, stiffness: 210 } });
            return (
              <span key={index} style={{ display: "inline-block", whiteSpace: "nowrap", font: `900 ${size}px/1.12 ${font}`, color: word.red ? "#FF3B4C" : "#fff", textShadow: outline, transform: `translateY(${(1 - pop) * 40}px) scale(${0.85 + 0.15 * pop})`, opacity: Math.min(1, Math.max(0, pop)) }}>{word.text}{word.tail ? <span style={{ color: "#fff" }}>{word.tail}</span> : null}</span>
            );
          })}
        </div>
      ))}
      </div>
    </div>
  );
};

/** Running score in the top right ("VORHERSAGE 1/3"): the latest `counter` event stays until the scene ends. */
export const Counter: React.FC<{ scene: EpisodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const card = scene.events.filter((e) => e.type === "counter" && frame >= e.frame).at(-1);
  if (!card) return null;
  const pop = spring({ frame: frame - card.frame, fps, config: { damping: 11, stiffness: 220 } });
  return (
    <div style={{ position: "absolute", top: 230, right: 230, transform: `scale(${0.6 + 0.4 * pop})`, transformOrigin: "100% 0", opacity: Math.min(1, pop) }}>
      <div style={{ padding: "14px 28px", borderRadius: 50, background: "rgba(18,18,22,0.92)", border: "4px solid #FFD84D", boxShadow: "0 0 26px rgba(255,216,77,0.45)", font: `900 44px/1.1 ${font}`, color: "#FFD84D", letterSpacing: 1 }}>{String(card.value)}</div>
    </div>
  );
};

/** Short green pop-up in the middle of the frame ("+10 Sekunden") for `durationSec`. */
export const Stamp: React.FC<{ scene: EpisodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const card = scene.events.find((e) => e.type === "stamp" && frame >= e.frame && frame < e.frame + e.durationInFrames);
  if (!card) return null;
  const age = frame - card.frame;
  const pop = spring({ frame: age, fps, config: { damping: 9, stiffness: 240 } });
  const fade = interpolate(card.frame + card.durationInFrames - frame, [0, 5], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", top: 560, left: 0, right: 0, display: "flex", justifyContent: "center", opacity: fade }}>
      <div style={{ padding: "12px 34px", borderRadius: 24, background: "#1FA45A", border: "5px solid #1E1B18", transform: `scale(${pop}) rotate(-4deg)`, font: `900 70px/1.1 ${font}`, color: "#fff", textShadow: "0 4px 0 #1E1B18" }}>{String(card.value)}</div>
    </div>
  );
};

/** Closing call to action over a darkened picture. */
export const EndCard: React.FC<{ scene: EpisodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const card = scene.events.find((e) => e.type === "endCard");
  if (!card || frame < card.frame) return null;
  const age = frame - card.frame;
  const words = String(card.value).split(" ");
  const shine = interpolate(age, [18, 40], [-300, 1300], clamp);
  return (
    <AbsoluteFill style={{ background: `rgba(8,4,6,${interpolate(age, [0, 10], [0, 0.72], clamp)})`, justifyContent: "center", alignItems: "center" }}>
      <div style={{ position: "relative", overflow: "hidden", maxWidth: 720, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 24px", padding: "46px 54px", borderRadius: 34, border: "5px solid #FF2436", background: "rgba(16,10,12,0.94)", boxShadow: "0 0 60px rgba(255,36,54,0.55)", transform: `scale(${spring({ frame: age, fps, config: { damping: 13, stiffness: 150 } })})` }}>
        {words.map((word, i) => {
          const pop = spring({ frame: age - 6 - i * 3, fps, config: { damping: 11, stiffness: 200 } });
          return (
            <span key={i} style={{ display: "inline-block", font: `900 82px/1.25 ${font}`, color: i >= words.length - 2 ? "#FF3B4C" : "#fff", transform: `translateY(${(1 - pop) * 50}px)`, opacity: Math.min(1, Math.max(0, pop)) }}>{word}</span>
          );
        })}
        <div style={{ position: "absolute", top: 0, bottom: 0, left: shine, width: 120, background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.35), transparent)" }} />
      </div>
    </AbsoluteFill>
  );
};

/**
 * Progress panel at the top of every scene ("NOCH 360 TAGE", "GLOW-UP 3%", "KASSE 0 €"): a reason to
 * keep watching and to follow. A `hud` event {key, value, bar?} changes one item; the change pops and
 * its bar slides to the new value. Rendered once for the whole episode, so values carry across scenes.
 * A change with `countdown` (seconds) starts a ticking clock (m:ss) that runs down in real time, or reaches
 * 0:00 exactly when the scene named in `zeroAt` begins; the last 10 seconds turn red and pulse.
 * An item with `hidden: true` stays off screen until its first change. An item with `meter: true` is a vertical gauge
 * on the left edge instead (a thermometer that fills from green to red with `bar`, its label underneath).
 */
export const Hud: React.FC<{ items?: HudItem[]; scenes: EpisodeScene[] }> = ({ items, scenes }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!items?.length) return null;
  const startOf = (id?: string) => scenes.find((s) => s.id === id)?.startFrame;
  const changes = scenes.flatMap((s) => s.events.filter((e) => e.type === "hud").map((e) => ({ at: s.startFrame + e.frame, ...(e.value as unknown as { key: string; value: string; bar?: number; countdown?: number; zeroAt?: string }) })))
    .sort((a, b) => a.at - b.at);
  const state = (item: HudItem) => {
    let value = item.value;
    let bar = item.bar;
    let prevBar = item.bar;
    let since = -Infinity;
    for (const c of changes) {
      if (c.key !== item.key || c.at > frame) continue;
      prevBar = bar;
      value = c.value;
      bar = c.bar ?? bar;
      since = c.at;
    }
    return { value, bar, prevBar, since };
  };
  const meters = items.filter((i) => i.meter);
  return (
    <>
    {meters.map((item, n) => {
      const { bar, prevBar, since } = state(item);
      if (item.hidden && since === -Infinity) return null;
      const pop = since === -Infinity ? 1 : spring({ frame: frame - since, fps, config: { damping: 9, stiffness: 160 } });
      const level = Math.max(0, Math.min(1, interpolate(pop, [0, 1], [prevBar ?? bar ?? 0, bar ?? 0], clamp)));
      const hot = level > 0.66 ? "#FF3B3B" : level > 0.33 ? "#FFB020" : "#3DD164";
      const kick = 1 + 0.12 * Math.max(0, 1 - (frame - since) / 8);
      const H = 560;
      return (
        <div key={item.key} style={{ position: "absolute", left: 46 + n * 96, top: 560, width: 70, display: "flex", flexDirection: "column", alignItems: "center", gap: 10, transform: `scale(${kick.toFixed(3)})`, transformOrigin: "50% 100%" }}>
          <div style={{ position: "relative", width: 44, height: H, borderRadius: 22, background: "rgba(255,255,255,0.92)", border: "4px solid #1E1B18", boxShadow: "0 6px 18px rgba(0,0,0,0.25)", overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 6, right: 6, bottom: 6, height: `calc(${(100 * level).toFixed(1)}% - 12px)`, minHeight: 20, borderRadius: 16, background: `linear-gradient(0deg, #3DD164, ${hot})` }} />
          </div>
          <span style={{ font: `900 22px/1 ${font}`, color: "#fff", letterSpacing: 1, textTransform: "uppercase", WebkitTextStroke: "6px #1E1B18", paintOrder: "stroke fill" }}>{item.label}</span>
        </div>
      );
    })}
    <div style={{ position: "absolute", top: 230, left: 130, right: 230, display: "flex", justifyContent: "center", gap: 14 }}>
      {items.filter((i) => !i.meter).map((item) => {
        let value = item.value;
        let bar = item.bar;
        let prevBar = item.bar;
        let since = -Infinity;
        let clock: { at: number; from: number; end: number } | undefined;
        for (const c of changes) {
          if (c.key !== item.key || c.at > frame) continue;
          prevBar = bar;
          value = c.value;
          bar = c.bar ?? bar;
          since = c.at;
          const zero = startOf(c.zeroAt);
          clock = c.countdown ? { at: c.at, from: c.countdown, end: zero !== undefined && zero > c.at ? zero : c.at + c.countdown * fps } : undefined;
        }
        if (item.hidden && since === -Infinity) return null;
        let urgent = false;
        let tick = 0;
        if (clock) {
          const left = Math.max(0, clock.from * (1 - (frame - clock.at) / (clock.end - clock.at)));
          const whole = Math.ceil(left - 1e-6);
          value = `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
          urgent = whole <= 10;
          tick = left % 1;
        }
        const pop = since === -Infinity ? 1 : spring({ frame: frame - since, fps, config: { damping: 9, stiffness: 200 } });
        const shownBar = bar === undefined ? undefined : interpolate(pop, [0, 1], [prevBar ?? bar, bar], clamp);
        const accent = urgent ? "#FF3B3B" : item.color ?? "#FFD84D";
        const beat = urgent ? 1 + 0.1 * Math.max(0, tick * 4 - 3) : 1;
        return (
          <div key={item.key} style={{
            minWidth: 230, padding: "8px 18px 10px", borderRadius: 18, background: "rgba(16,14,24,0.88)",
            border: `3px solid ${accent}`, boxShadow: since === -Infinity ? undefined : `0 0 ${Math.round(30 * (1 - Math.min(1, (frame - since) / 20)))}px ${accent}`,
            transform: `scale(${(beat * (1 + 0.18 * Math.max(0, 1 - (frame - since) / 8))).toFixed(3)})`, display: "flex", flexDirection: "column", gap: 4,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 14, whiteSpace: "nowrap" }}>
              <span style={{ font: `800 24px/1 ${font}`, color: "rgba(255,255,255,0.78)", letterSpacing: 1, textTransform: "uppercase" }}>{item.label}</span>
              <span style={{ font: `900 34px/1 ${font}`, color: accent }}>{value}</span>
            </div>
            {shownBar === undefined ? null : (
              <div style={{ height: 12, borderRadius: 6, background: "rgba(255,255,255,0.18)", overflow: "hidden" }}>
                <div style={{ width: `${(100 * shownBar).toFixed(1)}%`, height: "100%", borderRadius: 6, background: `linear-gradient(90deg, #4CD964, ${accent})` }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
    </>
  );
};
