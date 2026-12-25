# /video

1. **Check before spending.** Run `npm run session -- status`. Stop on failure or unresolved gates. Use the active `sessions/episode-N` only. If it has `render.started`, an existing MP4 or a partial render, use the revision rules below **before editing anything**. A request to check the result goes to `/review`. Never recast or rewrite.
2. **Preflight with stills.** Inspect the plan's framing, safe areas, planned sound and the opening and ending. Check `series.json` `look` and `styleNotes` against available attachments and `refs/`. Leave approved assets alone. For `missing` assets:
   - `missing.character`: read `references/characters.md` (in this skill), draw `src/components/characters/<component>.tsx` with all planned poses, outfits and conditions as `export const <component>` (registered automatically; never edit `characters/index.ts`), inspect one `CharacterSheet`. An unlocked character is edited, not redrawn.
   - `missing.environment`: use `references/environments.md` and export the set from `src/components/backgrounds/<component>.tsx`. Inspect one `EnvironmentCheck` still with the planned character and pose, then `npm run audit -- out/environments/<Id>.png`.
   - Compare the stills to the style cues, including proportions, palette and lighting. Batch material fixes (missing layers, cropped faces, unreadable contrast, wrong style) into one correction pass and recheck only changed stills. Stop if still blocked. Do not iterate on tiny offsets.
   - Run `npm run typecheck` if TypeScript changed. Register new or changed assets with `npm run session -- finish-character` and `npm run session -- finish-environment`. `npm run session -- video` must pass. Check `ffmpeg` and `ffprobe` are available before recording.
3. **Produce once.** `npm run produce` records and fits the audio, renders and audits the MP4. `--no-render` can still spend credits; it is not a free preview. If production fails, report the stage and wait. Keep all caches and prior outputs.
4. **Inspect the actual MP4.** Read `sessions/episode-N/audit.json` and inspect `npm run sheet -- N` for the opening, captions, scene edges and ending. Use a frame from the MP4 for any unclear moment. `npm run cover -- N` creates a separate PNG; a cover issue never requires a new MP4.
5. Report the MP4 and cover paths, planned vs fitted runtime, new/cached audio counts and what was not verified. List small issues once with their timestamps. A corrupt file, missing speech, unreadable essential text or broken sync is a blocker: flag it clearly, propose one combined fix and wait. Never call a blocked output ready to publish.

## Revisions

- Minor alignment, taste, brightness or delivery differences (including a 4 dB warning) are notes, not reasons to change tags or regenerate media. Leave the original available.
- Obtain explicit approval for **one** more full pass, including after a failure. Explain what changes and whether new audio could cost credits. For visual-only approval use `npm run produce -- --approve-rerender` with cached audio. Stop on a cache miss.
- Only if the creator also approves new audio, include `--approve-audio` in that same command. Change only the requested lines/cues via `/create` and re-lock before producing. Never clear caches or use a new session to evade approval. The next retry needs fresh permission.
