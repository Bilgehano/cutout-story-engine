# Changelog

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
