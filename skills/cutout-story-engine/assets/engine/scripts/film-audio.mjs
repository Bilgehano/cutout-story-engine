import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Code to Video's audio unit writes 48 kHz interleaved stereo float32, exactly 1600 pairs per frame.
export function mixFilm(episode, output, loudness) {
  const { music, scenes, totalDurationInFrames: frames } = episode;
  const stride = 2 * 1600;
  const mix = new Float32Array(frames * stride);
  const pcm = ["-ar", "48000", "-ac", "2", "-f", "f32le"];
  const levels = new Float32Array(frames).fill(music?.volume ?? 0);
  function add(file, start, length, gain, loop = false) {
    if (length <= 0) return;
    const raw = execFileSync("ffmpeg", ["-v", "error", "-i", path.join("public", file),
      "-t", String(length / 30), ...pcm, "pipe:1"], { maxBuffer: length * stride * 4 + 65536 });
    if (!raw.length) throw new Error(`Empty audio: ${file}`);
    const samples = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
    const n = loop ? length * stride : Math.min(samples.length, length * stride);
    for (let i = 0; i < n; i++) {
      const volume = typeof gain === "number" ? gain : gain[Math.floor(i / stride)];
      mix[start * stride + i] += samples[i % samples.length] * volume;
    }
  }
  for (const s of scenes) {
    const end = s.startFrame + s.durationInFrames;
    if (s.ambienceFile) add(s.ambienceFile, s.startFrame, s.durationInFrames, 0.18, true);
    for (const cue of s.sfx) {
      add(cue.file, s.startFrame + cue.startFrame, Math.min(cue.durationInFrames, s.durationInFrames - cue.startFrame), cue.volume ?? 0.85);
    }
    for (const line of s.segments) {
      const start = s.startFrame + line.startFrame;
      add(line.audioFile, start, Math.min(line.durationInFrames, end - start), 1);
      if (music) levels.fill(music.volume * music.duck, Math.max(0, start - 3), start + line.durationInFrames);
    }
  }
  if (music) {
    for (const s of scenes) if (s.musicMute) levels.fill(0, s.startFrame, s.startFrame + s.durationInFrames);
    let level = levels[0];
    for (let i = 0; i < frames; i++) {
      level += (levels[i] - level) * (levels[i] < level ? 0.35 : 0.12);
      levels[i] = level * Math.min(1, (frames - i) / Math.min(20, frames));
    }
    add(music.file, 0, frames, levels, true);
  }
  execFileSync("ffmpeg", ["-y", "-v", "error", ...pcm, "-i", "pipe:0", "-af",
    `loudnorm=I=${loudness}:TP=-1.5:LRA=11,alimiter=limit=0.84:level=false:latency=1,aresample=48000,apad,atrim=end_sample=${frames * 1600}`,
    ...pcm, output], { input: Buffer.from(mix.buffer) });
  if (fs.statSync(output).size !== mix.byteLength) throw new Error("C++ audio does not match the fitted edit clock.");
}
