# Benchmark against reference videos

Use this when the creator sends reference videos ("these went viral, why does ours not?"), or when a published episode underperforms. It turns their examples into numbers, the numbers into a rewrite, and the rewrite into rules for every later episode. This is how a flopped pilot was rebuilt into a working format, and each step below replaced a mistake made along the way.

## 1. Measure, do not guess

```
npm run benchmark -- ref1.mp4 ref2.mp4 ref3.mp4 --ours out/episode-N/episode_N.mp4 --out research/benchmark-<date>.md --gemini
```

**What the table measures, the same way on every video:**

- length;
- cuts per 10 s;
- brightness and saturation;
- loudness and loudness range;
- real silence.

For our own render it also gives exact numbers from `episode.json`:

- speech share;
- words per second over the whole runtime;
- speech gaps over 1 s;
- caption coverage;
- the real cut count.

`--gemini` has Gemini watch and listen to every video with the same ten breakdown questions (`scripts/prompts/breakdown.txt`): hook, narration, structure, sound, picture, text, retention devices, weak spots, scores and the five reasons it holds viewers.

**Traps:**

- **Scene detection misses cuts in dark, similar shots.** Use the exact count for ours, and still take it as a sign that our cuts do not read as change.
- **Gemini's speech share, words per second and scores are estimates,** and generous to our own video. Trust measured differences, not its 1-10 scores.
- **Watch the first 3 seconds of every video side by side** (a frame strip at 0.5 s steps). The opening decides most of the drop-off.
- **Never paste transcripts** of the references. Paraphrase them and quote at most a few words.

## 2. Compare and check every claim

**The write-up.** Put it in the project's `research/` folder:

- a table, with ours in the last column;
- each earlier claim about the episode, marked right, partly right or wrong against the numbers;
- what the references share that we lack.

**What to compare, in order of weight:**

1. **Who speaks, and to whom.** du/you narrator, first person or dialogue.
2. **Speech share and gaps.**
3. **Words per second.**
4. **Caption size, words per caption and coverage.**
5. **Time between visible changes.**
6. **Brightness, and the hero's size in frame.**
7. **The music bed.** Does it ever stop?
8. **A sound on every cut and card.**
9. **Self-explanatory counters.** Pulse, countdown, live clock.
10. **How everyday the opening threat is.**
11. **New evidence every 4-5 s.**
12. **Facial exaggeration.**
13. **Whether both A/B options cost something.**

**Length is rarely the problem.** References of 40-91 s all held; what fails is a second without new information.

## 3. Rewrite in the winning format, then verify

- **Propose a format and let the creator decide.** Present it as 6-8 numbered changes, each tied to a measured gap. Rewrite only on their go-ahead, through `/create`.
- **Re-measure after the render.** Run the same command on the new render. Every number that was off must now sit in the references' range, or `brief.md` says why not.
- **Have Gemini watch the new render** with questions about the risky beats (tension, drag over 3 s, whispers, unclear sounds). See `/review`.

## 4. Make it permanent

The findings that hold become rules, so nobody has to repeat the analysis:

- **About this series** (narrator, hud, music): `series.json` `rules`.
- **About the creator's taste** (format, pace, voice): `~/.cutout-story-engine/profile.json` `rules`.
- **About short stories in general:** the playbook (`storytelling.md`) and, when measurable, a lint in `session.mjs`, through a skill release.
- **Keep the table** in `research/` as the series' baseline. The next benchmark compares against it.

## Gates and audit

The baseline below is enforced, not just compared: `session -- lock` gates the plan and `npm run audit` checks every render and set still (playbook section 0). Re-run the audit on new references when the baseline is updated, and recalibrate `AUDIT` in `scripts/audit.mjs` so the references pass and the flops fail.

## Baseline (viral German story shorts, 2026)

| Measure | Range |
| --- | --- |
| Narration | one second-person narrator (du), young and energetic, never whispering |
| Speech share | 85-95% |
| Words per second | 2.3-3.5 (comedy up to 4.8) |
| Captions | big, 1-3 words at a time, key word coloured |
| Shot length | a visible change every 1.5-3 s |
| Brightness | 79-130 (2026-12 references 111-130; opening 79-122) |
| Music | a bed with drums and a beat that never stops, clearly audible under the voice; silence of 0.5 s at most, and only right before a scare |
| Story | each video one complete incident a stranger understands, opening on an everyday "du" situation; a new place or character every 2-4 s; mini-twist pops ("NUR DASS…") and a meter in the corner |

Also typical:

- a sound on every cut and card;
- self-explanatory counters (pulse, countdown, live clock);
- an everyday threat in the first sentence (a neighbour, a partner's phone, a family dinner), not a supernatural rule;
- new evidence every 4-5 s;
- exaggerated faces (sweat drops, huge eyes);
- an A/B ending where both options cost something.
