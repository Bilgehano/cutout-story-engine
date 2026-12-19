import React from "react";
import { AbsoluteFill } from "remotion";
import { OUTLINE_COLOR } from "../../types";

export const s = { stroke: OUTLINE_COLOR, strokeWidth: 3, strokeLinejoin: "round" as const };

export const Layer: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill>
    <svg viewBox="0 0 1080 1920" width="100%" height="100%">{children}</svg>
  </AbsoluteFill>
);

/**
 * Low-poly helpers for `series.json` `look: "lowpoly"` (no outlines, forms built from flat-shaded planes).
 * `shade(hex, k)` lightens (k > 0) or darkens (k < 0) a colour; `Box` draws a block in fake 3/4 view with a
 * lit top, a base front and a shaded side; `Facets` fills a polygon as a fan of triangles around its centre,
 * each plane lit by its angle to a light from the top left, so any outline reads as a faceted solid.
 */
export const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(ch);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};

export const Box: React.FC<{ x: number; y: number; w: number; h: number; depth?: number; color: string; side?: "left" | "right" }> = ({ x, y, w, h, depth = 30, color, side = "right" }) => {
  const d = side === "right" ? depth : -depth;
  const sx = side === "right" ? x + w : x;
  return (
    <g>
      <polygon points={`${x},${y} ${x + w},${y} ${x + w + d},${y - depth * 0.6} ${x + d},${y - depth * 0.6}`} fill={shade(color, 0.28)} />
      <polygon points={`${sx},${y} ${sx + d},${y - depth * 0.6} ${sx + d},${y + h - depth * 0.6} ${sx},${y + h}`} fill={shade(color, -0.25)} />
      <rect x={x} y={y} width={w} height={h} fill={color} />
    </g>
  );
};

export const Facets: React.FC<{ points: [number, number][]; color: string; contrast?: number }> = ({ points, color, contrast = 0.22 }) => {
  const cx = points.reduce((n, p) => n + p[0], 0) / points.length;
  const cy = points.reduce((n, p) => n + p[1], 0) / points.length;
  return (
    <g>
      {points.map((p, i) => {
        const q = points[(i + 1) % points.length];
        const angle = Math.atan2((p[1] + q[1]) / 2 - cy, (p[0] + q[0]) / 2 - cx);
        const light = Math.cos(angle + (3 * Math.PI) / 4);
        return <polygon key={i} points={`${cx},${cy} ${p[0]},${p[1]} ${q[0]},${q[1]}`} fill={shade(color, light * contrast)} stroke={shade(color, light * contrast)} strokeWidth={0.6} />;
      })}
    </g>
  );
};
