---
name: cutout-story-engine
description: Make vertical animated story shorts for TikTok, Reels or Shorts using React/SVG, optional hybrid C++ 3D sets, Remotion, ElevenLabs and Rhubarb. Use for cutout-story-engine setup or upgrades including Agent Reach, researching trends or pitching original shorts, planning or revising a standalone story or serial episode, choosing a cpp-3d-styles look, rendering a locked script, reviewing a render, or analysing posted video results. In a `.cutout-engine.json` project, route these requests to setup, research, create, video, review or results.
license: MIT
---

# Cutout Story Engine

Turns a premise (a few sentences are enough) into finished 1080x1920, 30 FPS episodes: the series plan and each episode's story and shooting script, with the hook, pacing, transitions and sound decided by a built-in retention playbook (`create`), code-drawn React + SVG puppets and sets plus voiced, lip-synced render (`video`), and a QA pass that records continuity (`review`). Everything a series produces stays in the user's project folder; this skill only carries the engine and the rules.

## Workflows

`/setup`, `/research`, `/create`, `/video`, `/review` and `/results` name workflows, not required client commands. In GitHub Copilot (including GPT-6.3 Astra), route plain requests such as "use cutout-story-engine to review this render" through the same table as plugin commands. Open only the selected workflow.

| User wants | Workflow |
| --- | --- |
| Start in a new folder, install Agent Reach for story research, connect ElevenLabs or vidIQ, update the engine | `workflows/setup.md` |
| Research a topic, find trends or viral formats, suggest three story ideas without starting an episode | `workflows/research.md` |
| Start a series or standalone story, select a hybrid 3D style, develop an idea, plan the next episode or revise a script | `workflows/create.md` |
| "Make the video": build missing characters/sets and render the locked script | `workflows/video.md` |
| A quality check of the rendered episode, then the share kit (captions, hashtags, cover) for posting | `workflows/review.md` |
| How a posted episode performed: TikTok or Instagram numbers, screenshots, "how did it do?" | `workflows/results.md` |
| Compare with reference or viral videos, or find out why an episode underperformed | `references/benchmark.md` (measure, compare, then `/create` the rewrite) |

Resolve `<skill>` to the directory containing this `SKILL.md`, including when loaded from a plugin or `.github/skills/`. Quote paths with spaces. Paths starting with `workflows/`, `references/`, `scripts/init.mjs` or `assets/` are inside this skill. Every other path (`src/`, `scripts/session.mjs`, `sessions/`, `research/`, `series.json`, `story-bible.json`, `out/`) is inside the user's project, and commands run from the project folder.

**One project folder is one format.** `/setup` prepares the user's folder. The first `/create` resolves continuity (`standalone` recommended or `serial`) separately from appearance (`cel` comic or `cpp3d` hybrid 3D). Preserve legacy `lowpoly` SVG projects. Use the creator's references before offering styles. Reuse the choices in `series.json` on later requests.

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

1. **Find the project.** The project is the folder the user is working in. Without `.cutout-engine.json`, stop and request `/setup` unless already running it. For `/setup`, follow `workflows/setup.md` directly; it checks the folder before installing or upgrading.
2. **Keep the engine current.** For other workflows run `node "<skill>/scripts/init.mjs" --sync` from the project folder. It prints "up to date" and does nothing when the project already has this skill's engine; otherwise it replaces the changed engine files (old copies go to `.engine-backup/`, series data is never touched). If it says files were replaced, tell the user in one line; if it says dependencies changed, run `npm install`. Engine fixes belong in the skill, not in one project, because the next sync replaces them.
3. **Read the creator profile** `~/.cutout-story-engine/profile.json` if it exists: `rules` are this creator's standing preferences for every series (for example "thoughts never whispered"). They apply like `series.json` rules; series rules win on conflict.
4. **Read the project's `AGENTS.md` once.** It is the non-negotiable constitution: setup gatekeeper, code-driven art, show-don't-tell, the three speech modes and mandatory visual QA.

## Gates and audit

`session -- lock` enforces the plan gates before any credits are spent (playbook section 0). Only the creator can waive a plan gate. `produce` measures brightness, darkness, colour and silence once. Report missed targets honestly; a measurement is not an instruction to change the take.

**One approved plan, one full render.** Inspect cheap stills first. After production, note cosmetic issues and keep the MP4. For a serious defect or failed attempt, describe the impact and proposed fix, then wait for explicit approval before changing anything. Never infer approval from a review request. Follow `/video` for a single approved retry; changing audio needs separate permission. Never bypass this by deleting outputs, clearing caches, starting another episode or invoking Remotion directly for a full render.

**Local review by default.** Only use Gemini when the creator explicitly requests it for the specified media and agrees to send it to Google. An existing key is not consent. Optional analysis never blocks the normal workflow or authorizes a revision.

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

Canvas: **1080x1920 (9:16), 30 FPS**, composited in Remotion. Look from `series.json` `look`: `cel` (default) is a `3px #1E1B18` outline with flat cel shading (one base tone + one shadow tone + optional highlight); `lowpoly` uses flat-shaded SVG planes (`Box`, `Facets`, `shade` in `backgrounds/layer.tsx`). `cpp3d` adds locally rendered C++ plates behind transparent SVG sets. No imported footage, raster reference layers or external generative image/video APIs.

- `CharacterProps`: `pose`, `mouthShape`, `isTalking`, `eyeLook {x,y}` (-1..1), `mood`, `prevMood`, `moodBlend` (0..1), `gestureIntensity`, `flip`, `colors`.
- `BackgroundProps`: `timeOfDay`, `doorState` (0..1), `phoneVibrate`, `lightFlicker` (0..1), `children` (the character slot).
- Characters live in a `CHARACTER_BOX` of 600x1200 SVG units; the bottom-center of the box is the foot anchor placed on `CHARACTER_FLOOR_Y` (1500px). Draw with `viewBox="0 0 600 1200"`, `width="100%"`, `height="100%"`.
- Moods: `neutral | happy | sad | angry | surprised | worried`. Poses: `standing | sitting_desk | lying_floor`.
- Registries (`src/components/characters/index.ts`, `src/components/backgrounds/index.ts`) are automatic: every `<Component>.tsx` exporting `export const <Component>` is registered under that name, and `component` must equal `id`. Never edit the registries. Generated characters and environments belong to the series and stay out of version control; the shared helpers `rig.tsx` and `layer.tsx` are engine files.
- On-screen words the engine draws itself (knock lettering, chat reactions) follow the episode `languageCode` via `src/components/locale.ts`; spoken lines are always written in the episode language.

## References (load on demand)

| Workflow | Read |
| --- | --- |
| `/research` | `references/formats.md`, `references/discovery.md` |
| `/create` with a new brief, not a prior selection, revision or planned beat | `references/discovery.md` in addition to the writing references |
| First hybrid 3D choice, building or restoring C++ sets | `references/hybrid-3d.md` |
| `/create` | `references/formats.md`, `references/storytelling.md`, `references/screenwriting.md`, `references/sound.md` |
| `/video` | `references/characters.md` or `references/environments.md`, only when that kind of asset is missing |
| `/review` | `references/animation.md`, `references/storytelling.md` (section 8) |
| Benchmark | `references/benchmark.md` |
| `/results` | `references/platforms.md` |

## Token discipline

- Do not re-read a file already in context. Do not open `node_modules`, `package-lock.json`, `public/`, `out/*.json` or other episodes.
- Use `npm run session -- summary` for continuity instead of reading old plans or components.
- Use `--scale=0.5 --log=error` for new asset stills. Reuse the MP4, sheet and audit for review.
- Keep status reports short. Do not print file contents back to the user (the `/create` story presentation is the exception).
