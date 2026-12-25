import type React from "react";

export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;
export const VIDEO_FPS = 30;

/** Every character is drawn inside this box; its bottom-center is the foot anchor. */
export const CHARACTER_BOX = { width: 600, height: 1200 } as const;
/** Y coordinate (px from top of the 1080x1920 canvas) of the floor line. */
export const CHARACTER_FLOOR_Y = 1500;

export const OUTLINE_COLOR = "#1E1B18";
export const OUTLINE_WIDTH = 3;

export type MouthShape = "X" | "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";
export type Mood =
  | "neutral"
  | "happy"
  | "sad"
  | "angry"
  | "surprised"
  | "worried";
export type Pose = "standing" | "sitting_desk" | "lying_floor";
export type TimeOfDay = "day" | "sunset" | "night";
export type LineType = "dialogue" | "thought" | "narration";
export type GestureIntensity = "calm" | "moderate" | "expressive";

export type MouthCue = { start: number; end: number; value: MouthShape };

export type CharacterProps = {
  pose: Pose;
  mouthShape: MouthShape;
  isTalking: boolean;
  /** Pupil offset, each axis in [-1, 1]. */
  eyeLook: { x: number; y: number };
  mood: Mood;
  prevMood: Mood;
  /** 0..1 spring progress from prevMood to mood. */
  moodBlend: number;
  gestureIntensity?: GestureIntensity;
  /** Named outfit from the plan; undefined means the default look. */
  outfit?: string;
  /** Visible states such as "acne" or "tired"; several can apply at once. */
  conditions?: string[];
  /** 0 = eyes open, 1 = shut. */
  eyesClosed?: number;
  /** 0..1 rise from the floor; only used with the lying_floor pose. */
  standUp?: number;
  walking?: boolean;
  /** No speech gestures or head tilt. */
  still?: boolean;
  /** Mirror the character horizontally. */
  flip?: boolean;
  /** Optional color overrides (hair, skin, outfit, ...). */
  colors?: Record<string, string>;
};

export type BackgroundProps = {
  timeOfDay: TimeOfDay;
  /** 0 = closed, 1 = fully open. */
  doorState: number;
  phoneVibrate: boolean;
  /** 1 = lamp at full brightness, lower values dim the lamp. */
  lightFlicker: number;
  /** Values of the scene's `prop` events active at this frame: set-specific prop actions such as "writing". */
  cues?: string[];
  /** Frames since each active cue started, so a set can animate the action. */
  cueFrames?: Record<string, number>;
  /** The characterSlot layer: characters are rendered between mid and foreground. */
  children?: React.ReactNode;
};

export type CharacterComponent = React.FC<CharacterProps>;
export type BackgroundComponent = React.FC<BackgroundProps>;

export type EventType =
  | "phoneVibrate"
  | "doorState"
  | "lightFlicker"
  | "characterEnter"
  | "eyeLook"
  | "mood"
  | "jump"
  | "eyes"
  | "standUp"
  | "fall"
  | "walk"
  | "camera"
  | "knock"
  | "notify"
  | "endCard"
  | "title"
  | "counter"
  | "stamp"
  | "prop"
  | "mouthAlong"
  | "shake"
  | "punchZoom"
  | "freeze"
  | "particles"
  | "speedLines"
  | "typewriter"
  | "numberPop"
  | "slam"
  | "timeCard"
  | "choice"
  | "hud"
  /** Before/after split: value { conditions: {id: [...]}, outfits?, left?, right? } draws the left half "before". */
  | "compare";

export type EpisodeEvent = {
  type: EventType;
  /** Frame relative to the scene start. */
  frame: number;
  durationInFrames: number;
  characterId?: string;
  value?: string | number | boolean | { x: number; y: number; zoom?: number } | Record<string, string>;
};

export type EpisodeSegment = {
  captions?: {text: string; start: number; end: number; words?: {text: string; start: number; end: number}[]}[];
  highlight?: boolean;
  index: number;
  lineType: LineType;
  speakerId: string;
  text: string;
  audioFile: string;
  /** Frame relative to the scene start. */
  startFrame: number;
  durationInFrames: number;
  audioDurationSec: number;
  mouthCues: MouthCue[];
};

export type EpisodeSfx = {
  volume?: number;
  file: string;
  startFrame: number;
  durationInFrames: number;
};

export type SceneCharacter = {
  characterId: string;
  pose: Pose;
  /** Horizontal anchor as a fraction of the canvas width (0..1). */
  x: number;
  flip?: boolean;
  gestureIntensity?: GestureIntensity;
  outfit?: string;
  conditions?: string[];
};

export type BackgroundPlate = { src: string; frames: number };

export type EpisodeScene = {
  plate?: BackgroundPlate;
  /** "whip": fast sideways swish into the scene (same moment, new angle or place). */
  transition?: "cut" | "hardCut" | "blink" | "flash" | "fadeFromBlack" | "eyesOpen" | "whip" | "glitch" | "bloom";
  exit?: "flash" | "eyesClose" | "crtOff";
  effect?: "heartAttack" | "dying";
  /** Small time stamp shown at the top of the scene. */
  label?: string;
  perspective?: "present" | "memory";
  id: string;
  environmentId: string;
  timeOfDay: TimeOfDay;
  /** The music bed is silent in this scene. */
  musicMute?: boolean;
  ambienceFile: string | null;
  characters: SceneCharacter[];
  startFrame: number;
  durationInFrames: number;
  segments: EpisodeSegment[];
  sfx: EpisodeSfx[];
  events: EpisodeEvent[];
};

/** One entry of the progress panel (days left, glow-up, money); `bar` 0..1 draws a progress bar. `meter: true` draws the item as a vertical gauge on the left edge (an embarrassment or danger meter) instead of a top panel, filled with `bar` from green to red. */
export type HudItem = { key: string; label: string; value: string; bar?: number; color?: string; hidden?: boolean; meter?: boolean };

/** Background music under the whole episode: `volume` between lines, `volume * duck` under speech. */
export type EpisodeMusic = { file: string; volume: number; duck: number };

export type EpisodeData = {
  episodeNumber: number;
  languageCode: string;
  music?: EpisodeMusic;
  hud?: HudItem[];
  /** Colour grade of the picture (not captions or HUD): 1 = as drawn, below 1 calmer colours (series.json saturation). */
  saturation?: number;
  fps: number;
  width: number;
  height: number;
  totalDurationInFrames: number;
  scenes: EpisodeScene[];
};

export const emptyEpisode: EpisodeData = {
  episodeNumber: 0,
  languageCode: "en",
  fps: VIDEO_FPS,
  width: VIDEO_WIDTH,
  height: VIDEO_HEIGHT,
  totalDurationInFrames: 30,
  scenes: [],
};
