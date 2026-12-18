# Speech, sound and events

What to put on screen and when is in `storytelling.md`; this file is the vocabulary the engine understands.

## 1. Speech modes and lip-sync isolation

| `lineType`  | Voice                          | Rhubarb | Speaker mouth      | Other characters | Arms / gestures |
| ----------- | ------------------------------ | ------- | ------------------ | ---------------- | --------------- |
| `dialogue`  | `character.voiceId`            | YES     | cues, `isTalking`  | `X`, not talking | none            |
| `thought`   | `character.voiceId`            | NO      | `X`, `isTalking=false` | `X`          | none; use `eyeLook` + `mood` |
| `narration` | `narratorVoiceId`, speaker `"narrator"` | NO | all `X`            | all `X`          | none            |

`produce.mjs` writes `[{ "start": 0, "end": 999, "value": "X" }]` for `thought` and `narration`. `EpisodeComposition.tsx` additionally enforces closed mouths at render time: only a `dialogue` segment of the matching `speakerId` can yield a non-`X` shape or `isTalking={true}`.

Thought beats should be paired with `mood`/`eyeLook` events so the viewer sees the thinking. Characters never use speech gestures; acting is eyes, brows, mood, posture and camera.

**Through a wall or door:** a line with `space: "wall"` sounds muffled through plaster, `"door"` thin and boxy through a wooden door; `"monster"` (or `"doorMonster"`) pitches the take down into a deep distorted monster voice. series.json `captionThoughts: false` leaves thought lines uncaptioned (filtered after the tempo change, no new credits).

**Captions:** every spoken line is captioned from the provider timestamps, in short phrases. `highlight: true` shows the caption in yellow (hook, reveal, vow); `caption: false` hides it (background chatter). A speaker who is off screen (a voice through a door) is a `dialogue` line whose speaker is not in `characters`; no mouth moves.

## 2. Show, Don't Tell standards

Never voice physical actions or ambient events. Convey them with three channels:

1. **Ambience** (`scene.ambience`): one looping ElevenLabs sound-generation prompt per scene, e.g. `"quiet bedroom at night, faint distant traffic, soft room tone"`. Mixed at volume 0.18. Present-day scenes only; one bed per location.
2. **SFX** (`scene.sfx[]`): `{ prompt, atSec, durationSec }`, one cue per physical event, mixed at 0.85. Prompts are concrete and short: `"single slow heavy heartbeat, close and muffled, chest resonance"`, `"two soft knuckle knocks on a wooden door"`, `"one dull body thud on a carpeted floor"`.
3. **Visual events** (`scene.events[]`): `{ type, atSec, durationSec?, characterId?, value?, sfx? }`. A sound that belongs to a visible action goes in that event's `sfx` (`{ prompt, volume?, durationSec? }`), so it starts exactly with the picture; `scene.sfx` is for sounds with nothing on screen to sync to.

**Never generate:** crowd laughter, cheering or applause; phone vibrations, beeps, monitor tones or flatlines in a hook; whooshes to fill silence. They sound synthetic and cost more retention than they add. Laughter is shown, not heard: smug faces, chat messages, a climbing reaction counter.

| event            | value                                         | effect                                           |
| ---------------- | --------------------------------------------- | ------------------------------------------------ |
| `phoneVibrate`   | `true` (window = `durationSec`, default 1.5s) | background phone prop shakes                      |
| `doorState`      | `"open" \| "ajar" \| "closed"` or 0..1        | door swings via spring                            |
| `lightFlicker`   | window = `durationSec` (default 2s)           | lamp brightness flickers                          |
| `characterEnter` | `"left" \| "right"` (+ `characterId`)         | character hidden until `atSec`, then springs in   |
| `eyeLook`        | `center/left/right/up/down/phone` or `{x,y}`  | eased pupil move, held until the next `eyeLook`   |
| `mood`           | a mood name                                   | eyebrow/face blend, held until the next `mood`    |
| `jump`           | none                                          | 12-frame startle hop                              |
| `eyes`           | `open \| closed` (+ `characterId`)            | holds the eyelids                                 |
| `standUp`        | none (+ `characterId`, pose `lying_floor`)    | rises to standing over `durationSec`              |
| `fall`           | none (+ `characterId`)                        | drops from standing to the floor                  |
| `walk`           | target x (0..1) (+ `characterId`)             | walks there over `durationSec`                    |
| `camera`         | `{x, y, zoom}` in canvas px, zoom 1..6        | glides from the previous framing to this one      |
| `knock`          | none                                          | "knock" lettering at the door, in the episode language |
| `notify`         | none                                          | chat reactions pop up over the phone              |
| `title`          | text, `*word*` red, `\|` line break, max 60 chars | big hook text in the upper middle for `durationSec` |
| `counter`        | text, max 30 chars                            | score pill top right ("VORHERSAGE 1/3"); the latest one stays to the scene end |
| `stamp`          | text, max 30 chars                            | short green pop-up in the middle for `durationSec` |
| `prop`           | a set-specific action name                    | passed to the set as `cues` while active (for example `writing`) |
| `mouthAlong`     | none (+ `characterId`)                        | that character silently mouths the active dialogue line |
| `shake`          | px, default 4 (max 20)                        | the shot shakes, fading out over `durationSec` |
| `punchZoom`      | start scale, default 1.3 (max 4)              | the shot punches from that scale back to 100% |
| `freeze`         | none                                          | picture, camera and particles hold on this frame, drain to grey, two glitch frames; plan no dialogue under it |
| `particles`      | `confetti`, `coins` or `leaves`               | burst from the centre (confetti, coins) or leaves blowing across; a freeze stops them mid-air |
| `speedLines`     | none                                          | white streaks racing past the frame edges |
| `typewriter`     | text with `*red*` words, max 80               | centred text typed one character per frame; red words get an underline |
| `numberPop`      | `"7 · 13 · 21"`                              | numbers pop in one by one with red rings, below the face |
| `slam`           | short text or number                          | huge red text slams in (300% to 100%) with a white flash frame and its own shake |
| `timeCard`       | text, max 80                                  | full black card, text slides in from a blur, a clock spins backwards ("12 Stunden vorher") |
| `choice`         | `{ top, left, right, bottom, leftIcon?, rightIcon?, winner? }` | A/B halves slide in and pulse (icons: `cream`, `razor`, `apple`, `scissors`); `winner` (`"left"` or `"right"`) turns it into a result card (loser dims, check on winner); hold it at least 1s |
| `endCard`        | text                                          | closing call to action over a darkened picture    |
| `compare`        | `{ conditions: {id: [...]}, outfits?: {id: outfit}, left?, right? }` | before/after split: the same shot wipes in from the left with the "before" conditions and outfits, a divider and two labels ("Vorher"/"Nachher" by default); centre the face for a half-and-half face |

A camera at zoom `z` shows the set only while `540/z <= x <= 1080-540/z` and `960/z <= y <= 1920-960/z`; outside that it shows the black past the set.

## 3. Scene settings

| Field        | Values                                       | Effect |
| ------------ | -------------------------------------------- | ------ |
| `perspective`| `present \| memory`                          | memories render darker, black and white, with a vignette |
| `transition` | `cut \| blink \| flash \| fadeFromBlack \| eyesOpen` | how the scene starts |
| `exit`       | `flash \| eyesClose`                          | how the scene ends |
| `effect`     | `heartAttack \| dying`                        | heartbeat-synced blur, red pulses, tunnel vision and an ECG line; the close-up heart-attack opening for `heartAttack` |
| `label`      | text                                         | small phone-style time stamp at the top ("Vor 3 Tagen") |
| `music`      | `false`                                      | mutes the music bed in this scene |

## 4. Timeline

The plan fixes every cue's scene-relative start and duration; round times to 30 FPS and leave explicit silence between speech slots. `npm run produce` fits the speech slots to the recorded audio: a longer take pushes every later cue in the scene back by the same amount, and more than 0.35s of trailing silence in a slot is trimmed. The plan file stays as written; `sessions/episode-N/timing.json` lists each change. `--keep-timing` renders the plan exactly and fails on an overflow.

## 5. Music bed, automatic sounds and loudness

- **Music.** Plan `music` (default: `series.json` `music`): `{ prompt }` generates an instrumental bed with ElevenLabs Music (`POST /v1/music`, `force_instrumental`), cached in `public/music/` by prompt and length (rounded up to 10s); `{ file }` uses a track in `public/` instead. `produce` levels the bed from loudness: `gapDb` (default 6) under the voice between lines and `underDb` (default 11) under it while anyone speaks, measured from the track, so any file is heard the same way (the old fixed volume 0.2 x duck 0.4 sat about 20 dB under the narrator and nobody heard it). `fixedLevel: true` uses `volume`/`duck` as written. Ducking starts 3 frames before a line and releases over about half a second. The track needs drums and a beat (100-130 bpm); a drone or pad reads as "no music". A failed generation is a produce warning, not an error.
- **Automatic sounds.** `direct` adds a cut sound to every scene after the first (by transition) and a pop, impact, ding, reveal or rewind to titles, stamps, counters, numberPop, slam, punchZoom, hud, choice, compare and timeCard. Each uses one fixed prompt, so it is generated once per project. A planned sound within 0.15s wins; `sfx: false` on an event or `autoSfx: false` on the plan turns it off; `hardCut` has no cut sound.
- **Loudness.** The finished MP4 is normalised to -14 LUFS (loudnorm) and limited to -1.5 dBFS peaks.
