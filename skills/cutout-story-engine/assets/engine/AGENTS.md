# AGENTS.md - Workspace Constitution

For setup, trend research, story planning, rendering, render QA or posted video metrics, load the **cutout-story-engine** skill. Its `SKILL.md` routes requests to `/setup`, `/research`, `/create`, `/video`, `/review` or `/results`. Use the same workflows for plain requests in GitHub Copilot (including Astra). If the skill is missing, ask the user to install or enable it before proceeding. Read only the selected workflow and its references. Engine documentation, code, comments and JSON keys are written in English; spoken lines and on-screen story text use the episode language.

## 1. Hard `/setup` Gatekeeper

Before executing `/create`, `/video`, `/review` or `/results`, verify that ALL of these exist:

In Studio, follow `references/studio.md` in the skill. Run episode commands only in the selected project's `.work`. Resolve `.setup-complete` and `.env` below from `Studio/.engine`; keep the story bible, series settings and cast project-local.

- `.setup-complete` with the MCP verification receipt; `/create` must also pass its live, read-only MCP check
- `.env` containing a non-empty `ELEVENLABS_API_KEY`
- `story-bible.json`
- `bin/rhubarb` (or `bin/rhubarb.exe` on Windows)

If ANY are missing: **HALT IMMEDIATELY**, list exactly what is missing, and instruct the user to run `/setup` first. Do not write code, audio or scripts.

After setup, `/create` owns every creative decision. The newest numbered `sessions/episode-N` **within the chosen project** is active, even if unfinished. `/video` builds missing puppets and sets, checks their stills and renders the locked plan without interviews or creative substitutions. Route unresolved planning decisions to `/create`. Only after explicit acceptance, run `npm run session -- accept` in Studio to record continuity and save reusable assets locally. Never upload automatically.

## 2. Code-Driven Art

External generative image/video APIs are strictly forbidden. Render at `1080x1920` (9:16 vertical), `30 FPS`. For `series.json` `look: "cpp3d"`, follow the skill's `references/cpp3d.md` and the pinned Code to Video (C++) skill for planning, native rendering and review. All characters, sets, animation and camera belong to the C++ film. Use React + SVG and Remotion only for `cel` and legacy `lowpoly`. Use ElevenLabs only for speech, sound effects, ambience and music. Review locally unless the creator explicitly opts into sending specific media to Gemini for analysis.

## 3. Style-Only Reference Policy (`refs/`)

Inspect supplied images and `refs/` for style, not as raster layers. Use `series.json` `look` and `styleNotes` for palette, proportions, line work, shading and depth. `cel` uses flat comic shading; `lowpoly` uses faceted SVG shapes to suggest 3D. Give each character a distinct silhouette and identity.

## 4. Show, Don't Tell (Zero Action Narration)

Characters and the storyteller MUST NEVER verbally describe physical actions, device notifications, footsteps, door movements or ambient events (never "My phone vibrates", never "The door opens"). Convey actions through **sound effects (`sfx`)**, **scene ambience (`ambience`)** and synchronized **animation (`events`)**.

## 5. 3-Mode Speech & Lip-Sync Rule

Every script segment is exactly one of:

- `"dialogue"`: spoken aloud by a character (`character.voiceId`). Rhubarb lip-sync runs; only that character's mouth moves (no speech gestures), except a character with a planned `mouthAlong` event, who silently mouths the same words as a visual gag.
- `"thought"`: a character's inner monologue (`character.voiceId`). The character's mouth MUST stay closed (`mouthShape="X"`, `isTalking=false`); the character reacts only via `eyeLook` and `mood` eyebrows.
- `"narration"`: spoken by the Storyteller (`narratorVoiceId`, speaker `"narrator"`). ALL character mouths MUST stay closed (`mouthShape="X"`, `isTalking=false`).

## 6. Mandatory Visual QA

Inspect a PNG still of each new or edited asset before production. Compare against the supplied style; fix blocking defects together using stills, not full videos. Keep approved assets. After the first production pass, report small discrepancies without changing the output. Even a serious defect requires explicit creator approval for another render and separate permission for new paid audio. `/review` is read-only with respect to media.

## Operating Notes

- `out/` layout: `out/episode-N/` holds `episode_N.mp4`, `sheet.png`, `qa/` stills and `revisions/` (earlier renders and sheets); `out/characters/<Id>.png` and `out/environments/<Id>.png` hold asset QA stills. Put nothing loose in `out/`.

- Never commit or print secrets. `.env`, `story-bible.json`, `refs/`, `bin/`, generated characters/environments, audio caches, `src/data/` and `out/` are git-ignored.
- Audio is cached by SHA-256; re-renders after animation tweaks must cost 0 ElevenLabs credits. Never delete `public/audio`, `public/sfx` or `public/ambience` caches without asking.
- Cast only characters registered in `story-bible.json`; never invent a `voiceId`.
- Run `npm run typecheck` after changing TypeScript.
