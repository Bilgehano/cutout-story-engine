import React from "react";

export type CaptionWord = {text: string; start: number; end: number};
export type CaptionChunk = {text: string; start: number; end: number; words?: CaptionWord[]};

/**
 * TikTok-style captions, a few words at a time: bold white sentence-case text with a black outline,
 * the word being spoken in yellow (red on a highlighted line: a hook, reveal or vow). Each chunk fades
 * in with a small lift. They sit in the lower third, inside the phone-safe area (x 130-850: a 9:16 frame filled onto a 9:19.5 phone loses ~95 px per side, and TikTok/Reels buttons sit on the right;
 * y up to 1480), so they read with the sound off and never hide under the platform UI. Under a choice
 * card (the low prop) they move below the card.
 */
export const Subtitle: React.FC<{cue?: CaptionChunk; time: number; emphasis?: boolean; low?: boolean}> = ({cue, time, emphasis, low}) => {
  if (!cue) return null;
  const words = cue.words?.length ? cue.words : [{text: cue.text, start: cue.start, end: cue.end}];
  const pop = Math.min(1, Math.max(0, (time - cue.start) / 0.1));
  const active = words.findIndex((w, i) => time >= w.start && time < (words[i + 1]?.start ?? Infinity));
  // Long compound words (German) shrink the chunk so no word runs past the phone-safe area (700 px wide).
  const longest = Math.max(...words.map((w) => w.text.length));
  const size = Math.min(80, Math.floor(700 / (Math.max(1, longest) * 0.62)));
  return (
    <div style={{position: "absolute", left: 140, right: 240, top: low ? 1360 : 1250, display: "flex", justifyContent: "center"}}>
      <div style={{
        display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 16px", maxWidth: "100%",
        opacity: pop, transform: `translateY(${((1 - pop) * 14).toFixed(1)}px)`,
        font: `800 ${size}px/1.18 'Helvetica Neue', 'Segoe UI', Arial, sans-serif`,
        letterSpacing: 0.5, textAlign: "center",
      }}>
        {words.map((w, i) => (
          <span key={i} style={{
            color: i === active ? (emphasis ? "#FF4A4A" : "#FFE14D") : "#FFFFFF",
            WebkitTextStroke: "7px #000", paintOrder: "stroke fill",
            textShadow: "0 3px 10px rgba(0,0,0,0.6)", display: "inline-block",
          }}>{w.text}</span>
        ))}
      </div>
    </div>
  );
};
