# /review

Read `references/animation.md` and section 8 of `references/storytelling.md` (in this skill).

## Gatekeeper

Verify `.setup-complete`, `.env` (non-empty `ELEVENLABS_API_KEY`), `story-bible.json` and `bin/rhubarb`(`.exe`). If ANY is missing, HALT, list what is missing and tell the user to run `/setup`. Also HALT if no `out/episode-*/episode_*.mp4` exists and tell the user to run `/video`.

## Step 1 - Technical audit

1. Run `npm run session -- video`. Use only the returned episode's `out/episode-N/episode_N.mp4` and `sessions/episode-N/episode.json`. If either is missing or predates the locked plan, stop and request `/video`. Run `npm run audit`; a failing audit stops the review and goes back to `/video`. Run `ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels -show_entries format=duration -of json <file>` and verify: `1080x1920`, `30/1` frame rate, audio when planned, and duration within 0.1s of `fittedSec` in `sessions/episode-N/timing.json` (the plan's length after fitting to the recorded speech).
2. Validate this episode's `episode.json`:
   - every `"thought"` and `"narration"` segment has exactly the closed-mouth cue `[{ "start": 0, "end": 999, "value": "X" }]`;
   - every `"dialogue"` segment has non-empty Rhubarb `mouthCues` using only `X A B C D E F G H`, starting at `0`;
   - `narration` segments use speaker `"narrator"`; every `speakerId`/`characterId` is registered in `story-bible.json`;
   - scene frame ranges are contiguous and sum to `totalDurationInFrames`.
3. Scan dialogue/narration text for verbal descriptions of physical actions (Show, Don't Tell). Flag every hit.

## Step 2 - Visual frame audit

Render three stills and inspect each one visually (use frame 0 if no dialogue):

- `npx remotion still src/index.ts Episode out/episode-N/qa/start.png --props=sessions/episode-N/episode.json --scale=0.33 --log=error --frame=<first dialogue frame>`
- `npx remotion still src/index.ts Episode out/episode-N/qa/mid.png --props=sessions/episode-N/episode.json --scale=0.33 --log=error --frame=<middle frame>`
- `npx remotion still src/index.ts Episode out/episode-N/qa/end.png --props=sessions/episode-N/episode.json --scale=0.33 --log=error --frame=<last frame - 1>`

Check for: subtitle overlap with social UI zones (subtitles must sit at `bottom: 360px`; nothing important in the bottom 360px or top 250px), layer z-index bugs (characters vs. desk/foreground), facial misalignment, open mouths during thought/narration, and characters outside the canvas.

## Step 3 - Report & memory update
Play the opening, each perspective change and the final beat with sound. Compare them to the locked hooks and turns: a memory should read differently with eyes closed as well as with sound muted. Listen for mechanical repeats, masked dialogue, spoken tags or a delivery that contradicts the line. Check captions against the audio on both sides of a pause: every spoken line is captioned unless the plan sets `caption: false`, highlighted lines are yellow, and there is no bracketed direction or placeholder dots. Report the scene/time of any mismatch; distinguish a planning revision from a rendering defect. Agents cannot hear: if `.env` has `GEMINI_API_KEY`, run `npm run listen` (timestamped soundtrack critique into `sessions/episode-N/listen.md`), `npm run watch -- out/episode-N/episode_N.mp4 --prompt-file scripts/prompts/stranger.txt --out sessions/episode-N/stranger.md` (a viewer who never saw the series: would they swipe at 1, 3, 5 s, do they understand it at 5, 15, 30 s) and `npm run watch -- out/episode-N/episode_N.mp4 --out sessions/episode-N/watch.md --ask "<the episode's riskiest beats: tension, clarity, pacing, drag over 3s, whispers, unclear sounds>"`. A stranger who does not understand the episode at 15 s, or would swipe at 1 s, is a planning revision for `/create`, not a note. Verify each finding against stills or the timeline before acting, and keep only real defects. Without the key or playback, mark the listening audit unverified. Also run the writer's room table read (`references/screenwriting.md` section 9) against the render: name any line that spoils a twist or a repeated tactic that slows the middle.

When the creator sends reference videos or reports weak numbers, run `references/benchmark.md` before proposing changes. Score the episode against the playbook checklist and name the single change that would most improve retention. Report findings in a short table (check, result, details). Fix real defects (re-run `/video` pipeline only if audio changed). Once the user approves, append to `episodes` in `story-bible.json`: `{ "episodeNumber", "title", "languageCode", "summary", "cliffhanger", "characters", "environments", "durationSec", "renderedAt" }`, so future episodes keep continuity, and mark the episode's beat in `series.json` as played (`"played": true`). Write any lesson the creator gave during revisions into a rule so the next `/create` applies it without being told: about this story into `series.json` `rules`; about the creator's taste in general (voice delivery, pacing, sound choices) into `rules` of `~/.cutout-story-engine/profile.json` (create it as `{ "rules": [] }` if missing). Prefer turning a repeated correction into an engine check in the skill when it can be measured.

## Step 4 - Share kit

After the creator approves, prepare the post; the creator publishes it (posting is outward-facing: never post, schedule or sign in on their behalf). Write `out/episode-N/share.md` in the episode language, with one block per platform (`references/platforms.md` sections 2-3):

- **TikTok:** caption whose first line is this episode's hook (never "Folge N" and never the previous vote first; the episode number after it), 3-6 words people would search for, 3-5 hashtags (genre, language, series), the A/B question to pin as the first comment, the series playlist name, and whether the episode is over 60 s (Creator Rewards).
- **Instagram:** caption with the hook first and a line that invites a send to a specific person, 3-5 hashtags, the A/B question as the first comment, `out/episode-N/cover.png` as the cover, upload the clean render (never a TikTok download), and one alternative hook to test as a Trial Reel when the account is small.
- **Checklist:** cover frame face visible, captions inside the safe zone, first 2 seconds bright with a spoken hook.

Then run `npm run results -- init N` and tell the creator to send the TikTok Studio and Instagram insights screenshots at about 24 h, 72 h and 7 days (retention curve, average watch time, full-watch or skip rate, traffic sources, likes, comments, shares or sends, saves, follows) and say `/results`.
