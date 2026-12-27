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

Round cues to 30 FPS. In `direction: "authored"` a shorter recording leaves the planned slot, lead, gaps and tail intact. An overflow moves cues starting at or after the slot end together. `cutTail` explicitly shortens tails unless `holdEnd` is set. Automatic plans tighten spare time: mark a pause before a line with `hold: true` and a final reaction with `holdEnd: true`. `timing.json` lists adjustments. `--keep-timing` keeps individual slots and fails on overflow.

`intent` guides the writer; only `tags`, clean words, language, model and voice settings direct the take. Use one stable voice and a compatible delivery tag through a continuous beat. V3 cannot receive neighbouring-text hints. In authored mode it joins contiguous lines in the same scene only when their delivery fields (including intent) match and no intervening event, effect or held boundary needs the split. Use one line for one thought in the first place. Check the transition between takes for changes in identity, accent and emotion.

## 5. Music bed, automatic sounds and loudness

- **Music is optional.** Plan `music` overrides `series.json` music. `{ prompt }` generates a cached instrumental; `{ file }` uses a track in `public/`. The default bed sits `gapDb` 10 below speech between lines and `underDb` 16 below it during speech. `fixedLevel: true` uses explicit `volume`/`duck`. Use scene `music: false` to expose a sound or silence. All scenes muted skips music generation.
- **Mix.** For authored plans a cue overlapping fitted speech defaults to 0.35 instead of 0.85. Explicit `volume` wins. Keep important impacts clear of key words. Allow 0.5-30s within the shot for an event sound. Check the decay against the cut.
- **Automatic sounds.** Off for authored and native plans unless `autoSfx: true`. Automatic SVG uses transition and graphic accents unless `autoSfx: false`. A sound within 0.15s takes priority. `sfx: false` on an event suppresses its accent; `hardCut` skips the cut sound.
- **Loudness.** The finished MP4 is normalised to -14 LUFS (loudnorm) and limited to -1.5 dBFS peaks.
