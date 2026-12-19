import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { EpisodeEvent, EpisodeScene } from "../types";

/**
 * Reusable effect events. Picture effects (shake, punchZoom, freeze, particles, speedLines) act on
 * the shot; text effects (typewriter, numberPop, slam, timeCard, choice) sit above it like titles.
 * Text values mark red words with *stars*, like `title`.
 */
const clamp = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const font = "Arial, sans-serif";
const RED = "#E62328";
const outline = "-4px -4px 0 #1E1B18, 4px -4px 0 #1E1B18, -4px 4px 0 #1E1B18, 4px 4px 0 #1E1B18, 0 6px 0 #1E1B18, 0 10px 30px rgba(0,0,0,0.85)";
const active = (e: EpisodeEvent, frame: number) => frame >= e.frame && frame < e.frame + e.durationInFrames;
const of = (events: EpisodeEvent[], type: string) => events.filter((e) => e.type === type);
/** Deterministic pseudo-random number in [0, 1) for particle i, channel k. */
const rand = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const words = (text: string) => text.split("*").map((part, i) => ({ text: part, red: i % 2 === 1 }));

/** Shake and punch-zoom offsets for the whole shot at this frame. A `slam` brings its own shake. */
export const shotTransform = (events: EpisodeEvent[], frame: number): string | undefined => {
  let dx = 0;
  let dy = 0;
  let scale = 1;
  for (const e of [...of(events, "shake"), ...of(events, "slam").map((s) => ({ ...s, value: 6, durationInFrames: 8 }))]) {
    if (!active(e, frame)) continue;
    const amp = (typeof e.value === "number" ? e.value : 4) * (1 - (frame - e.frame) / e.durationInFrames);
    dx += Math.round(Math.sin(frame * 2.7 + e.frame) * amp);
    dy += Math.round(Math.cos(frame * 3.3 + e.frame) * amp);
  }
  for (const e of of(events, "punchZoom")) {
    if (frame < e.frame || frame >= e.frame + e.durationInFrames) continue;
    const from = typeof e.value === "number" ? e.value : 1.3;
    scale *= interpolate(frame, [e.frame, e.frame + e.durationInFrames], [from, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  }
  return dx || dy || scale !== 1 ? `translate(${dx}px, ${dy}px) scale(${scale})` : undefined;
};

/** The active freeze: the picture holds on its first frame, drains to grey and glitches for two frames. */
export const freezeAt = (events: EpisodeEvent[], frame: number) => {
  const e = of(events, "freeze").find((f) => active(f, frame));
  if (!e) return null;
  const age = frame - e.frame;
  const grey = interpolate(age, [0, 6], [0, 1], clamp);
  const glitch = age < 2 ? "drop-shadow(10px 0 0 rgba(255,0,60,0.75)) drop-shadow(-10px 0 0 rgba(0,220,255,0.75))" : "";
  return { frame: e.frame, filter: `grayscale(${grey}) ${glitch}`.trim(), offset: age < 2 ? (age === 0 ? 14 : -9) : 0 };
};

const Confetti: React.FC<{ age: number; length: number; coins: boolean }> = ({ age, length, coins }) => {
  const t = age / 30;
  const count = coins ? 26 : 70;
  const fade = interpolate(age, [length - 8, length], [1, 0], clamp);
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: fade }}>
      {Array.from({ length: count }, (_, i) => {
        const angle = rand(i, 1) * Math.PI * 2;
        const speed = 700 + rand(i, 2) * 1100;
        const x = 540 + Math.cos(angle) * speed * t;
        const y = 900 + Math.sin(angle) * speed * t * 0.8 + 1300 * t * t;
        const spin = (rand(i, 3) - 0.5) * 900 * t;
        if (coins) {
          const flip = Math.abs(Math.cos(t * 9 + i));
          return (
            <g key={i} transform={`translate(${x} ${y}) rotate(${spin / 4}) scale(${0.25 + 0.75 * flip} 1)`}>
              <circle r={26} fill="#F5C542" stroke="#1E1B18" strokeWidth={3} />
              <circle r={17} fill="none" stroke="#C9952A" strokeWidth={4} />
            </g>
          );
        }
        const colors = ["#FFD84D", "#F5C542", "#FFFFFF", RED, "#FFB020"];
        return <rect key={i} x={-9} y={-15} width={18} height={30} rx={3} fill={colors[i % colors.length]} transform={`translate(${x} ${y}) rotate(${spin})`} />;
      })}
    </svg>
  );
};

const Leaves: React.FC<{ age: number; length: number }> = ({ age, length }) => {
  const fade = interpolate(age, [0, 6, length - 8, length], [0, 1, 1, 0], clamp);
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: fade }}>
      {Array.from({ length: 12 }, (_, i) => {
        const x = 1180 - ((age * (9 + rand(i, 1) * 8) + rand(i, 2) * 900) % 1400);
        const y = 1250 + rand(i, 3) * 500 + Math.sin(age / 6 + i) * 40;
        return <path key={i} d="M0 -14 Q14 0 0 14 Q-14 0 0 -14 Z" fill={["#B5652A", "#D9902F", "#8A5A2B"][i % 3]} stroke="#1E1B18" strokeWidth={2} transform={`translate(${x} ${y}) rotate(${age * 8 + i * 40}) scale(1.6)`} />;
      })}
    </svg>
  );
};

/** Particles inside the shot, so a freeze stops them mid-air. */
export const Particles: React.FC<{ events: EpisodeEvent[] }> = ({ events }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {of(events, "particles").filter((e) => active(e, frame)).map((e, i) => {
        const age = frame - e.frame;
        if (e.value === "leaves") return <Leaves key={i} age={age} length={e.durationInFrames} />;
        return <Confetti key={i} age={age} length={e.durationInFrames} coins={e.value === "coins"} />;
      })}
    </>
  );
};

/** White streaks racing past the frame edges. */
export const SpeedLines: React.FC<{ events: EpisodeEvent[] }> = ({ events }) => {
  const frame = useCurrentFrame();
  if (!of(events, "speedLines").some((e) => active(e, frame))) return null;
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      {Array.from({ length: 26 }, (_, i) => {
        const y = 120 + rand(i, 1) * 1680;
        const len = 160 + rand(i, 2) * 260;
        const x = 1180 - ((frame * (70 + rand(i, 3) * 50) + rand(i, 4) * 1400) % 1500);
        const edge = y < 700 || y > 1500 || x < 200 || x > 880;
        return edge ? <line key={i} x1={x} y1={y} x2={x + len} y2={y} stroke="#fff" strokeOpacity={0.85} strokeWidth={9} strokeLinecap="round" /> : null;
      })}
    </svg>
  );
};

/** Centered text typed one character per frame; red words get an underline that draws in once typed. */
export const Typewriter: React.FC<{ scene: EpisodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const e = scene.events.find((x) => x.type === "typewriter" && active(x, frame));
  if (!e) return null;
  const shown = frame - e.frame + 1;
  let used = 0;
  const parts = words(String(e.value)).map((p) => {
    const visible = p.text.slice(0, Math.max(0, shown - used));
    const done = shown - used >= p.text.length;
    const underline = p.red && done ? interpolate(shown - used - p.text.length, [0, 6], [0, 100], clamp) : 0;
    used += p.text.length;
    return { ...p, visible, underline };
  });
  const cursor = shown <= used && Math.floor(frame / 8) % 2 === 0;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 230px 0 130px" }}>
      <div style={{ padding: "22px 34px", borderRadius: 28, background: "rgba(0,0,0,0.62)", font: `900 74px/1.2 ${font}`, color: "#fff", textAlign: "center", textShadow: "0 4px 0 #1E1B18" }}>
        {parts.map((p, i) => (
          <span key={i} style={{ color: p.red ? RED : "#fff", position: "relative", whiteSpace: "pre-wrap" }}>
            {p.visible}
            {p.red ? <span style={{ position: "absolute", left: 0, bottom: -6, height: 8, width: `${p.underline}%`, background: RED, borderRadius: 4 }} /> : null}
          </span>
        ))}
        {cursor ? <span style={{ opacity: 0.8 }}>|</span> : null}
      </div>
    </AbsoluteFill>
  );
};

/** Numbers ("7 · 13 · 21") pop in one by one with red rings, spread across the scene's event length. */
export const NumberPop: React.FC<{ scene: EpisodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const e = scene.events.find((x) => x.type === "numberPop" && active(x, frame));
  if (!e) return null;
  const items = String(e.value).split("·").map((s) => s.trim()).filter(Boolean);
  const step = Math.max(3, Math.min(5, Math.floor(e.durationInFrames / items.length)));
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "flex-end", flexDirection: "row", gap: 22, flexWrap: "wrap", padding: "0 230px 560px 130px" }}>
      {items.map((n, i) => {
        const pop = spring({ frame: frame - e.frame - i * step, fps, config: { damping: 9, stiffness: 260 } });
        return (
          <div key={i} style={{ width: 150, height: 150, borderRadius: 75, border: `8px solid ${RED}`, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${pop})`, font: `900 78px/1 ${font}`, color: "#fff", textShadow: outline }}>{n}</div>
        );
      })}
    </AbsoluteFill>
  );
};

/** A huge red word or number slamming in (300% to 100% in 5 frames) with one white flash frame. */
export const Slam: React.FC<{ scene: EpisodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const e = scene.events.find((x) => x.type === "slam" && active(x, frame));
  if (!e) return null;
  const age = frame - e.frame;
  const scale = interpolate(age, [0, 5, 8], [3, 0.94, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const text = String(e.value);
  // Fit the longest word inside the 960px safe width (heavy caps run about 0.78em wide); longer texts wrap, centred.
  const longest = Math.max(2, ...text.split(/\s+/).map((w) => w.length));
  const size = Math.min(420, Math.floor(1700 / Math.max(2, text.length)), Math.floor(960 / (longest * 0.78)));
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      {age === 5 ? <AbsoluteFill style={{ background: "#fff" }} /> : null}
      <div style={{ font: `900 ${size}px/1 ${font}`, color: RED, textAlign: "center", maxWidth: 960, transform: `scale(${scale})`, textShadow: "-8px -8px 0 #fff, 8px -8px 0 #fff, -8px 8px 0 #fff, 8px 8px 0 #fff, 0 20px 50px rgba(0,0,0,0.6)" }}>{text}</div>
    </AbsoluteFill>
  );
};

/** Full black card with white text sliding in from a horizontal blur and a clock spinning backwards. */
export const TimeCard: React.FC<{ scene: EpisodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const e = scene.events.find((x) => x.type === "timeCard" && active(x, frame));
  if (!e) return null;
  const age = frame - e.frame;
  const blur = interpolate(age, [0, 6], [26, 0], clamp);
  const shift = interpolate(age, [0, 6], [120, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const fade = interpolate(e.frame + e.durationInFrames - frame, [0, 4], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: "#000", justifyContent: "center", alignItems: "center", gap: 34 }}>
      <svg width={120} height={120} viewBox="-60 -60 120 120" style={{ opacity: fade }}>
        <circle r={52} fill="none" stroke="#fff" strokeWidth={7} />
        <line x1={0} y1={0} x2={0} y2={-34} stroke="#fff" strokeWidth={7} strokeLinecap="round" transform={`rotate(${-age * 24})`} />
        <line x1={0} y1={0} x2={22} y2={0} stroke="#fff" strokeWidth={7} strokeLinecap="round" transform={`rotate(${-age * 2})`} />
      </svg>
      <div style={{ font: `900 78px/1.2 ${font}`, color: "#fff", textAlign: "center", padding: "0 230px 0 130px", filter: `blur(${blur}px)`, transform: `translateX(${shift}px)`, opacity: fade }}>
        {words(String(e.value)).map((p, i) => <span key={i} style={{ color: p.red ? RED : "#fff" }}>{p.text}</span>)}
      </div>
    </AbsoluteFill>
  );
};

const Icon: React.FC<{ name?: string }> = ({ name }) => {
  if (name === "cream") return (
    <svg width={190} height={190} viewBox="0 0 200 200">
      <rect x={62} y={40} width={76} height={120} rx={18} fill="#F6F1E8" stroke="#1E1B18" strokeWidth={6} />
      <rect x={76} y={18} width={48} height={28} rx={8} fill="#8FC7E8" stroke="#1E1B18" strokeWidth={6} />
      <rect x={74} y={84} width={52} height={36} rx={8} fill="#8FC7E8" />
    </svg>
  );
  if (name === "razor") return (
    <svg width={190} height={190} viewBox="0 0 200 200">
      <rect x={90} y={70} width={20} height={118} rx={10} fill="#3C6FD6" stroke="#1E1B18" strokeWidth={6} />
      <rect x={42} y={30} width={116} height={46} rx={12} fill="#D9DEE6" stroke="#1E1B18" strokeWidth={6} />
      <path d="M52 64 H148" stroke="#1E1B18" strokeWidth={4} />
    </svg>
  );
  if (name === "apple") return (
    <svg width={190} height={190} viewBox="0 0 200 200">
      <path d="M100 58 C150 40 176 90 166 128 C156 168 124 184 100 172 C76 184 44 168 34 128 C24 90 50 40 100 58 Z" fill="#8CC63F" stroke="#1E1B18" strokeWidth={6} />
      <path d="M100 58 Q102 32 118 20" fill="none" stroke="#5B3A1E" strokeWidth={8} strokeLinecap="round" />
      <path d="M118 34 Q142 18 156 32 Q136 46 118 34 Z" fill="#4E9A2E" stroke="#1E1B18" strokeWidth={5} />
      <ellipse cx={70} cy={92} rx={12} ry={20} fill="#fff" opacity={0.5} />
    </svg>
  );
  if (name === "scissors") return (
    <svg width={190} height={190} viewBox="0 0 200 200">
      <path d="M96 112 L170 22" stroke="#1E1B18" strokeWidth={24} strokeLinecap="round" />
      <path d="M96 112 L170 22" stroke="#D9DEE6" strokeWidth={14} strokeLinecap="round" />
      <path d="M104 112 L30 22" stroke="#1E1B18" strokeWidth={24} strokeLinecap="round" />
      <path d="M104 112 L30 22" stroke="#C3CAD4" strokeWidth={14} strokeLinecap="round" />
      <path d="M86 132 L100 108 L114 132" stroke="#E2A33B" strokeWidth={14} fill="none" strokeLinejoin="round" />
      <circle cx={70} cy={152} r={26} fill="none" stroke="#1E1B18" strokeWidth={20} />
      <circle cx={70} cy={152} r={26} fill="none" stroke="#E2A33B" strokeWidth={12} />
      <circle cx={130} cy={152} r={26} fill="none" stroke="#1E1B18" strokeWidth={20} />
      <circle cx={130} cy={152} r={26} fill="none" stroke="#E2A33B" strokeWidth={12} />
      <circle cx={100} cy={108} r={7} fill="#1E1B18" />
    </svg>
  );
  return null;
};

/**
 * Interactive ending: two halves slide in from the sides and pulse. value:
 * { top, left, right, bottom, leftIcon?, rightIcon?, winner? } where icons are "cream", "razor", "apple" or
 * "scissors"; texts use *red*. winner ("left" | "right") makes it a result card: the losing half dims and a
 * check pops onto the winner.
 */
export const ChoiceCard: React.FC<{ scene: EpisodeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const e = scene.events.find((x) => x.type === "choice" && frame >= x.frame);
  if (!e || typeof e.value !== "object" || e.value === null) return null;
  const v = e.value as Record<string, string>;
  const age = frame - e.frame;
  const slide = interpolate(age, [0, 8], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const pulse = 1 + 0.03 * Math.sin(age / 5);
  const rich = (text = "", size: number) => (
    <span style={{ font: `900 ${size}px/1.15 ${font}`, color: "#fff", textShadow: outline }}>
      {words(text).map((p, i) => <span key={i} style={{ color: p.red ? RED : "#fff" }}>{p.text}</span>)}
    </span>
  );
  const pop = interpolate(age, [10, 18], [0, 1], { ...clamp, easing: Easing.out(Easing.back(2)) });
  const result = (side: "left" | "right") => (!v.winner ? 0 : v.winner === side ? 1 : -1);
  const scale = (side: "left" | "right") => (result(side) > 0 ? 1 + 0.08 * pop : result(side) < 0 ? 1 - 0.06 * pop : pulse);
  const half = (side: "left" | "right") => (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: 14, position: "relative",
      background: side === "left" ? "rgba(46,120,200,0.88)" : "rgba(214,60,60,0.88)", borderRadius: 32, border: "6px solid #1E1B18",
      filter: result(side) < 0 ? `grayscale(${pop}) brightness(${1 - 0.45 * pop})` : undefined,
      transform: `translateX(${(side === "left" ? -1 : 1) * 620 * slide}px) scale(${scale(side)})` }}>
      <Icon name={v[`${side}Icon`]} />
      <div style={{ width: 80, height: 80, borderRadius: 40, background: "#fff", border: "6px solid #1E1B18", display: "flex", alignItems: "center", justifyContent: "center", font: `900 50px/1 ${font}`, color: "#1E1B18" }}>{side === "left" ? "A" : "B"}</div>
      <div style={{ textAlign: "center" }}>{rich(v[side], 48)}</div>
      {result(side) > 0 ? (
        <div style={{ position: "absolute", top: 14, right: 14, width: 124, height: 124, borderRadius: 62, background: "#3DBE5A", border: "6px solid #1E1B18",
          display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${pop}) rotate(${(1 - pop) * -40}deg)` }}>
          <svg width={74} height={74} viewBox="0 0 74 74"><path d="M12 38 L30 56 L62 18" fill="none" stroke="#fff" strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
      ) : null}
    </div>
  );
  return (
    <AbsoluteFill style={{ background: "rgba(0,0,0,0.55)", padding: "330px 230px 460px 130px", gap: 30 }}>
      <div style={{ textAlign: "center", opacity: 1 - slide }}>{rich(v.top, 58)}</div>
      <div style={{ flex: 1, display: "flex", gap: 24 }}>{half("left")}{half("right")}</div>
      <div style={{ textAlign: "center", opacity: 1 - slide }}>
        <span style={{ display: "inline-block", padding: "12px 30px", borderRadius: 24, background: "rgba(0,0,0,0.7)" }}>{rich(v.bottom, 50)}</span>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Before/after split ("compare" event): the "before" picture wipes in from the left to the middle over
 * 10 frames, so a centred face shows its old half next to its new half. Returns the divider position
 * (0..0.5 of the width) and the event while it runs.
 */
export const compareAt = (events: EpisodeEvent[], frame: number) => {
  const e = events.find((x) => x.type === "compare" && frame >= x.frame && frame < x.frame + x.durationInFrames);
  if (!e) return null;
  const split = 0.5 * interpolate(frame - e.frame, [0, 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return { split, value: e.value as unknown as { conditions: Record<string, string[]>; outfits?: Record<string, string>; left?: string; right?: string }, age: frame - e.frame };
};

/** Divider and the two labels of a running compare event. */
export const CompareOverlay: React.FC<{ scene: EpisodeScene; languageCode?: string }> = ({ scene, languageCode }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cmp = compareAt(scene.events, frame);
  if (!cmp) return null;
  const german = (languageCode ?? "de").startsWith("de");
  const pop = spring({ frame: cmp.age - 8, fps, config: { damping: 10, stiffness: 220 } });
  const label = (text: string, side: "left" | "right", color: string) => (
    <div style={{ position: "absolute", top: 300, [side]: 60, transform: `scale(${pop}) rotate(${side === "left" ? -4 : 4}deg)`,
      padding: "10px 28px", borderRadius: 20, background: color, border: "5px solid #1E1B18",
      font: `900 58px/1.1 ${font}`, color: "#fff", textShadow: "0 4px 0 #1E1B18", textTransform: "uppercase" }}>{text}</div>
  );
  const x = 1080 * cmp.split;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: 0, bottom: 0, left: x - 9, width: 18, background: "#fff", borderLeft: "5px solid #1E1B18", borderRight: "5px solid #1E1B18" }} />
      <div style={{ position: "absolute", top: 1560, left: x - 60, width: 120, height: 120, borderRadius: 60, background: "#FFD84D", border: "6px solid #1E1B18",
        display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${pop})`, font: `900 64px/1 ${font}`, color: "#1E1B18" }}>→</div>
      {label(cmp.value.left ?? (german ? "Vorher" : "Before"), "left", "#7A7F8C")}
      {label(cmp.value.right ?? (german ? "Nachher" : "After"), "right", "#1FA45A")}
    </AbsoluteFill>
  );
};
