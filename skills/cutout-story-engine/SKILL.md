---
name: cutout-story-engine
description: Make vertical (9:16) animated story shorts (standalone du/you stories by default, or serial episodes) as 2D SVG cut-out puppet animation in a cel or low-poly look, rendered with Remotion, voiced by ElevenLabs and lip-synced with Rhubarb. Use when someone wants to create, plan, script, render or review an animated short, episode or series for TikTok, Reels or Shorts with recurring characters, starting from a few sentences, a premise or a novel summary; to set up the cut-out animation engine in a folder; or when a project contains `.cutout-engine.json`. Six workflows - setup, research, create, video, review, results - from live trend research and premise to finished MP4 and back from the platform numbers, with a writer's room pass (genre beats, suspense, subtext, twist protection), hooks, pacing, transitions and sound design built in.
license: MIT
---

# Cutout Story Engine

Turns a premise (a few sentences are enough) into finished 1080x1920, 30 FPS episodes: the series plan and each episode's story and shooting script, with the hook, pacing, transitions and sound decided by a built-in retention playbook (`create`), code-drawn React + SVG puppets and sets plus voiced, lip-synced render (`video`), and a QA pass that records continuity (`review`). Everything a series produces stays in the user's project folder; this skill only carries the engine and the rules.

## Workflows

`/setup`, `/research`, `/create`, `/video`, `/review` and `/results` in these files mean the six workflows below, however your agent starts them (a slash command such as `/cutout-story-engine:setup`, or the user asking for "setup", "plan the next episode", "render it", "review it", "how did it do?"). Open only the workflow you are running.

| User wants | Workflow |
| --- | --- |
| Start in a new folder, connect ElevenLabs, update the engine | `workflows/setup.md` |
| What breaks out in the niche now, viral formats, trends, "what should the next video be about", before a new format or monthly | `workflows/research.md` |
| A new series or episode, "how should the next episode go", story ideas, or changes to the current script | `workflows/create.md` |
| "Make the video": build missing characters/sets and render the locked script | `workflows/video.md` |
| A quality check of the rendered episode, then the share kit (captions, hashtags, cover) for posting | `workflows/review.md` |
| How a posted episode performed: TikTok or Instagram numbers, screenshots, "how did it do?" | `workflows/results.md` |
| Compare with reference or viral videos, or find out why an episode underperformed | `references/benchmark.md` (measure, compare, then `/create` the rewrite) |

Paths starting with `workflows/`, `references/`, `scripts/init.mjs` or `assets/` are inside this skill. Every other path (`src/`, `scripts/session.mjs`, `sessions/`, `series.json`, `story-bible.json`, `out/`) is inside the user's project, and commands run from the project folder.

**One project folder is one format.** By default (`series.json` `format: "standalone"`) that is an account format: one look, narrator, meter and tone, and every video its own story for strangers. A `serial` with an arc, carried-over votes and a premise line is opt-in for creators with a following audience. The user makes an empty folder for a new format or series and runs `/setup` in it; setup builds the whole skeleton there (engine code, `out/` and `sessions/` folders, `story-bible.json`, `series.template.json`, MCP config). It never creates or picks a folder itself. A folder holds exactly one `series.json`, one `story-bible.json` and that series' characters, sets, audio and renders.

**`out/` layout.** Nothing lies loose in `out/`:

| Path | Holds |
| --- | --- |
| `out/episode-N/episode_N.mp4` | the current render of episode N (written by `npm run produce`) |
| `out/episode-N/sheet.png` | its contact sheet (written by `npm run sheet`) |
| `out/episode-N/cover.png` | its cover still with the episode title card (written by `npm run cover`) |
| `out/episode-N/qa/` | QA stills of that episode (`start.png`, `mid.png`, `end.png`, any extra checks) |
| `out/episode-N/revisions/` | earlier renders and sheets; `produce` moves the previous ones here with a timestamp |
| `out/characters/<Id>.png` | character sheets and checks (`<Id>_check.png`) |
| `out/environments/<Id>.png` | set stills and checks (`<Id>_check.png`) |

## Before any workflow

1. **Find the project.** The project is the folder the user is working in. If it has no `.cutout-engine.json`, the only valid workflow is `/setup`, which installs the engine there with `node <skill>/scripts/init.mjs`.
2. **Keep the engine current.** Run `node <skill>/scripts/init.mjs --sync` from the project folder. It prints "up to date" and does nothing when the project already has this skill's engine; otherwise it replaces the changed engine files (old copies go to `.engine-backup/`, series data is never touched). If it says files were replaced, tell the user in one line; if it says dependencies changed, run `npm install`. Engine fixes belong in the skill, not in one project, because the next sync replaces them.
3. **Read the creator profile** `~/.cutout-story-engine/profile.json` if it exists: `rules` are this creator's standing preferences for every series (for example "thoughts never whispered"). They apply like `series.json` rules; series rules win on conflict.
4. **Read the project's `AGENTS.md` once.** It is the non-negotiable constitution: setup gatekeeper, SVG-only art, show-don't-tell, the three speech modes and mandatory visual QA.

## Gates and audit

`session -- lock` refuses a plan that misses the measured baseline of viral story shorts (runtime, words per second, speech share, pace, sets, the first sentence, a character in the first scene, the vote card, and in standalone videos any reference to another video), and `produce` audits every render (brightness, darkness, colour, silence; `npm run audit`, also for set stills). These are not warnings: the agent fixes the plan or the art; only the creator waives a gate in `series.json` `waivers` or `maxRuntimeSec`. Table: playbook section 0.

## Automatic direction (`scripts/direct.mjs`)

The engine applies these to every plan before lint and render, so plans stay short and the basics never depend on memory:

- **Series intro:** `series.json` `intro.scenes` open every episode; the plan sets `"intro": false` to skip it.
- **Transitions:** a scene planned as `cut` that changes set gets `whip` plus a whoosh; one with a time `label` gets `flash`. `hardCut` keeps a deliberate hard cut. Same-set cuts stay cuts.
- **Camera:** a scene with two or more characters and no planned `camera` event glides to each new speaker (face shot, 0.35s); any other scene without camera moves gets a slow 4% push-in, so no shot is static. Plan any camera event to direct the scene yourself.
- **Intro position:** `introAfter: "<scene id>"` puts the series intro after that scene (usually the hook), so the episode can open on a bright close-up.
- **Event sounds:** an event's `sfx` (`{ prompt, volume?, durationSec? }`) starts with the event and moves with it when timing is fitted. Use it for every sound that belongs to something visible (writing, a door, a slam).
- **Delivery:** lines carry `intensity` 1 (everyday, default), 2 or 3; whisper, shout or crying tags need 3 or lint warns. `produce` warns when a take is more than 4 dB louder or quieter than the speaker's usual level.

Revisions edit the plan in place: `npm run session -- set <path> <json>`, `insert <path> <json>` and `remove <path>`, where scene, character and environment ids name array items (`scenes.pred2.lines.1.intensity`, `scenes.+` appends). Then lock again. Approved, unchanged assets keep their QA across plan versions, so `/video` only rechecks new or unlocked artwork.

## Effects pack

Picture effects: `shake`, `punchZoom`, `freeze` (with desaturation and glitch), `particles` (confetti, coins, leaves), `speedLines`. Text effects: `typewriter`, `numberPop`, `slam`, `timeCard`, `choice` (A/B ending, or a result card with `winner`), `compare` (before/after split of the same shot). Transitions into a scene: `cut`, `hardCut`, `whip`, `flash`, `blink`, `bloom` (light dissolve), `glitch`, `fadeFromBlack`, `eyesOpen`; exits: `flash`, `eyesClose`, `crtOff` (TV power-off). A tilt or snap zoom is a `camera` event. Values and behaviour: `references/sound.md`. Cuts and text pops get a sound automatically and a music bed (`series.json` `music`) runs under every episode, ducked under speech; `events[].sfx` replaces an automatic sound with a specific one. Effects are seasoning: a hook can stack three or four, a quiet scene needs none.

## Shared contracts (`src/types.ts`)

Canvas: **1080x1920 (9:16), 30 FPS**, 100% React + SVG in Remotion. Look from `series.json` `look`: `cel` (default) is a `3px #1E1B18` outline with flat cel shading (one base tone + one shadow tone + optional highlight); `lowpoly` has no outlines and builds forms from flat-shaded planes (`Box`, `Facets`, `shade` in `backgrounds/layer.tsx`). No raster art, no external generative image/video APIs.

- `CharacterProps`: `pose`, `mouthShape`, `isTalking`, `eyeLook {x,y}` (-1..1), `mood`, `prevMood`, `moodBlend` (0..1), `gestureIntensity`, `flip`, `colors`.
- `BackgroundProps`: `timeOfDay`, `doorState` (0..1), `phoneVibrate`, `lightFlicker` (0..1), `children` (the character slot).
- Characters live in a `CHARACTER_BOX` of 600x1200 SVG units; the bottom-center of the box is the foot anchor placed on `CHARACTER_FLOOR_Y` (1500px). Draw with `viewBox="0 0 600 1200"`, `width="100%"`, `height="100%"`.
- Moods: `neutral | happy | sad | angry | surprised | worried`. Poses: `standing | sitting_desk | lying_floor`.
- Registries (`src/components/characters/index.ts`, `src/components/backgrounds/index.ts`) are automatic: every `<Component>.tsx` exporting `export const <Component>` is registered under that name, and `component` must equal `id`. Never edit the registries. Generated characters and environments belong to the series and stay out of version control; the shared helpers `rig.tsx` and `layer.tsx` are engine files.
- On-screen words the engine draws itself (knock lettering, chat reactions) follow the episode `languageCode` via `src/components/locale.ts`; spoken lines are always written in the episode language.

## References (load on demand)

| Workflow | Read |
| --- | --- |
| `/research` | `references/formats.md` |
| `/create` | `references/formats.md`, `references/storytelling.md`, `references/screenwriting.md`, `references/sound.md` |
| `/video` | `references/characters.md` or `references/environments.md`, only when that kind of asset is missing |
| `/review` | `references/animation.md`, `references/storytelling.md` (section 8) |
| Benchmark | `references/benchmark.md` |
| `/results` | `references/platforms.md` |

## Token discipline

- Do not re-read a file already in context. Do not open `node_modules`, `package-lock.json`, `public/`, `out/*.json` or other episodes.
- Use `npm run session -- summary` for continuity instead of reading old plans or components.
- Render QA stills with `--scale=0.5 --log=error`; one sheet per asset; at most 2 fix rounds, then report what is left.
- Keep status reports short. Do not print file contents back to the user (the `/create` story presentation is the exception).
