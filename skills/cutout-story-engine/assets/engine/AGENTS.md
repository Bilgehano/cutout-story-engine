# AGENTS.md - Workspace Constitution

These rules are non-negotiable. This project was installed by the **cutout-story-engine** skill; its `SKILL.md` holds the shared contracts and its four workflows (`/setup`, `/create`, `/video`, `/review`, started however your agent runs skills) hold the steps. Read the skill once, and its reference files only when a workflow lists them. Engine documentation, code, comments and JSON keys are written in English; spoken lines and on-screen story text use the episode language.

## 1. Hard `/setup` Gatekeeper

Before executing `/create`, `/video`, `/review` or `/results`, verify that ALL of these exist:

- `.setup-complete` with the MCP verification receipt; `/create` must also pass its live, read-only MCP check
- `.env` containing a non-empty `ELEVENLABS_API_KEY`
- `story-bible.json`
- `bin/rhubarb` (or `bin/rhubarb.exe` on Windows)

If ANY are missing: **HALT IMMEDIATELY**, list exactly what is missing, and instruct the user to run `/setup` first. Do not write code, audio or scripts.

After setup, `/create` owns every creative decision. The newest numbered `sessions/episode-N` is active, even if unfinished. `/video` builds missing puppets and sets, checks their stills and renders the locked plan without interviews or creative substitutions. Route unresolved planning decisions to `/create`. Generated components and audio are shared; the brief, design snapshots, timeline, stage receipts and produced episode data belong to their episode.

## 2. 100% Code-Driven SVG Architecture

External generative image/video APIs (`fal.ai`, Midjourney, Kling, Runway, etc.) are strictly forbidden. All characters and environments are modular, layered React + SVG components rendered in Remotion at `1080x1920` (9:16 vertical), `30 FPS`. The only external generative service allowed is ElevenLabs, and only for speech, sound effects, ambience and the music bed. An optional `GEMINI_API_KEY` lets `/review` have Gemini watch and listen to a finished render (`npm run watch`, `npm run listen`); it reviews and never generates assets.

## 3. Style-Only Reference Policy (`refs/`)

Images in `refs/` are strictly **art-style, line-weight and shading references**. Line weight and shading follow `series.json` `look`: `cel` (default) draws `3px #1E1B18` outlines with flat cel shading; `lowpoly` draws no outlines and builds every form from flat-shaded facets (see the skill's `references/characters.md`). NEVER clone the same face/hair across different characters unless the user explicitly asks for it. Each character gets a distinct silhouette, proportions, hair and palette.

## 4. Show, Don't Tell (Zero Action Narration)

Characters and the storyteller MUST NEVER verbally describe physical actions, device notifications, footsteps, door movements or ambient events (never "My phone vibrates", never "The door opens"). Every physical action is conveyed through ElevenLabs **Sound Effects (`sfx`)**, continuous **Scene Ambience (`ambience`)** and synchronized **Visual SVG Animations** (`events`).

## 5. 3-Mode Speech & Lip-Sync Rule

Every script segment is exactly one of:

- `"dialogue"`: spoken aloud by a character (`character.voiceId`). Rhubarb lip-sync runs; only that character's mouth moves (no speech gestures), except a character with a planned `mouthAlong` event, who silently mouths the same words as a visual gag.
- `"thought"`: a character's inner monologue (`character.voiceId`). The character's mouth MUST stay closed (`mouthShape="X"`, `isTalking=false`); the character reacts only via `eyeLook` and `mood` eyebrows.
- `"narration"`: spoken by the Storyteller (`narratorVoiceId`, speaker `"narrator"`). ALL character mouths MUST stay closed (`mouthShape="X"`, `isTalking=false`).

## 6. Mandatory Visual QA

Every newly created or edited character/environment SVG must be rendered to a PNG still via `npx remotion still` into `out/characters/` or `out/environments/` and visually inspected before you finish. Fix defects and re-render until the still is clean.

## Operating Notes

- `out/` layout: `out/episode-N/` holds `episode_N.mp4`, `sheet.png`, `qa/` stills and `revisions/` (earlier renders and sheets); `out/characters/<Id>.png` and `out/environments/<Id>.png` hold asset QA stills. Put nothing loose in `out/`.

- Never commit or print secrets. `.env`, `story-bible.json`, `refs/`, `bin/`, generated characters/environments, audio caches, `src/data/` and `out/` are git-ignored.
- Audio is cached by SHA-256; re-renders after animation tweaks must cost 0 ElevenLabs credits. Never delete `public/audio`, `public/sfx` or `public/ambience` caches without asking.
- Cast only characters registered in `story-bible.json`; never invent a `voiceId`.
- Run `npm run typecheck` after changing TypeScript.
