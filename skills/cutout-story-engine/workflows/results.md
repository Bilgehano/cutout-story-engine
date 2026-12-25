# /results

Read `references/platforms.md` (in this skill). Run this after an episode has been posted and the creator shares its numbers: screenshots of TikTok Studio or Instagram insights, pasted figures, or "how did episode 3 do?". `/results` turns the numbers into fixes that the next `/create` applies without being told.

## Gatekeeper

In Studio, resolve the project before the episode number. Each standalone has its own episode 1; use the named film's `.work`, never another project's metrics.

The episode must be recorded in `story-bible.json` `episodes` (by `/review`). If it is not, ask whether to run `/review` first.

## Steps

1. **Collect.**
   - Run `npm run results -- init <N>` if `sessions/episode-N/results.json` does not exist.
   - Read every screenshot or figure the creator gives, platform by platform, into a snapshot with its age in hours since posting. Add a new snapshot per check (24 h, 72 h, 7 days); never overwrite an older one.
   - Copy only numbers you can read. Leave the rest `null` and list what is missing, especially the retention curve, average watch time, full-watch or skip rate, and the traffic sources.
2. **Genre baseline.**
   - If `research/peers.json` is missing or older than 60 days, ask the creator once for 5-10 recent comparable videos per platform: same language, an animated or narrated story, a similar follower size. Record their public counts there (`platforms.md` section 4).
   - Fetch the pages only if the creator gives links and allows it, and never sign in or interact.
   - Until peers exist, say clearly that the comparison rests on rung D ranges.
3. **Compare.**
   - Run `npm run results -- --at <age> --out research/results-<date>.md` with the age all episodes share.
   - Read each platform separately: the retention curve first, then the ratios against our median, the previous episode and the peers.
   - Keep the rung of every claim (`platforms.md` section 1).
   - Look for the cause in the episode itself: compare `sessions/episode-N/plan.json` and the timeline to the frame extracted from the MP4 at the second where the curve drops.
4. **Diagnose.**
   - Use the table in `platforms.md` section 5.
   - Name at most three fixes, most important first. For each give:
     - the platform;
     - the evidence, with its number and rung;
     - the cause;
     - the concrete change for the next episode;
     - the playbook rule it applies.
   - **Distribution vs story.** Low views with good per-view ratios is a distribution problem (posting, search words, Trial Reels), not a story problem. Do not rewrite the format on it.
   - **One episode is not a trend.** Mark a fix as tentative until two episodes agree.
5. **Hand over to `/create`.**
   - Append each fix to `series.json` `fixes`: `{ "fromEpisode", "platform", "evidence", "fix", "rule", "status": "open" }`.
   - A fix that held over two episodes and is about short stories in general goes into the playbook through a skill release. A fix about the creator's taste goes into `~/.cutout-story-engine/profile.json` `rules`.
   - When a later `/results` shows a fix worked, set its `status` to `"kept"`; when it did not, set `"dropped"` with one sentence why.
6. **Report.**
   - Show a short table per platform: this episode, the previous one, our median and the peers.
   - Add the three fixes, plus one line on what worked and must be kept.
   - Ask the creator whether to plan the next episode with these fixes (`/create`).
