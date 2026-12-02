# Changelog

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
