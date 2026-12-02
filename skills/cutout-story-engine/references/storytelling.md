# Storytelling and retention playbook

`/create` applies every rule here by default, without being asked. The creator gives a premise, a few sentences or a novel summary; everything below is the agent's job. These rules come from finished episodes: each one replaced a round of creator corrections. Break a rule only for a concrete reason written in `brief.md`.

## 1. The series layer (`series.json`, once per series)

A short premise is not an episode. Before the first episode, turn it into `series.json` in the project root:

```json
{
  "title": "Bastis Rache",
  "logline": "A bullied student dies at 19 and wakes up one year earlier, determined to change everything.",
  "genre": "revenge / second chance / glow-up",
  "audience": "German TikTok, 16-25",
  "language": "de",
  "tone": "raw, fast, emotional; small wins feel huge",
  "protagonist": { "id": "Bastian", "want": "make them regret it", "wound": "humiliated in front of everyone", "look": "glasses taped in the middle, acne, greasy hair, stained hoodie" },
  "rules": ["He remembers everything from the first life", "Only he knows the future"],
  "arc": [
    { "episode": 1, "beat": "Dies at 03:12, wakes up a year earlier, swears revenge" },
    { "episode": 2, "beat": "First day back: uses one memory to dodge a humiliation" }
  ],
  "hud": [
    { "key": "days", "label": "Noch", "value": "360 Tage" },
    { "key": "glow", "label": "Glow-up", "value": "0%", "bar": 0 }
  ],
  "endCard": "Folge {n+1} morgen"
}
```

- `arc` has 8-12 beats; each beat is one episode with its own turn. Escalate: every beat costs more or wins bigger than the last. Revenge, glow-up and second-chance stories pay off a small victory every episode and save the big one for the season end.
- A novel summary is compressed, not adapted line by line: keep the protagonist's want, the central wound, the antagonists and the 8-12 biggest reversals; cut subplots.
- Later episodes read `series.json` through `npm run session -- summary` and take the next unplayed beat unless the creator says otherwise. Update `arc` when an episode changes the plan.

## 2. Episode shape (40-55 seconds)

| Part | Time | Job |
| --- | --- | --- |
| Hook | 0-2s | The most extreme moment or the payoff of the episode, in close-up, with a title card and a spoken promise |
| Series intro | 2-6s | `series.json` `intro`, placed after the hook automatically; never the first frame |
| Turns | 6-40s | 4-8 beats, each a new piece of information, a new blow or a small win, one every 4-6 seconds |
| Payoff | last 8s | The emotional release, then a new open question |
| Call to action | last 2-3s | `endCard`, or the A/B `choice` card |

- **Start at the end.** If the episode has a win, a slap, a reveal or a transformation, open on it and then show how we got there. Never open on someone waking up, walking in, a recap of an earlier episode, or a wide dark room with a small figure. The first frame decides whether a stranger stays: 96% of the views come from people who have never seen the series.
- **Every episode stands alone.** Assume nobody saw the earlier episodes. The hook works without them, the intro explains the premise in one breath, and the post caption leads with the hook, not with "Folge 3".
- **Close-up first.** The first frame is a face or a hand filling the screen, with movement in the first 0.3s (a punch zoom, a slam, a shake).
- **Title card.** A `title` event at 0s in the first scene states the hook in max 8 words in the episode language, with the key word in `*red*`, and matches what is said (for example `Ich hab im *Lotto* gewonnen…`). It stays 1.5-2.5s.
- **One turn per beat.** Every beat ends in a different state than it began. If two beats do the same job, cut one.
- **Escalate.** Each beat costs more or wins bigger than the last.
- **End open.** The last beat pays off this episode and asks a new question (a threat, a new person, a ticking clock, the audience's choice). Never resolve the cliffhanger in the final seconds.
- **Length.** 40-55s by default. Go past 60s only when the creator asks for it (for example for platform monetisation), and then only with more beats, never with longer pauses.

## 3. Pacing: never boring, never silent

Measured against short animated series that work (2026): they have about 3-4s of silence in a whole minute and a new shot every 1-2s. An episode with 20s of silence in 78s lost most viewers in the first second.

- **No dead air.** produce closes every silent gap between lines to 0.25s, the wait before a scene's first line to 0.3s, and the hold after its last cue to 0.35s. A gap filled by a planned sound or event stays; mark a line `hold: true` (or a scene `holdEnd: true`) only for a pause that is the point of the beat, at most one per episode.
- **Cut every 1-3 seconds.** A new shot, angle, zoom, graphic or text pop. Scenes average 2-4s and never run past 7s; a longer moment is split into several shots (whip between angles, punch in on the reaction, cut to the phone).
- **Something moves in every frame.** Camera drift, a pop-up, a counter, particles, a character reacting. A held still shot is the exception, not the rule.
- **Fast transitions.** Whips, flashes and glitches take 4-10 frames. Never fade slowly.
- **Talk fast and continuously.** The protagonist narrates in one flowing voice (see §5); dialogue is the 2-4 strongest lines, never a back-and-forth with reaction pauses. Speech fills 80-90% of the runtime.
- **Fewer words per line, more lines.** Short sentences of 3-8 words, each one a beat. A line that only explains what the picture shows is cut.

## 4. Time and memory

- Every change of time gets a visible transition: `flash` in and out of memories, `eyesClose`/`eyesOpen` for dying, fainting or waking, `blink` for a short jump.
- Every memory scene has a `label` with how long ago it was, in the episode language and as on a phone ("Vor 3 Monaten", "Vor 1 Woche"); the first return to the present gets one too ("Heute, 03:12 Uhr"). Labels count down towards the present.
- Memories render darker and in black and white automatically (`perspective: "memory"`). They have **no ambience** and no crowd sounds; only the story sounds that matter.
- After the memories, return to the exact present moment the episode opened on, so the viewer feels the loop close.

## 5. Speech: the protagonist narrates

- **Narrator mode by default.** The protagonist tells the story in his own voice as `thought` lines (mouth closed), in the first person and the past or present tense, fast and continuous, like telling a friend: "Samstag, 5:30. Mein erster Lauf. Nach 300 Metern lag ich auf dem Boden." The picture shows what he says, cut by cut. This is what keeps the sound running without dead air.
- **Dialogue only for the punches.** 2-4 dialogue lines per episode: the insult, the reveal, the comeback, the threat. Each is short (max 8 words) and lands without a reaction pause; the reaction is the next shot.
- **Dying, fainting, crying:** weak, broken, quiet delivery (`tags` like `weak`, `breathless`, `crying`), never shouting. Vows and decisions: firm and confident, never whispered.
- One take per thought: a speech that belongs together is one line, so the voice does not reset between sentences.
- Lines sound like the people: teenagers use short, everyday words ("Chill mal", "Lieber nicht"). A bully is smug in three words, not a paragraph.
- **Humour in every episode.** At least two light beats (an absurd comparison, a dry comment from the narrator, a side character's over-reaction, a sound word on screen like `*BRRRR*` or `*LACH*` as a `stamp`). Drama alone gets swiped away.
- **Captions.** Every spoken line is captioned automatically in the centre of the frame, two or three words at a time, with the spoken word lit up in yellow. Mark the hook, the reveal and the vow with `highlight` (the spoken word turns red). Set `caption: false` only for background chatter and for a line whose words a `title` card already shows.

## 6. Sound design: less, but exact

- **Hooks are heartbeat-and-breath only.** Nothing that sounds like an app or a device (no phone vibration, no beeps, no flatline tones) unless the phone is the story.
- **No generated crowd laughter or cheering.** It sounds fake. Show mockery with faces, chat messages and reaction counters instead.
- One `ambience` per location, only in present-day scenes, and not the same bed in two cuts in a row.
- Every `sfx` is an action we see (knock, thud, notification, footsteps). Never fill silence with a whoosh just because it is quiet.
- A sound and its picture start together; a voice through a door is a `dialogue` line from an off-screen speaker after a `knock`.

## 7. Picture

- **Characters read at a glance.** Exaggerate the archetype in the look: the loser has taped glasses, acne, greasy hair and a stained hoodie; the bully has a smug grin and expensive clothes; the popular girl has perfect hair and a cold look. A stranger must know who is who from one frame.
- **Hands stay still while talking** (the engine never adds speech gestures). Acting is eyes, brows, mood, posture and camera.
- **Everyone looks at someone.** Listeners look at the speaker; a mocked character looks down.
- Use the camera: push in on the face for emotion, cut to the phone or the door for information, pull back for isolation. Keep every camera inside the set (`session -- lock` warns when a framing shows the edge).
- Phone screens are story beats: the photo appears first, then messages arrive one by one, then reactions climb. Never show a finished chat.

## 8. Before locking: the checklist

`npm run session -- lock` prints `warnings` for the rules it can measure (opening title and first sound, intro before the hook, runtime, dead air, long scenes and slow average cutting, static shots, missing transitions or labels, camera past the set, missing hud, end card). Fix each one or keep it on purpose with one sentence in `brief.md`. Then check the rest yourself:

1. The first frame is a close-up of the episode's strongest moment and the hook reads muted; the series intro comes after it.
2. A stranger who never saw an earlier episode understands the hook.
3. Each beat has one turn, the turns escalate, and there is a new shot every 1-3s.
4. The protagonist narrates continuously; dialogue is only the 2-4 punches; at least two light, funny beats.
5. Every time jump has a transition and a label.
6. No sound from the "never" list above.
7. The `hud` is on screen and at least one number moves.
8. The ending pays off something and opens a new question; the end card or A/B choice is there.

## 9. Retention engine: progress, choice, payoff

- **Progress panel (`hud`).** The series defines 2-3 numbers the viewer follows from episode to episode in `series.json` `hud` (for example `{ "key": "days", "label": "Noch", "value": "360 Tage" }`, `{ "key": "glow", "label": "Glow-up", "value": "3%", "bar": 0.03 }`, `{ "key": "cash", "label": "Kasse", "value": "0 €" }`). Every plan copies it into `plan.hud` with this episode's starting values, and a `hud` event `{ key, value, bar? }` changes a value on screen when the story earns it (the win pops and the bar slides). Every episode moves at least one number.
- **Show the transformation early.** Glow-up and revenge stories open on the payoff when they have one (Tag 1 → Tag 29 in two seconds, the old face next to the new one), then tell how.
- **The audience decides.** End on an A/B `choice` card with "Schreib A oder B in die Kommentare". The next episode opens its second beat with the result ("Ihr habt entschieden: 80 % A"), so viewers see their vote count and come back to vote again.
- **Bright by default.** Day scenes, saturated colours and big expressions; dark or black-and-white shots are short accents (a memory, a threat), never the first frame or more than a few seconds in a row.
