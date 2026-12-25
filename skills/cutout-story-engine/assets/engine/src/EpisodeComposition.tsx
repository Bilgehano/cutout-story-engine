import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Freeze,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CharacterActor } from "./components/CharacterActor";
import { Plate } from "./components/Plate";
import { backgroundRegistry } from "./components/backgrounds";
import { Subtitle } from "./components/Subtitle";
import { SceneTransitions } from "./components/Transitions";
import { HeartOverlay, useHeartStyle } from "./components/HeartEffect";
import { HeartAttack } from "./components/HeartAttack";
import { ChoiceCard, CompareOverlay, NumberPop, Particles, Slam, SpeedLines, TimeCard, Typewriter, compareAt, freezeAt, shotTransform } from "./components/Effects";
import { Counter, EndCard, Hud, RoomEffects, Stamp, TimeLabel, TitleCard, cameraStyle } from "./components/Overlays";
import type {
  EpisodeData,
  EpisodeMusic,
  EpisodeEvent,
  EpisodeScene,
  Mood,
  MouthShape,
} from "./types";

const SPEECH_VOLUME = 1.0;
const SFX_VOLUME = 0.85;
const AMBIENCE_VOLUME = 0.18;

type Vec2 = { x: number; y: number };

const EYE_TARGETS: Record<string, Vec2> = {
  center: { x: 0, y: 0 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  phone: { x: 0.2, y: 1 },
};

const DOOR_TARGETS: Record<string, number> = {
  closed: 0,
  ajar: 0.35,
  open: 1,
};

const toEye = (value: EpisodeEvent["value"]): Vec2 => {
  if (typeof value === "object" && value !== null) {
    return value as Vec2;
  }
  return EYE_TARGETS[String(value)] ?? EYE_TARGETS.center;
};

const toDoor = (value: EpisodeEvent["value"]): number => {
  if (typeof value === "number") {
    return Math.min(1, Math.max(0, value));
  }
  return DOOR_TARGETS[String(value)] ?? 0;
};

const sortedEvents = (
  events: EpisodeEvent[],
  type: EpisodeEvent["type"],
  characterId?: string,
) =>
  events
    .filter(
      (e) =>
        e.type === type &&
        (characterId === undefined || e.characterId === characterId),
    )
    .sort((a, b) => a.frame - b.frame);

/** Returns the previous and current target of a held state plus a spring progress. */
const heldState = <T,>(
  events: EpisodeEvent[],
  frame: number,
  fps: number,
  initial: T,
  convert: (value: EpisodeEvent["value"]) => T,
): { prev: T; cur: T; blend: number } => {
  let prev = initial;
  let cur = initial;
  let since = -Infinity;
  for (const event of events) {
    if (event.frame > frame) {
      break;
    }
    prev = cur;
    cur = convert(event.value);
    since = event.frame;
  }
  if (since === -Infinity) {
    return { prev, cur, blend: 1 };
  }
  const blend = spring({
    frame: frame - since,
    fps,
    config: { damping: 200 },
    durationInFrames: 12,
  });
  return { prev, cur, blend };
};

const isWindowActive = (events: EpisodeEvent[], frame: number): boolean =>
  events.some(
    (e) =>
      e.value !== false &&
      frame >= e.frame &&
      frame < e.frame + e.durationInFrames,
  );

const flickerLevel = (events: EpisodeEvent[], frame: number): number => {
  if (!isWindowActive(events, frame)) {
    return 1;
  }
  const gate = ((frame * 37) % 11) / 11 > 0.45;
  const depth = ((frame * 53) % 7) / 7;
  return gate ? 1 - 0.75 * depth : 1;
};

const mouthAt = (
  scene: EpisodeScene,
  frame: number,
  fps: number,
  characterId: string,
): { mouthShape: MouthShape; isTalking: boolean } => {
  // Only "dialogue" segments may ever open a mouth; thought/narration stay closed.
  const segment = scene.segments.find(
    (s) =>
      s.lineType === "dialogue" &&
      s.speakerId === characterId &&
      frame >= s.startFrame &&
      frame < s.startFrame + s.durationInFrames,
  );
  if (!segment) {
    return { mouthShape: "X", isTalking: false };
  }
  const t = (frame - segment.startFrame) / fps;
  if (t > segment.audioDurationSec) {
    return { mouthShape: "X", isTalking: false };
  }
  const cue = segment.mouthCues.find((c) => t >= c.start && t < c.end);
  return { mouthShape: cue?.value ?? "X", isTalking: true };
};

const SceneView: React.FC<{ scene: EpisodeScene; languageCode?: string; saturation?: number }> = ({ scene, languageCode, saturation }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const Background = backgroundRegistry[scene.environmentId];
  const heart = useHeartStyle(scene);

  const door = heldState(
    sortedEvents(scene.events, "doorState"),
    frame,
    fps,
    0,
    toDoor,
  );
  const doorState = interpolate(door.blend, [0, 1], [door.prev, door.cur]);
  const phoneVibrate = isWindowActive(
    sortedEvents(scene.events, "phoneVibrate"),
    frame,
  );
  const lightFlicker = flickerLevel(
    sortedEvents(scene.events, "lightFlicker"),
    frame,
  );

  const activeSegment = scene.segments.find(
    (s) => frame >= s.startFrame && frame < s.startFrame + s.durationInFrames,
  );

  const castOf = (list: EpisodeScene["characters"]) => list.map((sceneCharacter) => {
    const id = sceneCharacter.characterId;
    const eye = heldState(
      sortedEvents(scene.events, "eyeLook", id),
      frame,
      fps,
      EYE_TARGETS.center,
      toEye,
    );
    const eyeLook = {
      x: interpolate(eye.blend, [0, 1], [eye.prev.x, eye.cur.x]),
      y: interpolate(eye.blend, [0, 1], [eye.prev.y, eye.cur.y]),
    };
    const mood = heldState<Mood>(
      sortedEvents(scene.events, "mood", id),
      frame,
      fps,
      "neutral",
      (value) => String(value) as Mood,
    );

    let offsetX = 0;
    let opacity = 1;
    const enter = sortedEvents(scene.events, "characterEnter", id)[0];
    if (enter) {
      if (frame < enter.frame) {
        opacity = 0;
      } else {
        const progress = spring({
          frame: frame - enter.frame,
          fps,
          config: { damping: 18, stiffness: 120 },
          durationInFrames: enter.durationInFrames,
        });
        const side = enter.value === "left" ? -1 : 1;
        offsetX = side * (1 - progress) * 1000;
      }
    }

    let offsetY = 0;
    for (const jump of sortedEvents(scene.events, "jump", id)) {
      const t = (frame - jump.frame) / jump.durationInFrames;
      if (t >= 0 && t <= 1) {
        offsetY -= Math.sin(Math.PI * t) * 70;
      }
    }

    // A planned "mouthAlong" lets a character silently mouth the words someone else is saying.
    const along = sortedEvents(scene.events, "mouthAlong", id).some((e) => frame >= e.frame && frame < e.frame + e.durationInFrames);
    const mouth = along && activeSegment?.lineType === "dialogue" && activeSegment.speakerId !== id
      ? mouthAt(scene, frame, fps, activeSegment.speakerId)
      : mouthAt(scene, frame, fps, id);
    const lids = heldState(sortedEvents(scene.events, "eyes", id), frame, fps, 0, (v) => (v === "closed" ? 1 : 0));
    const rising = sortedEvents(scene.events, "standUp", id)[0];
    const falling = sortedEvents(scene.events, "fall", id)[0];
    const dropped = falling
      ? interpolate(frame, [falling.frame, falling.frame + falling.durationInFrames], [1, 0], {
          extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic),
        })
      : null;
    const standUp = dropped !== null ? dropped : rising
      ? interpolate(frame, [rising.frame, rising.frame + rising.durationInFrames], [0, 1], {
          extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic),
        })
      : 0;
    let x = sceneCharacter.x;
    let walking = false;
    for (const walk of sortedEvents(scene.events, "walk", id)) {
      if (frame < walk.frame) break;
      x = interpolate(frame, [walk.frame, walk.frame + walk.durationInFrames], [x, Number(walk.value)], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      walking = frame < walk.frame + walk.durationInFrames;
    }
    return (
      <CharacterActor
        key={id}
        characterId={id}
        pose={sceneCharacter.pose}
        x={x}
        walking={walking}
        flip={sceneCharacter.flip}
        outfit={sceneCharacter.outfit}
        conditions={sceneCharacter.conditions}
        gestureIntensity={sceneCharacter.gestureIntensity}
        mouthShape={mouth.mouthShape}
        isTalking={mouth.isTalking}
        eyeLook={eyeLook}
        mood={mood.cur}
        prevMood={mood.prev}
        moodBlend={mood.blend}
        offsetX={offsetX}
        offsetY={offsetY}
        eyesClosed={interpolate(lids.blend, [0, 1], [lids.prev, lids.cur])}
        standUp={standUp}
        still
        opacity={opacity}
      />
    );
  });
  const actors = castOf(scene.characters);
  // Before/after split: the left half shows the same shot with the "before" conditions and outfits.
  const cmp = compareAt(scene.events, frame);
  const beforeActors = cmp ? castOf(scene.characters.map((c) => ({
    ...c,
    conditions: cmp.value.conditions[c.characterId] ?? c.conditions,
    outfit: cmp.value.outfits?.[c.characterId] ?? c.outfit,
  }))) : null;

  const attack = scene.effect === "heartAttack" ? scene.characters[0] : null;
  const progress = Math.min(1, frame / 14);
  // Whip: the new shot swishes in from the right with motion blur over 8 frames.
  const whip = scene.transition === "whip" ? Math.max(0, 1 - frame / 8) ** 2 : 0;
  // Glitch: four frames of sliced, colour-split jumps into the new shot.
  const glitching = scene.transition === "glitch" && frame < 4;
  const end = scene.durationInFrames - 1;
  // CRT power-off: the picture collapses to a line, then to a dot.
  const crtY = scene.exit === "crtOff" ? interpolate(frame, [end - 8, end - 4], [1, 0.012], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const crtX = scene.exit === "crtOff" ? interpolate(frame, [end - 4, end], [1, 0.02], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const frozen = freezeAt(scene.events, frame);
  const transforms = [
    whip > 0 ? `translateX(${(1080 * whip).toFixed(0)}px) skewX(${(-8 * whip).toFixed(2)}deg)` : "",
    glitching ? `translateX(${[46, -34, 22, -10][frame]}px)` : "",
    frozen?.offset ? `translateX(${frozen.offset}px)` : "",
    crtY < 1 || crtX < 1 ? `scale(${crtX}, ${crtY})` : "",
  ].filter(Boolean).join(" ");
  const time = activeSegment ? (frame - activeSegment.startFrame) / fps : -1;
  const caption = activeSegment?.captions?.find(cue => time >= cue.start && time < cue.end);
  const picture = (cast: React.ReactNode[]) => (
    <>
      <Freeze frame={frozen?.frame ?? 0} active={Boolean(frozen)}>
      <AbsoluteFill style={{ transform: shotTransform(scene.events, frame) }}>
      <AbsoluteFill style={cameraStyle(scene.events, frozen ? frozen.frame : frame)}>
      {scene.plate && <Plate {...scene.plate} />}
      {Background ? (
        <Background
          timeOfDay={scene.timeOfDay}
          doorState={doorState}
          phoneVibrate={phoneVibrate}
          lightFlicker={lightFlicker}
          cues={sortedEvents(scene.events, "prop").filter((e) => frame >= e.frame && frame < e.frame + e.durationInFrames).map((e) => String(e.value))}
          cueFrames={Object.fromEntries(sortedEvents(scene.events, "prop").filter((e) => frame >= e.frame && frame < e.frame + e.durationInFrames).map((e) => [String(e.value), frame - e.frame]))}
        >
          {cast}
        </Background>
      ) : (
        <AbsoluteFill
          style={{
            backgroundColor: "#222",
            color: "#fff",
            fontSize: 48,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          Environment "{scene.environmentId}" is not registered
        </AbsoluteFill>
      )}
      <RoomEffects events={scene.events} languageCode={languageCode} />
      </AbsoluteFill>
      <Particles events={scene.events} />
      <SpeedLines events={scene.events} />
      </AbsoluteFill>
      </Freeze>
    </>
  );
  return (
    <AbsoluteFill>
      {attack && Background ? (
        <HeartAttack
          scene={scene}
          characterId={attack.characterId}
          Background={Background}
          thinking={activeSegment?.lineType === "thought"}
          {...mouthAt(scene, frame, fps, attack.characterId)}
        />
      ) : (<>
      <AbsoluteFill style={heart}>
      {/* Whip: a heavily blurred, unmoved copy of the new shot fills the frame behind the sliding one, so the swish never reveals black. */}
      {whip > 0 ? <AbsoluteFill style={{ filter: "blur(40px) saturate(1.2)", transform: "scale(1.15)" }}>{picture(actors)}</AbsoluteFill> : null}
      <AbsoluteFill style={{
        filter: [
          scene.perspective === "memory" ? "grayscale(1) brightness(0.72) contrast(1.18)" : "",
          saturation !== undefined && saturation !== 1 ? `saturate(${saturation})` : "",
          whip > 0 ? `blur(${(28 * whip).toFixed(1)}px)` : "",
          glitching ? "drop-shadow(12px 0 0 rgba(255,0,60,0.8)) drop-shadow(-12px 0 0 rgba(0,220,255,0.8))" : "",
          frozen?.filter ?? "",
          crtY < 1 ? `brightness(${1 + (1 - crtY) * 2})` : "",
        ].join(" ").trim() || undefined,
        clipPath: scene.transition === "blink" ? `inset(${50 * (1 - progress)}% 0)` : glitching && frame % 2 === 0 ? "polygon(0 0,100% 0,100% 38%,0 38%,0 46%,100% 46%,100% 100%,0 100%)" : undefined,
        transform: transforms || undefined,
        backgroundColor: whip > 0 ? undefined : "#000",
      }}>
      {picture(actors)}
      {beforeActors && cmp ? (
        <AbsoluteFill style={{ clipPath: `inset(0 ${((1 - cmp.split) * 100).toFixed(2)}% 0 0)` }}>{picture(beforeActors)}</AbsoluteFill>
      ) : null}
      </AbsoluteFill>
      </AbsoluteFill>
      <HeartOverlay scene={scene} />
      </>)}
      <SceneTransitions scene={scene} />
      <TimeLabel text={scene.label} />
      <TitleCard scene={scene} />
      <Counter scene={scene} />
      <Stamp scene={scene} />
      <NumberPop scene={scene} />
      <Slam scene={scene} />
      <Typewriter scene={scene} />
      <TimeCard scene={scene} />
      <ChoiceCard scene={scene} />
      <CompareOverlay scene={scene} languageCode={languageCode} />
      <EndCard scene={scene} />

      {scene.segments.map((segment) => (
        <Sequence
          key={`speech-${segment.index}`}
          from={segment.startFrame}
          durationInFrames={segment.durationInFrames}
        >
          <Audio src={staticFile(segment.audioFile)} volume={SPEECH_VOLUME} />
        </Sequence>
      ))}
      {scene.sfx.map((cue, i) => (
        <Sequence
          key={`sfx-${i}`}
          from={cue.startFrame}
          durationInFrames={cue.durationInFrames}
        >
          <Audio src={staticFile(cue.file)} volume={cue.volume ?? SFX_VOLUME} />
        </Sequence>
      ))}
      {scene.ambienceFile ? (
        <Audio
          src={staticFile(scene.ambienceFile)}
          volume={AMBIENCE_VOLUME}
          loop
        />
      ) : null}

      <Subtitle cue={caption} time={time} emphasis={activeSegment?.highlight}
        low={scene.events.some((e) => e.type === "choice" && frame >= e.frame && frame < e.frame + e.durationInFrames)} />
    </AbsoluteFill>
  );
};

/**
 * The music bed runs under the whole episode: full `volume` between lines, `volume * duck` while anyone
 * speaks (ducking starts 3 frames early and releases slowly), silent in musicMute scenes, faded out at the end.
 */
const MusicBed: React.FC<{ music?: EpisodeMusic; scenes: EpisodeScene[] }> = ({ music, scenes }) => {
  const { durationInFrames, fps } = useVideoConfig();
  const levels = React.useMemo(() => {
    if (!music) return [];
    const speech = new Uint8Array(durationInFrames);
    const muted = new Uint8Array(durationInFrames);
    for (const s of scenes) {
      for (const seg of s.segments) {
        const from = s.startFrame + seg.startFrame - 3;
        const to = s.startFrame + seg.startFrame + Math.ceil(seg.audioDurationSec * fps);
        for (let f = Math.max(0, from); f < Math.min(durationInFrames, to); f++) speech[f] = 1;
      }
      if (s.musicMute) for (let f = s.startFrame; f < Math.min(durationInFrames, s.startFrame + s.durationInFrames); f++) muted[f] = 1;
    }
    const out: number[] = [];
    let level = muted[0] ? 0 : speech[0] ? music.volume * music.duck : music.volume;
    for (let f = 0; f < durationInFrames; f++) {
      const target = muted[f] ? 0 : speech[f] ? music.volume * music.duck : music.volume;
      level += (target - level) * (target < level ? 0.35 : 0.12);
      out.push(level);
    }
    const fade = Math.min(20, durationInFrames);
    for (let f = durationInFrames - fade; f < durationInFrames; f++) out[f] *= (durationInFrames - f) / fade;
    return out;
  }, [music, scenes, durationInFrames, fps]);
  if (!music) return null;
  return <Audio src={staticFile(music.file)} loop volume={(f) => levels[Math.min(levels.length - 1, Math.max(0, f))] ?? 0} />;
};

export const EpisodeComposition: React.FC<EpisodeData> = ({ scenes, languageCode, hud, music, saturation }) => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    {scenes.map((scene) => (
      <Sequence
        key={scene.id}
        from={scene.startFrame}
        durationInFrames={scene.durationInFrames}
      >
        <SceneView scene={scene} languageCode={languageCode} saturation={saturation} />
      </Sequence>
    ))}
    <Hud items={hud} scenes={scenes} />
    <MusicBed music={music} scenes={scenes} />
  </AbsoluteFill>
);
