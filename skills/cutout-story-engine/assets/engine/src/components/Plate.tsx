import React from "react";
import { AbsoluteFill, Img, Loop, OffthreadVideo, staticFile } from "remotion";
import type { BackgroundPlate } from "../types";

export const Plate: React.FC<BackgroundPlate> = ({ src, frames }) => (
  <AbsoluteFill>
    {frames === 1 ? <Img src={staticFile(src)} style={{ width: "100%" }} /> : (
      <Loop durationInFrames={frames}>
        <OffthreadVideo src={staticFile(src)} muted style={{ width: "100%" }} />
      </Loop>
    )}
  </AbsoluteFill>
);
