import React from "react";

export type CaptionWord = {text: string; start: number; end: number};
export type CaptionChunk = {text: string; start: number; end: number; words?: CaptionWord[]};

/**
 * Big centre captions, two or three words at a time: the word being spoken lights up yellow
 * (red on a highlighted line: a hook, reveal or vow), and each new chunk pops in. They sit below
 * the faces and above the platform UI, so they read with the sound off. Under a choice card (the low prop)
 * they move below the card.
 */
export const Subtitle: React.FC<{cue?: CaptionChunk; time: number; emphasis?: boolean; low?: boolean}> = ({cue, time, emphasis, low}) => {
  if (!cue) return null;
  const words = cue.words?.length ? cue.words : [{text: cue.text, start: cue.start, end: cue.end}];
  const pop = Math.min(1, Math.max(0, (time - cue.start) / 0.12));
  const scale = 0.8 + 0.2 * (1 - (1 - pop) ** 3) + 0.04 * Math.sin(Math.PI * pop);
  const active = words.findIndex((w, i) => time >= w.start && time < (words[i + 1]?.start ?? Infinity));
  return (
    <div style={{position: "absolute", left: 70, right: 70, top: low ? 1460 : 1190, display: "flex", justifyContent: "center"}}>
      <div style={{
        display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 22px", maxWidth: "100%",
        transform: `scale(${scale.toFixed(3)})`,
        font: "900 84px/1.08 'Arial Black', Impact, 'Helvetica Neue', Arial, sans-serif",
        textTransform: "uppercase", letterSpacing: 1, textAlign: "center",
      }}>
        {words.map((w, i) => (
          <span key={i} style={{
            color: i === active ? (emphasis ? "#FF4040" : "#FFD84D") : emphasis ? "#FFD84D" : "#FFFFFF",
            WebkitTextStroke: "12px #111", paintOrder: "stroke fill",
            textShadow: "0 6px 0 rgba(0,0,0,0.55)",
            transform: i === active ? "scale(1.08)" : undefined, display: "inline-block",
          }}>{w.text}</span>
        ))}
      </div>
    </div>
  );
};
