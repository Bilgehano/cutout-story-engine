# /review

Review the existing MP4 locally. For `look: "cpp3d"`, follow **Review** in `references/cpp3d.md` alongside these checks. For SVG, read `references/animation.md` and `references/storytelling.md` section 8. Review never starts production, edits the plan or art, unlocks assets, changes tags or regenerates sound.

## 1. Technical checks

1. Run `npm run session -- video` for setup, plan and asset checks. Use only its `sessions/episode-N/episode.json`, `timing.json` and `out/episode-N/episode_N.mp4`. If missing or older than the locked plan, report the mismatch and stop. A failed revision may have left the previous version intact.
2. Reuse `sessions/episode-N/audit.json` when current for this MP4. Otherwise run `npm run audit` once. Report missed thresholds and distinguish them from unreadable media. With `ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels -show_entries format=duration -of json <file>` verify 1080x1920 at 30 fps, audio when planned and duration within 0.1s of `fittedSec`.
3. Check contiguous scene ranges summing to `totalDurationInFrames`, registered character IDs and speakers, `narrator` for narration, `[{ "start": 0, "end": 999, "value": "X" }]` for thoughts and narration, and non-empty dialogue mouth cues starting at 0 with values `X A B C D E F G H`. Flag verbal narration of physical actions.

## 2. Picture and sound

- Reconstruct the incident from the export before consulting the untimed screenplay. Compare each passage to its mapped shots in the fitted timeline. Flag the first missing or misleading action and the later consequence it makes confusing. A matching shot ID proves presence, not meaning.
- Reuse `out/episode-N/sheet.png` or extract it from the MP4 with `npm run sheet -- N` if absent or stale. Inspect the opening, perspective changes, first dialogue and ending. For unclear details extract just the needed frame: `ffmpeg -v error -ss <seconds> -i <file> -frames:v 1 <still.png>`. Use the actual video, not a fresh Remotion composition.
- **Muted:** follow the whole incident in order, using the fitted timeline to inspect every turn missing from the sheet. Verify the opening clue, reactions, geography and payoff without relying on the brief. For horror compare the first visible evidence, first recognition and intended reveal against section 12 of `references/storytelling.md`. Flag early exposure, a delayed reaction or a threat that reads as comic. Check faces, layering, lip sync, captions, camera edges and safe zones (top 250px, bottom 360px).
- **Sound only:** when playback is available listen through the export for voice drift, spoken tags, masked words, mismatched distance, abrupt tails and whether the pauses land. Then compare source, reaction and cue onset together at each turn. Otherwise mark listening unverified. A continuous bed can hide a missing line from silence detection. Distinguish sampled frames from motion review. Run `references/screenwriting.md` section 9 on what the export actually conveys.
- **Optional only on explicit request:** explain that the selected media goes to Google. With permission and `GEMINI_API_KEY`, use only the requested analysis: `npm run listen -- --gemini` for sound or `npm run watch -- <file> --gemini --ask "<question>"` for picture and sound. For the stranger test use `--prompt-file scripts/prompts/stranger.txt` instead of `--ask`. No automatic retries or extra analyses. Report unavailable checks and continue locally. Verify any finding against the timeline or frames.

## 3. Verdict and continuity

Report time, impact and evidence for each material issue. Distinguish technical integrity from story, genre, performance and mix. A missing causal link, spoiled reveal or unintelligible key line blocks a creative recommendation even if every metric passes. Flag broken media, unusable sync or hidden essential text separately. State unverified checks. Propose one combined repair and wait for the creator's decision; only `/video` handles approved retries. For performance comparisons use `references/benchmark.md`.

Show the reviewed version. In Studio, verify that the MP4 and cover at **Delivery paths** in `references/studio.md` match the private originals before sharing their paths. Ask explicitly whether to accept this export, archive its script and assets locally and prepare the share kit, or request changes or pause. Approval of a script or a render attempt is not approval of the finished video.

**Only after explicit acceptance** in Studio run `npm run session -- accept` in the selected `.work`. Follow **Reuse and acceptance** in `references/studio.md` to verify the script and assets. Report used vs newly added items separately from the script; on a receipt mismatch stop and identify the mismatch without rerendering. For legacy projects only, record it manually once in `story-bible.json` `episodes`: `{ "episodeNumber", "title", "languageCode", "summary", "cliffhanger", "characters", "environments", "durationSec", "renderedAt" }`. Only for serials, mark the corresponding `series.json` arc beat `played: true`. Save explicit story lessons in `series.json` `rules`, and creator-wide preferences in `~/.cutout-story-engine/profile.json` `rules`. Do not turn an accepted imperfection into a mandatory fix.

## 4. Share kit

After acceptance write `out/episode-N/share.md` in the episode language (`references/platforms.md` sections 2-3). Never publish on behalf of the creator.

- **TikTok:** hook first, 3-6 search terms, 3-5 hashtags, a pinned discussion question and whether the episode exceeds 60 seconds. Only serials get an episode number after the hook and a series playlist.
- **Instagram:** hook, reason to send to a friend, 3-5 hashtags, pinned question, `out/episode-N/cover.png`, clean render and one alternative hook for a Trial Reel.
- **Checklist:** face visible on cover, captions inside safe zones, bright first two seconds with a spoken hook. Standalone posts promise no sequel.

Run `npm run results -- init N` if the results file is missing. Request TikTok Studio and Instagram insights at about 24 h, 72 h and 7 days for `/results` (retention, watch time, full-watch or skip rate, traffic sources, likes, comments, shares, saves and follows).

Verify the MP4, cover, script archive (Studio), `share.md` and results template before declaring the package complete. On resume preserve existing captions and metrics; finish only missing or stale work. Use **Keep the workflow moving** in `SKILL.md` for the next decision.
