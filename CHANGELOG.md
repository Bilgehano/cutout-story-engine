# Changelog

## Unreleased

- Write the untimed screenplay before choosing a look. Map passages to ordered shots in authored plans and reject missing, duplicated or reordered shots at lock.
- Derive runtime and pacing from the story. Keep explicit creator limits and standalone continuity, without requiring a speech quota, location changes or a fixed opening.
- Use authored direction for new plans: preserve reactions and motivated silence, protect speech against overlapping effects and keep compatible v3 lines together. Check genre, performance and readability independently of reference metrics.

## 1.18.0

- New setups create an external Studio with one shared runtime and separate 2D and 3D sections for series and standalone films. Existing projects upgrade in place.
- After explicit acceptance, verify the current export and collect only used models, motion and effect presets, matching C++ action headers, transitions and sound effects. Reuse compatible assets across projects without replacing existing artwork.
- Support optional, read-only catalogue sync from an existing private GitHub repository. Local work needs no library account and never uploads automatically.

## 1.17.0

- Route standalone and continuing 3D stories through the pinned Code to Video (C++) skill, including its filmmaking guides, 630-style catalogue, selected source studies and shot printer. Existing `cel` and `lowpoly` projects keep Remotion.
- Rehearse the native cast, sets and motion before recording. Pass fitted event, mouth and caption cues to C++, mix cached audio on the same clock and verify the encode. Keep the retry gates and report any missing independent review.

## 1.16.0

- Install and verify a pinned Agent Reach CLI during setup and upgrades in an isolated per-user Python environment. Missing Python or unavailable platforms do not block writing.
- Discover public YouTube metadata, subtitle excerpts and Reddit topics before pitching three original stories. Keep evidence and selections in the project; reuse the chosen pitch without paying for a second search.
- Reserve vidIQ for explicitly approved performance searches and video breakdowns. Separate audience anecdotes and creative ideas from measured format patterns.

## 1.15.0

- Check new assets before a single full render. Review the actual MP4 locally. Require separate approval for another render and for uncached audio on revisions; retain the previous output if rendering or muxing fails.
- Remove Gemini from setup. External listening, watching and benchmarking now require `--gemini` and no longer retry automatically.
- Ask only for missing story and style choices, follow supplied references, and keep standalone stories, covers and posts independent of previous episodes.

## 1.14.1

- Document GitHub Copilot installation and route all six workflows through the same skill for Astra and other models.
- Distinguish Copilot app/CLI ElevenLabs configuration from VS Code's and check the project before setup writes engine files.
- Keep research updates in the project's `research/formats.md`, available to `/create` across agents and skill upgrades.

## 1.14.0

Live trend research. The creator asked the engine to learn how the videos that work right now are made, instead of guessing from memory.

- **`/research` workflow** (`workflows/research.md`, `commands/research.md`):
  - Runs three vidIQ outlier searches on TikTok and Instagram, by concept, format and hook.
  - Gets second-by-second breakdowns of the five closest videos.
  - Writes the patterns seen at least twice into the format library and ends with three pitches.
  - Quotes credits before spending them. Without vidIQ it uses the creator's own links and files.
- **Format library** (`references/formats.md`), from the first run on 2026-12-19 (German animated du/you stories at 30-130x their creator's median):
  - milestones second by second;
  - 8 hook families, 6 escalation engines and 6 endings, each with real examples;
  - devices: explain-the-world gags, triple lists, the mundane detail, a label on every step;
  - the outliers' look and sound;
  - a topic bank and a German season calendar.
- **`/create`:**
  - Picks a hook family, an escalation engine and an ending from the library and names them in `brief.md`.
  - Pitches from the topic bank.
  - Suggests `/research` when the library is stale or videos underperform.
- **`/setup`:** mentions the optional vidIQ connector.

## 1.13.0

Standalone by default. A pilot horror serial lost three episodes in a row although every one passed the gates. Episode 3 ran 70 s, opened on a phone screen and recapped an earlier vote. It reached about 150 views against the account's usual 1,500: 44% of viewers skipped in the first second, average watch time was 18 s, and it got no share, save or comment. The creator dropped the serial and moved to the format of their four viral references: a du/you comedy or embarrassment story that stands on its own, in a bright low-poly look.

- **`series.json` `format`:** `standalone` is the default and `serial` is opt-in. A project whose older series.json already has an arc stays serial. The series template now carries standalone rules, `narration: "storyteller"` and `look`.
- **New lock gates:**
  - `hookFace`: the first scene must show a character.
  - `standalone`: a standalone video fails if its lines or cards mention an episode number, "last time", earlier votes or a next part, or if it shows a vote result card.
- **Meter HUD:** a `hud` item with `meter: true` draws a vertical gauge on the left edge (PEINLICH, CHAOS, PULS). It fills from green to red with `bar` and pops on each change.
- **`look: "lowpoly"`:** no outlines; forms are flat-shaded blocks and facets. `Box`, `Facets` and `shade` helpers are in `backgrounds/layer.tsx`, with drawing guides in `characters.md` and `environments.md`. AGENTS.md takes its line weight from `look`.
- **Playbook:**
  - Section 1 explains the formats.
  - Section 13 is the comedy escalation chain: situation, cause, 4-8 consequences that grow more public, a turn, a deadpan punchline and an A/B question.
  - Section 14 covers the looks.
  - The vote payback is now marked serial-only.
- **`/create`:**
  - It picks the format and look.
  - With "next video" it pitches three standalone situations.
  - It routes comedy to the escalation chain.
- **Music:** levelled 10 dB under the voice between lines and 16 dB under it while speaking (was 6/11). `gapDb`, `underDb` and `fixedLevel` are in the plan schema.
- **Saturation:** `series.json` `saturation` (0.4-1.3) grades the picture's colour without touching captions or the HUD.
- **Whip transitions:** they draw a blurred copy of the shot behind the slide, so no black frames show.
- **Slam text:** it sizes to its longest word and stays centred inside the frame.

## 1.12.0

The baseline becomes a gate. A pilot's second episode passed every lint warning with a written justification, ran 68 s at 2.2 words per second on one dark door with an inaudible music bed and a vote recap first, and lost 65% of its viewers in the first second (171 views, 5.5% full watch). Every number that went wrong is now measured and blocks.

- **Retention gates** (`gate()` in `session.mjs`): `session -- lock` fails on runtime over 60 s, under 2.6 words per second, speech under 85%, scenes averaging over 3.5 s, more than 2 scenes in a row in one set, fewer than 4 sets, a previous-vote result card before 15 s, and (storyteller mode) a first sentence that starts late, does not speak to "du/you" or names a character or `loreTerms` entry. Only the creator waives one, in `series.json` `waivers` or `maxRuntimeSec`. `session -- status` lists them.
- **Render audit** (`npm run audit`, run by `produce` into `sessions/episode-N/audit.json`): mean brightness, opening brightness, longest dark run, dark share, saturation, silence, and visible changes (reported). Calibrated so four viral references pass and both pilot episodes fail. Set stills are audited too (brightness ≥ 100, night included).
- **Music is levelled from loudness**: 6 dB under the voice between lines, 11 dB while speaking (`gapDb`, `underDb`; `fixedLevel` keeps volume/duck). The old fixed 0.2 x 0.4 sat about 20 dB under the narrator. The playbook requires drums and a beat.
- **Serial with standalone incidents**: every episode opens on its own incident with the hook formula (second person, an everyday situation, one detail that is off, no names); the premise is half a sentence; the previous vote is one line after 15 s, never the opening. Contradicting rules (result card at 2-8 s, vote within 10 s) are gone from the playbook and the series template.
- Playbook section 0 lists every gate and audit limit; new rules for a new place or face every few seconds, mini-twist pops every 5-8 s, narrator energy, and drawing night as lit blue. `create` may no longer justify a gate; `video` does not hand over a failing audit; `review` runs the audit and a Gemini stranger test (`scripts/prompts/stranger.txt`).
- Captions show at most 2 words (16 characters) at a time.
- `watch` and `listen` retry busy or timed-out Gemini models with waits (15, 45, 90 s).
- A narrator take more than 4 dB under the usual level is re-recorded, not kept.

## 1.11.1

First real insights read with `/results`.

- `npm run results`: Instagram rates are divided by reach (viewers), as Instagram insights show them, so the table matches the app; TikTok stays per view. Shares and sends add up only when known. The early hold column reads the 3, 2 or 1 s point of the retention curve (TikTok Studio reports the drop at 0:01).

## 1.11.0

From published numbers back into the next script.

- New `/results` workflow and command: reads TikTok Studio and Instagram insights (screenshots or figures) into `sessions/episode-N/results.json` snapshots by age, compares episodes per platform against our own median, the previous episode and genre peers (`research/peers.json`), diagnoses from the retention curve first, and writes up to three `series.json` `fixes` that `/create` must apply (open, kept, dropped).
- `npm run results` (`init <N>`, `--at <hours>`, `--out`): per-platform table with average watch %, full watch, skip rate, 2-3 s hold, per-view likes, comments, shares or sends, saves, follows per 1k views and reach outside followers, plus flags for falls, rises, peer gaps and mismatched ages.
- New `references/platforms.md`: an evidence ladder (own analytics > own measurements > genre peers > benchmark studies > model opinions), what our analyses proved, TikTok and Instagram ranking and metrics kept apart, Creator Rewards rules for Germany, provisional ranges with sources and caveats, the genre-baseline method and a symptom-cause-fix table tied to playbook rules. Researched December 2026.
- `/review` ends with a share kit (`out/episode-N/share.md`): platform captions, search words, hashtags, pinned A/B question, cover and upload rules; the creator publishes.
- `/create` applies open `fixes` and names the scene that answers each.

## 1.10.0

The reference benchmark that rebuilt a flopped pilot, as a repeatable method.

- `npm run benchmark -- refs... --ours <render> [--out f] [--gemini]`: one table measuring length, cuts per 10 s, brightness, saturation, loudness, loudness range and real silence on every video, plus exact speech share, words per second, speech gaps, caption coverage and shot length for ours from episode.json. `--gemini` adds the same ten-question breakdown for every video (`scripts/prompts/breakdown.txt`).
- New `references/benchmark.md`: measure, check every claim against the numbers, propose the format, re-measure after the rewrite, turn findings into series, creator and playbook rules; with the 2026 baseline of viral German story shorts. Routed from SKILL.md and `/review`.
- Playbook section 12: an everyday threat first, new evidence every 4-5 s, exaggerated faces, a bed that never stops.

## 1.9.0

A writer's room for `/create`, plus lessons from a horror pilot in the second-person storyteller format.

- New `references/screenwriting.md`: series engine test, genre beats (horror, mystery, comedy, underdog, revenge, romance), episode spine, the suspicion ladder and half-hidden reveals, twist protection, the narrator's attitude, dialogue as action with subtext, setups and payoffs, and a ten-question table read. `/create` runs it as step 3 and writes a `## Writer's room` block into `brief.md`; asked only how the next episode should go, it presents that block and stops. The `screenwriting` plugin is used for deeper craft when installed, never required.
- Storyteller mode: `series.json` `narration: "storyteller"` lets a second-person narrator carry every scene; the lint then allows narration in every scene and up to ten dialogue punches.
- Hud countdowns: a `hud` value can carry `countdown` (seconds) and `zeroAt` (a later scene), runs down on screen and turns red for the last 10 seconds; `hidden` items appear with their first change.
- Captions up to 80 px; text cards, number pops and the A/B choice keep inside the phone-safe area (x 130-850).
- Voice spaces: a line with `space: "wall"`, `"door"`, `"monster"` or `"doorMonster"` is filtered from the cached take (muffled, boxy, deep and distorted) at no credit cost.
- `series.json` `captionThoughts: false` leaves inner monologue uncaptioned; renders use yuv420p / bt709 so phones show the same colours.
- New lint: a `numberPop` over a spoken line covers the captions (use a `stamp`).
- `/review` can let Gemini listen to and watch the render (`npm run listen`, `npm run watch`, optional `GEMINI_API_KEY`); the cast comes from `story-bible.json`.
- Playbook section 12: no rule cards, a narrator who reacts like a person and never spoils the twist, half-hidden transformations, pulse and countdown huds, bright horror, the cover keeps the face, monster voice on the final words, merge repeated pleas; 60-95 s is fine for horror when speech and cutting stay dense.
- The narration lint test runs in an empty folder, so a project's `series.json` cannot change its result.

## 1.8.0

Lessons from the season finale.

- The fitter keeps an `endCard` or `choice` card at its planned length: tightened to the scene end with the other end-running events, a finale end card was on screen for 4 frames.
- `npm run cover` writes `out/episode-<n>/cover.png`: one scene without captions, cards, HUD or music, a held framing (the last scene's closing shot by default, or `--scene`/`--camera`) and an "<Episode> <n>" over the title card in the episode language. `/video` makes and checks it.
- Hook lint: voiced thought lines count as the spoken promise (narrator mode), and the shot right after the hook may stay in the same set (a close-up of what the hook shows); only a later return still warns. Both warnings had to be justified in every episode.
- References: rig `look` overrides go at the end of the object; check the condition combinations a plan uses with `CharacterCheck`; frame a `lying_floor` character on the head; sets keep a changed state with an `after` cue; full-screen UI sets keep their headers below the HUD band and readable text above the captions.

## 1.7.0

Lessons from the first finished series (9 episodes).

- `init.mjs` also creates `public/music/.gitkeep`, so the cached music bed has its folder in every fresh project.
- `series.template.json` starts with the series-agnostic rules that replaced the most corrections (no intro by default, premise in 5 s, result card of the last vote, every sentence its own picture, head-to-toe last picture) plus a `seasonGoal` key. `/create` keeps, edits or drops them.
- Storytelling playbook: no series intro by default, the previous vote as a result card, a closing picture of the protagonist head to toe, vote questions that move the story (not the same antagonist question twice), a finale shape (jump forward, payoff, announce what comes next), and a rule for how long the creator's brief may steer the scenario versus the skill setting timings.
- `/create`: the scenario is written without second timings when the creator says the skill decides them; `session -- lock` fixes the timing.

## 1.6.2

- `speechTempo` (plan, 0.8-1.25) and `tempo` (line) speed spoken takes up or down after recording with ffmpeg atempo: the pitch stays, captions and lip sync follow the faster take, and the cached original stays untouched, so a tempo change costs no credits. eleven_v4 ignores `voice_settings.speed` (1.12 shortened a test line by 3%).
- `cutTail` (plan, 0.05-0.6, default 0.35) sets the longest hold after a scene's last cue, for fast montages with a cut on every sentence.
- The winner check on a result `choice` card sits inside the winning half, so it no longer covers the top line.

## 1.6.1

- Every voice line, sound effect and ambience bed is levelled to one loudness (speech -17, effects -16, ambience -18 LUFS) before mixing, so a cue's `volume` means the same for every file. Generated sounds arrived between -3 and -41 LUFS: a phone buzz blasted while a kitchen bed was inaudible. The levelled copy sits next to the cached original, which stays untouched; re-renders cost no credits.

## 1.6.0

Measured against three short animated series that hold viewers (local transcription and cut detection): they speak 2.4-3.0 words per second, fill 71-88% of the runtime with speech and never drop the music; Episode 5 spoke 1.5 words per second over 52% of its runtime, had no music and lost most viewers at 0:01.

- Music bed: plan or `series.json` `music` (`prompt` generates an instrumental with ElevenLabs Music, cached; or a `file` in `public/`), ducked under speech, muted per scene with `music: false`, faded out at the end.
- Automatic sounds: `direct` adds a cut sound to every scene change and a pop, impact, ding, reveal or rewind to text pops, slams, hud changes, choices, compares and time cards. `sfx: false` on an event or `autoSfx: false` on the plan opts out.
- `compare` event: before/after split of the same shot with "before" conditions and outfits, a divider and two labels.
- Loudness: the finished episode is normalised to -14 LUFS before the peak limiter.
- Lint: speech under 75% of the runtime, under 2.3 words per second, more than four dialogue lines, shots over 0.8s without a word, no music bed.
- Choice card: `winner` turns it into a result card; `apple` and `scissors` icons.
- Playbook: a near season goal instead of a year-long countdown, the `premise` line in every episode, three layers per episode (body, heart, conflict) with the protagonist's edge as the hook, every sentence its own picture, visible change with setbacks, a twist before the choice; sound design rewritten around the bed and automatic sounds.

## 1.5.1

- Captions move below an open choice card instead of covering its bottom line.

## 1.5.0

Pacing measured against short animated series that work: they have 3-4s of silence per minute and a new shot every 1-2s; Episode 3 had 20s of silence in 78s and lost most viewers in the first second.

- produce closes silent gaps: 0.25s between lines, 0.3s before a scene's first line, 0.35s after its last cue. A planned sound or event in the gap keeps it; `hold` (line) and `holdEnd` (scene) keep a deliberate pause.
- Captions: big centre captions, two or three words at a time, with the spoken word lit up (yellow, red on `highlight` lines). Cached takes are regrouped, so no audio is regenerated.
- Progress panel: `hud` in the plan (from `series.json` `hud`) shows 2-4 numbers at the top of every scene; a `hud` event changes one with a pop and a sliding bar.
- The series intro follows the first scene (the hook) by default; `introAfter: "start"` opens on it.
- Lint: intro before the hook, scenes averaging over 4s, scenes over 7s, runtime outside 35-65s, dead air over 0.6s, a series hud missing from the plan.
- Playbook: narrator mode (the protagonist narrates continuously, dialogue only for the punches), 40-55s episodes that stand alone for strangers, a new shot every 1-3s, humour in every episode, progress panel and audience choice.

## 1.4.0

- Effects pack: `shake`, `punchZoom`, `freeze` (desaturation and glitch), `particles` (confetti, coins, leaves), `speedLines`, `typewriter`, `numberPop`, `slam`, `timeCard` and the A/B `choice` ending.
- Transitions `glitch` and `bloom`; exit `crtOff`.
- `introAfter` places the series intro after the hook.
- Every scene without camera moves gets a slow push-in; title words pop in one by one.
- Lint: a black time card as the first frame.
- produce measures a take without its trailing silence, so slots stop growing by the 0.3-0.5s of air at the end of each take.
- EnvironmentCheck takes `cues` and `conditions` for QA stills; the choice card leaves room for captions.

## 1.3.0

- Automatic direction (`scripts/direct.mjs`): series intro from `series.json`, whip + whoosh on set changes and flash on time jumps (`hardCut` opts out), speaker-following camera in scenes without planned camera moves, and event-bound sounds (`events[].sfx`) that start with what they show.
- Delivery: line `intensity` (1-3) with a lint for whisper/shout/crying tags, and a loudness check in `produce` that flags takes far louder or quieter than the speaker's usual level.
- Lint: overlapping dialogue, silent mouthing, a hook that reuses a later shot, a hook without a spoken promise; intro narration no longer counts as extra narration.
- Plan revisions without scripts: `npm run session -- set | insert | remove <path>`.
- Approved, unchanged assets keep their QA across plan versions.
- Events planned to the scene end keep running to the fitted end (0.25s tolerance); cue bounds are checked on whole frames.
- Creator profile `~/.cutout-story-engine/profile.json` for preferences that hold across every series.
- New events `counter`, `stamp`, `prop` (set cues) and transition `whip`.
- `out/` is organised per episode (`out/episode-N/` with `qa/` and `revisions/`), plus `out/characters/` and `out/environments/`; setup builds the full project skeleton in the folder the user opened.
