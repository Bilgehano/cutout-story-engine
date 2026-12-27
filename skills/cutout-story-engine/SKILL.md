---
name: cutout-story-engine
description: Make vertical animated shorts using React/SVG in 2D or Code to Video (C++) in 3D. Use for cutout-story-engine Studio setup or upgrades, choosing a series or standalone project, reusing library assets, studying Reels, TikToks, Shorts or uploaded clips for 2D and 3D styles, researching trends, pitching stories, writing or comparing viral hooks for youth Shorts, Reels and TikTok, planning or revising an episode, choosing a cpp-3d-styles look, rendering a locked script, reviewing or accepting a render, archiving a script, analysing posted results, or resuming a video workflow ("what's next?"). Supports Studio and legacy .cutout-engine.json projects.
license: MIT
---

# Cutout Story Engine

Plan the story and shooting script (`create`), produce a voiced 1080x1920, 30 FPS episode (`video`) and review the actual export (`review`). Each project owns its series data, sources and media.

## Workflows

`/setup`, `/research`, `/create`, `/video`, `/review` and `/results` name workflows, not required client commands. In GitHub Copilot (including GPT-6.3 Astra), route plain requests such as "use cutout-story-engine to review this render" through the same table as plugin commands. Open only the selected workflow.

| User wants | Workflow |
| --- | --- |
| Start in a new folder, install Agent Reach for story research, connect ElevenLabs or vidIQ, update the engine | `workflows/setup.md` |
| Find a Studio project, reuse assets or connect a private library | `references/studio.md` |
| Find, compare or save 2D or 3D styles from public posts or supplied clips, including a follow-up upload | `references/styles.md` → **Study a reference** |
| Research a topic, find trends or viral formats, suggest three story ideas, or write/critique hooks without editing an episode | `workflows/research.md` |
| Start a series or standalone story, select a 3D style, develop an idea, plan the next episode or revise a script | `workflows/create.md` |
| "Make the video": build missing characters/sets and render the locked script | `workflows/video.md` |
| Review, accept, archive or prepare a share kit for a rendered episode | `workflows/review.md` |
| How a posted episode performed: TikTok or Instagram numbers, screenshots, "how did it do?" | `workflows/results.md` |
| Compare with reference or viral videos, or find out why an episode underperformed | `references/benchmark.md` (measure, compare, then `/create` the rewrite) |

Resolve `<skill>` to the directory containing this `SKILL.md`, including when loaded from a plugin or `.github/skills/`. Quote paths with spaces. `workflows/`, `references/`, `scripts/init.mjs`, `scripts/studio.mjs` and `assets/` are inside this skill. Resolve other paths and commands from the selected working directory, never the skill tree.

**Speak like a collaborator.** On a bare "create" or "let's make a video" with no pending decision, first ask what the creator wants to make in their language. A few words are enough. Wait before setup checks, tools or technical choices. With a brief, go straight to `workflows/create.md`. Run commands yourself; ask about story and appearance in everyday language, not folders, IDs or workflow names.

**One project folder is one format.** Resolve continuity (`standalone` or `serial`) separately from appearance (`cel` for 2D style recipes or `cpp3d` for native 3D). Preserve legacy `lowpoly` SVG projects. Use the creator's references before offering styles. Reuse `series.json` on later requests.

**3D selection, creation, revision, render or review:** load `references/cpp3d.md` and follow the pinned **Code to Video (C++)** skill for the entire film. The SVG art contracts, automatic camera, transitions and effects pack below apply only to `cel` and `lowpoly`.

## Keep the workflow moving

Finish every authorized step, including checks and local saves, before handing back. At each decision **ask the next concrete question now** in the creator's language (`ask_user` when available). State what is ready and what a yes will do. Offer a pause. Wait for the answer, then load the selected workflow and continue immediately to the next decision. Never make the creator type "what's next?" or repeat a choice. Respect a limited request (e.g. hooks only), a decline or a stop.

| Decision point | Handoff |
| --- | --- |
| Setup complete | Ask whether to explore ideas or start from a brief. |
| Pitches ready | Ask which numbered idea to script. Carry the choice straight into `/create`. |
| Script presented | Ask to approve this version and proceed to `/video` or revise it. Identify any paid audio separately. |
| Stills checked, production not yet approved | Ask for one render and separate permission for any new paid audio. Skip permission already granted for this version. |
| Render complete | Continue directly into local `/review` on this MP4. Show it with the verdict and ask whether to accept and archive it or request changes. |
| Export explicitly accepted | Finish `/review` steps 3-4 together: continuity, archive, share kit and results template. Verify and report the saved paths and counts. |
| Package complete | Posting belongs to the creator. Ask whether to wait for metrics, analyse supplied results or start another story. Start `/results` only with real post data. After analysis ask whether to apply the findings to the next story. |

**Resume** on "continue", "what's next?" or a short answer: use the last pending decision and the selected project's `session -- summary`. For a locked Studio plan run `npm run session -- status` and follow `next`: `video` needs production approval, `check-attempt` requires inspection under the revision rules, `review` needs the current export verdict, `archive` or `share` means finish missing acceptance work, `await-results` means the local package is complete. For a draft resume `/create`. A lock, an old episode number, a file or a status hint is not consent. Ask if the pending decision or version is unclear. Never repeat a render, paid call or completed handoff just to resume.

**Studio delivery.** Only finished MP4 and cover PNG copies belong in `2D-Series`, `2D-Standalone` and `3D`. Use the delivery paths in `references/studio.md` for handoff. Work in `.engine/projects/` and keep the library under `.engine/Library/`.

**Internal `out/` layout.** Nothing lies loose in `out/`:

| Path | Holds |
| --- | --- |
| `out/episode-N/episode_N.mp4` | the current render of episode N (written by `npm run produce`) |
| `out/episode-N/sheet.png` | its contact sheet (written by `npm run sheet`) |
| `out/episode-N/cover.png` | its cover still (a printed frame in 3D; a title composition in 2D) |
| `out/episode-N/qa/` | QA stills of that episode (`start.png`, `mid.png`, `end.png`, any extra checks) |
| `out/episode-N/revisions/` | earlier renders and sheets; `produce` moves the previous ones here with a timestamp |
| `out/characters/<Id>.png` | character sheets and checks (`<Id>_check.png`) |
| `out/environments/<Id>.png` | set stills and checks (`<Id>_check.png`) |

## Before any workflow

**Library language.** Write all new and updated `Studio/.engine/Library/` entries and reusable `research/` records in English, regardless of the conversation or episode language. This includes file names, catalogue descriptions, reports, indexes, worksheet names and cells, hook examples and notes. Preserve source identifiers, URLs, dates, metrics and actual audience scope. Before handing off, check every changed file and worksheet for untranslated labels or prose. Reply in the creator's language; keep scripts, dialogue and on-screen story text in the episode language.

1. **Find the project.** For `/setup` follow `workflows/setup.md` directly. If the workspace contains `Studio/.studio.json` or is inside a Studio, follow **Select a project** in `references/studio.md` before any episode commands. A legacy folder with `.cutout-engine.json` outside Studio stays in place. If neither exists, stop and request `/setup`.
2. **Keep the engine current.** Run `node "<skill>/scripts/init.mjs" --sync` in the shared `Studio/.engine` or the legacy project. Project `open` refreshes its own working files. Report replacements briefly. If dependencies changed run `npm install` only in the shared engine or legacy project. Fix the skill, not a generated copy.
3. **Read the creator profile** `~/.cutout-story-engine/profile.json` if it exists: `rules` are this creator's standing preferences for every series (for example "thoughts never whispered"). They apply like `series.json` rules; series rules win on conflict.
4. **Read the project's `AGENTS.md` once.** It is the non-negotiable constitution: setup gatekeeper, code-driven art, show-don't-tell, the three speech modes and mandatory visual QA.

## Gates and audit

`session -- lock` enforces the plan gates before any credits are spent (playbook section 0). Only the creator can waive a plan gate. `produce` measures brightness, darkness, colour and silence once. Report missed targets honestly; a measurement is not an instruction to change the take.

**One approved plan, one full render.** Inspect cheap stills first. After production, note cosmetic issues and keep the MP4. For a serious defect or failed attempt, describe the impact and proposed fix, then wait for explicit approval before changing anything. Never infer approval from a review request. Follow `/video` for a single approved retry; changing audio needs separate permission. Never bypass this by deleting outputs, clearing caches, starting another episode or invoking Remotion directly for a full render.

**Local review by default.** Only use Gemini when the creator explicitly requests it for the specified media and agrees to send it to Google. An existing key is not consent. Optional analysis never blocks the normal workflow or authorizes a revision.

## Automatic direction (`scripts/direct.mjs`)

The SVG engine applies these before lint and render:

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

SVG canvas: **1080x1920 (9:16), 30 FPS**, composited in Remotion. `cel` (default) is a `3px #1E1B18` outline with flat cel shading (one base tone + one shadow tone + optional highlight); `lowpoly` uses flat-shaded SVG planes (`Box`, `Facets`, `shade` in `backgrounds/layer.tsx`). No imported footage, raster reference layers or external generative image/video APIs.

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
| `/create` | `references/formats.md`, `references/storytelling.md`, `references/screenwriting.md`, `references/sound.md` |
| SVG `/video` | `references/characters.md` or `references/environments.md`, only when that kind of asset is missing |
| SVG `/review` | `references/animation.md`, `references/storytelling.md` (section 8) |
| Benchmark | `references/benchmark.md` |
| `/results` | `references/platforms.md` |

## Token discipline

- Do not re-read a file already in context. Do not open `node_modules`, `package-lock.json`, `public/`, `out/*.json` or other episodes.
- Use `npm run session -- summary` for continuity instead of reading old plans or components.
- Use `--scale=0.5 --log=error` for new asset stills. Reuse the MP4, sheet and audit for review.
- Keep status reports short. Do not print file contents back to the user (the `/create` story presentation is the exception).
