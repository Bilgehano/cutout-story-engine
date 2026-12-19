# Storytelling and retention playbook

## 0. The gates (measured, not negotiable)

Two machines check every episode against the baseline of viral story shorts (`references/benchmark.md`), and neither can be argued past: `session -- lock` refuses a plan that fails a **gate**, and `produce` **audits** the render (`npm run audit`). Only the creator can waive a gate (`series.json` `waivers`, `maxRuntimeSec`); the agent never keeps one "on purpose". The pilot's episode 2 passed every warning with a written justification and lost 65% of its viewers in the first second.

| Gate (plan) | Limit | Audit (render) | Limit |
| --- | --- | --- | --- |
| runtime | ≤ 60 s | brightness | mean ≥ 95 (references 111-130) |
| words per second | ≥ 2.6 (references 2.8-3.5) | opening brightness | ≥ 75 in the first 2 s |
| speech share | ≥ 85% | dark (Y < 70) | ≤ 10 s in a row, ≤ 35% of the runtime |
| average scene | ≤ 3.5 s | saturation | ≥ 12 (references 14-34) |
| same set in a row | ≤ 2 scenes | silence | none over 0.5 s |
| sets per episode | ≥ 4 | set still (`/video`) | brightness ≥ 100, night sets included |
| previous vote card | not before 15 s | visible changes | reported (≥ 2.5 per 10 s) |
| first sentence (storyteller) | starts ≤ 0.3 s, speaks to "du/you", names no character or series term | music | levelled 10 dB under the voice, 16 dB while speaking |
| first scene (`hookFace`) | shows at least one character | | |
| standalone (`standalone`) | no episode numbers, recaps, earlier votes or "part 2" in lines and cards; no vote result card | | |

`/create` applies every rule here by default, without being asked. The creator gives a premise, a few sentences or a novel summary; everything below is the agent's job. These rules come from finished episodes: each one replaced a round of creator corrections. Break a rule only for a concrete reason written in `brief.md`.

## 1. Format: standalone (default) or serial

`series.json` `format` decides what one project folder makes:

- **`standalone` (default): one account format, every video its own story.** A recurring look, narrator, meter and tone, but no arc, no premise line, no carried-over votes, no "Folge N". Each video is a new everyday situation told to the viewer as du/you that starts, escalates and pays off inside 30-60 s. This is the shape of the viral references (`references/benchmark.md`) and the one that grows an account from strangers. `series.json` holds only `format`, `genre`, `audience`, `language`, `tone`, `narration`, `look`, `rules`, `hud`, `music` and `endCard`; `protagonist` is optional (the viewer is the protagonist).
- **`serial`: an arc across episodes**, only when the creator asks for it and already has an audience that follows. Everything below in this section applies only to serials.

Why standalone is the default: a pilot horror serial lost three episodes in a row although every episode passed the gates. Episode 3 (70 s, an earlier vote as a result card, lore from two episodes) reached about 150 views against the account's usual 1,500, with 44% of viewers skipping in the first second, 18 s average watch time and no share, save or comment. Strangers cannot follow a serial; polishing the script did not change that.

A short premise is not an episode. Before the first episode of a **serial**, turn it into `series.json` in the project root:

```json
{
  "title": "Night Shift",
  "logline": "A shy trainee baker gets the bakery's night shift alone and has twelve weeks to win the city's bread contest before the owner sells.",
  "genre": "underdog / workplace comedy / found family",
  "audience": "English TikTok, 16-25",
  "language": "en",
  "tone": "warm, quick, a little chaotic; every small win is loud",
  "protagonist": { "id": "Noor", "want": "keep the bakery open", "wound": "froze at her first contest on stage", "look": "flour on her cheek, oversized apron, frizzy bun, mismatched oven mitts" },
  "rules": ["Only Noor knows the owner plans to sell", "Every episode one bake succeeds or fails on screen"],
  "arc": [
    { "episode": 1, "beat": "Alone on her first night shift, she burns the whole order and hears the owner on the phone: sold in twelve weeks" },
    { "episode": 2, "beat": "Rescues the morning rush with one trick her grandmother taught her" }
  ],
  "premise": "I'm Noor. Twelve weeks to save this bakery. And you decide what I bake.",
  "hud": [
    { "key": "goal", "label": "Until the contest", "value": "12 weeks" },
    { "key": "skill", "label": "Skill", "value": "10%", "bar": 0.1 },
    { "key": "sale", "label": "Sale", "value": "90%", "bar": 0.9, "color": "#E3262B" }
  ],
  "music": { "prompt": "upbeat playful lo-fi hip hop with light synth plucks and claps, 100 bpm, positive, no vocals", "volume": 0.2, "duck": 0.4 },
  "endCard": "Episode {n+1} tomorrow"
}
```

- **A near goal, not a distant one.** The season counts down to one concrete event a few weeks away (the class trip where the first life broke, a wedding in 29 days, a date in 30 days), shown in the `hud`. A one-year countdown that moves one day per episode feels like nothing happens; each episode covers days or a week.
- **`premise`** is the one sentence the narrator says in every episode right after the hook: who, what happened, what the viewer decides. 96% of the views come from strangers.
- **`music`** is the bed under every episode (section 6).
- `arc` has 8-12 beats; each beat is one episode with its own turn. Escalate: every beat costs more or wins bigger than the last. Revenge, glow-up and second-chance stories pay off a small victory every episode and save the big one for the season end.
- A novel summary is compressed, not adapted line by line: keep the protagonist's want, the central wound, the antagonists and the 8-12 biggest reversals; cut subplots.
- Later episodes read `series.json` through `npm run session -- summary` and take the next unplayed beat unless the creator says otherwise. Update `arc` when an episode changes the plan.

## 2. Episode shape (40-55 seconds)

| Part | Time | Job |
| --- | --- | --- |
| Hook | 0-2s | An everyday situation every viewer knows, told to them ("Du hast …"), in a bright close-up with a title card; the strangest or most extreme detail of this episode's own incident in the first sentence |
| Setup | 2-8s | Who, where and what is wrong, in this episode's own incident; the series premise as half a sentence at most. A `series.json` `intro` is optional and off by default; if the series has one it comes after the hook, never as the first frame |
| Turns | 6-40s | 4-8 beats, each a new piece of information, a new blow or a small win, one every 4-6 seconds |
| Payoff | last 8s | The emotional release, then a new open question |
| Call to action | last 2-3s | `endCard`, or the A/B `choice` card |

- **Premise in every serial episode, as half a sentence** (standalone videos have none). Weave `series.json` `premise` into the setup ("in diesem Haus wird jeder Wunsch wahr") within 8 seconds. Never assume the viewer saw an earlier episode.
- **The hook formula.** First sentence = second person + an everyday situation + one concrete detail that is off: "Du hast deine Periode und deine Binde knistert bei jedem Schritt?", "Du hast deiner Nachbarin einmal ein Like gegeben. Jetzt läuft das ganze Haus hinter ihr her." Never a series rule ("Wer laut ist, ist dran"), a character name or a recap. The lock gate checks the second person and the names.
- **Start at the end.** If the episode has a win, a slap, a reveal or a transformation, open on it and then show how we got there. Never open on someone waking up, walking in, a recap of an earlier episode, or a wide dark room with a small figure. The first frame decides whether a stranger stays: 96% of the views come from people who have never seen the series.
- **Every episode stands alone, also in a serial.** Assume nobody saw the earlier episodes. A serial keeps its cast, world and open threads, but every episode has **its own incident** (a new person, a new problem, a new wish or monster) that starts, escalates and turns inside the episode. The previous cliffhanger is resolved in one line once the new incident is running, never as the opening; anything old that returns gets half a sentence of explanation. The post caption leads with the hook, never with "Folge 3" or the previous vote. A Gemini "stranger test" (`scripts/prompts/stranger.txt`) in `/review` checks it at 5, 15 and 30 s.
- **Close-up first.** The first frame is a face or a hand filling the screen, with movement in the first 0.3s (a punch zoom, a slam, a shake).
- **Title card.** A `title` event at 0s in the first scene states the hook in max 8 words in the episode language, with the key word in `*red*`, and matches what is said (for example `Ich hab im *Lotto* gewonnen…`). It stays 1.5-2.5s.
- **One turn per beat.** Every beat ends in a different state than it began. If two beats do the same job, cut one.
- **Escalate.** Each beat costs more or wins bigger than the last.
- **End open.** The last beat pays off this episode and asks a new question (a threat, a new person, a ticking clock, the audience's choice). Never resolve the cliffhanger in the final seconds.
- **Length.** 40-55s by default; over 60s only when the creator sets `series.json` `maxRuntimeSec` (for example for platform monetisation), and then only with more beats, never with longer pauses.
- **A new place or a new face every few seconds.** At least 4 sets per episode and never more than 2 scenes in a row in one set (lock gate): cut to a close-up set (phone, peephole, hands), another room, another resident. A viral reference changes location every 4 s; seven shots of the same door read as one long shot.
- **Mini-twists on screen.** Every 5-8 s a status pop that turns the situation ("NUR DASS …", "✓ SUPER", "✗"), as a `stamp` with its sound, and a self-explanatory meter in the `hud` that climbs (embarrassment, pulse, danger).

## 3. Pacing: never boring, never silent

Measured against short animated series that work (2026): they have about 3-4s of silence in a whole minute and a new shot every 1-2s. An episode with 20s of silence in 78s lost most viewers in the first second.

- **No dead air.** produce closes every silent gap between lines to 0.25s, the wait before a scene's first line to 0.3s, and the hold after its last cue to 0.35s. A gap filled by a planned sound or event stays; mark a line `hold: true` (or a scene `holdEnd: true`) only for a pause that is the point of the beat, at most one per episode.
- **Cut every 1-3 seconds.** A new shot, angle, zoom, graphic or text pop. Scenes average 2-4s and never run past 7s; a longer moment is split into several shots (whip between angles, punch in on the reaction, cut to the phone).
- **Something moves in every frame.** Camera drift, a pop-up, a counter, particles, a character reacting. A held still shot is the exception, not the rule.
- **Fast transitions.** Whips, flashes and glitches take 4-10 frames. Never fade slowly.
- **Talk fast and continuously.** The protagonist narrates in one flowing voice (see §5); dialogue is the 2-4 strongest lines, never a back-and-forth with reaction pauses. Speech fills 85-95% of the runtime (lock gate: 85%).
- **Fewer words per line, more lines.** Short sentences of 3-8 words, each one a beat. A line that only explains what the picture shows is cut.

## 4. Time and memory

- Every change of time gets a visible transition: `flash` in and out of memories, `eyesClose`/`eyesOpen` for dying, fainting or waking, `blink` for a short jump.
- Every memory scene has a `label` with how long ago it was, in the episode language and as on a phone ("Vor 3 Monaten", "Vor 1 Woche"); the first return to the present gets one too ("Heute, 23:40 Uhr"). Labels count down towards the present.
- Memories render darker and in black and white automatically (`perspective: "memory"`). They have **no ambience** and no crowd sounds; only the story sounds that matter.
- After the memories, return to the exact present moment the episode opened on, so the viewer feels the loop close.

## 5. Speech: the protagonist narrates

- **Density.** 2.8-3.5 spoken words per second and speech over 85-95% of the runtime (viral references 2026-12: 2.3-4.8 words per second, 92-100%; our 2.2 and 81% lost 65% of viewers in the first second). `session -- lock` fails below 2.6 words per second and 85% speech, and warns on more than four dialogue lines and on any shot over 0.8s without a word.
- **Energy.** The narrator sounds like a friend telling a crazy story: awake, fast, amused or outraged, never dark, slow or hushed. A take more than 4 dB under the narrator's usual level is re-recorded with brighter tags, not kept. Test a new narrator voice with one hook line and a Gemini listen ("energetic or hushed?") before the first episode.
- **Storyteller mode (second person).** Set `series.json` `narration: "storyteller"` and the storyteller (`narratorVoiceId`) tells the episode to the viewer as "du"/"you": the viewer is the protagonist on screen, who may never speak. This is the format of the most-watched story shorts (measured on three viral German horror shorts, 2026: a young, energetic, never whispering narrator, 2.3-3 words per second, speech over 85-95%, cuts every 1.5-3s, word-by-word captions, bright pictures). The storyteller narrates in every scene; the other characters may carry up to ten short dialogue lines between the narration, and the lint adjusts to both.
- **Narrator mode by default.** The protagonist tells the story in his own voice as `thought` lines (mouth closed), in the first person and the past or present tense, fast and continuous, like telling a friend: "Samstag, 5:30. Mein erster Lauf. Nach 300 Metern lag ich auf dem Boden." The picture shows what he says, cut by cut. This is what keeps the sound running without dead air.
- **Dialogue only for the punches.** 2-4 dialogue lines per episode: the insult, the reveal, the comeback, the threat. Each is short (max 8 words) and lands without a reaction pause; the reaction is the next shot.
- **Dying, fainting, crying:** weak, broken, quiet delivery (`tags` like `weak`, `breathless`, `crying`), never shouting. Vows and decisions: firm and confident, never whispered.
- One take per thought: a speech that belongs together is one line, so the voice does not reset between sentences.
- Lines sound like the people: teenagers use short, everyday words ("Chill mal", "Lieber nicht"). A bully is smug in three words, not a paragraph.
- **Humour in every episode.** At least two light beats (an absurd comparison, a dry comment from the narrator, a side character's over-reaction, a sound word on screen like `*BRRRR*` or `*LACH*` as a `stamp`). Drama alone gets swiped away.
- **Captions.** Every spoken line is captioned automatically in the centre of the frame, two or three words at a time, with the spoken word lit up in yellow. Mark the hook, the reveal and the vow with `highlight` (the spoken word turns red). Set `caption: false` only for background chatter and for a line whose words a `title` card already shows.

## 6. Sound design: a bed, a sound on every cut, then the exact ones

- **Music bed under everything, with a beat.** `series.json` `music` (or the plan's) is generated once with ElevenLabs Music (instrumental, cached) or taken from `public/`. It must have drums and a clear beat (100-130 bpm): a game or lo-fi hip-hop beat for comedy, a driving trap or synth beat with drums for threat. A drone or pad without drums is not a bed: viewers hear "no music" (the pilot's pulse drone). `produce` levels it from loudness, 10 dB under the voice between lines and 16 dB under it while anyone speaks (`series.json` `music.gapDb`/`underDb` change it; a dark or busy bed needs 12/18), so it is always heard. Mute it only for a silence that is the beat (`music: false` on that scene).
- **Every cut and every pop has a sound.** `direct` adds them automatically: whoosh on a whip or glitch, shimmer on a flash, a soft swoosh on a cut, pop on titles, stamps and counters, impact on `slam` and `punchZoom`, a ding on a `hud` change, a reveal on `choice` and `compare`, a rewind on `timeCard`. A planned sound at the same moment replaces it; `sfx: false` on an event or `autoSfx: false` on the plan switches it off.
- **Hooks open on sound.** The first frame has the narrator, a hit or the bed; never silence.
- **Exact sounds for actions we see** (knock, thud, notification, footsteps, a bite into an apple), starting with their picture. A voice through a door is a `dialogue` line from an off-screen speaker after a `knock`.
- **Sound words on screen.** Write the funny sounds as `stamp` or `slam` text (`*KNACK*`, `*GLUCK GLUCK*`, `*HAHAHA*`) so they land with the sound off.
- One `ambience` per present-day location, under the bed. The finished episode is normalised to -14 LUFS.

## 7. Picture

- **Characters read at a glance.** Exaggerate the archetype in the look: the loser has taped glasses, acne, greasy hair and a stained hoodie; the bully has a smug grin and expensive clothes; the popular girl has perfect hair and a cold look. A stranger must know who is who from one frame.
- **Hands stay still while talking** (the engine never adds speech gestures). Acting is eyes, brows, mood, posture and camera.
- **Everyone looks at someone.** Listeners look at the speaker; a mocked character looks down.
- Use the camera: push in on the face for emotion, cut to the phone or the door for information, pull back for isolation. Keep every camera inside the set (`session -- lock` warns when a framing shows the edge).
- Phone screens are story beats: the photo appears first, then messages arrive one by one, then reactions climb. Never show a finished chat.

## 8. Before locking: the checklist

`npm run session -- lock` prints `warnings` for the rules it can measure (opening title and first sound, intro before the hook, runtime, dead air, long scenes and slow average cutting, static shots, missing transitions or labels, camera past the set, missing hud, end card, speech share, words per second, dialogue count, wordless shots, missing music). Fix each one or keep it on purpose with one sentence in `brief.md`. Then check the rest yourself:

1. The first frame is a close-up of the episode's strongest moment and the hook reads muted; the series intro comes after it.
2. A stranger who never saw an earlier episode understands the hook.
3. Each beat has one turn, the turns escalate, and there is a new shot every 1-3s.
4. The protagonist narrates continuously; dialogue is only the 2-4 punches; at least two light, funny beats.
5. Every time jump has a transition and a label.
6. No sound from the "never" list above.
7. The `hud` is on screen and at least one number moves.
8. The ending pays off something and opens a new question; the end card or A/B choice is there.
9. All three layers of section 10 are there, and every sentence has its own picture.
10. The writer's room pass (`screenwriting.md`) is in `brief.md` and its table read passes: no line spoils a twist, the suspicion ladder climbs step by step, every scene changes a value.

## 9. Retention engine: progress, choice, payoff

- **Meter (`hud` item with `meter: true`).** A vertical gauge on the left edge that fills from green to red with `bar` (PEINLICH, CHAOS, PULS): the standalone default, readable without a word. Start it low and move it with a `hud` event on every escalation step.
- **Progress panel (`hud`).** The series defines 2-3 numbers the viewer follows from episode to episode in `series.json` `hud` (for example `{ "key": "days", "label": "Noch", "value": "360 Tage" }`, `{ "key": "glow", "label": "Glow-up", "value": "3%", "bar": 0.03 }`, `{ "key": "cash", "label": "Kasse", "value": "0 €" }`). Every plan copies it into `plan.hud` with this episode's starting values, and a `hud` event `{ key, value, bar? }` changes a value on screen when the story earns it (the win pops and the bar slides). Every episode moves at least one number. A ticking clock is a `hud` event with `countdown` (whole seconds) and optionally `zeroAt` (a later scene id, where it reaches 0:00): it runs down on screen and turns red for the last 10 seconds. An item with `hidden: true` appears with its first change. Viewers read a pulse, a timer or a live clock at once; prefer such self-explanatory numbers over abstract counts.
- **Show the transformation early.** Glow-up and revenge stories open on the payoff when they have one (Tag 1 → Tag 29 in two seconds, the old face next to the new one), then tell how.
- **The audience decides.** End on an A/B `choice` card with "Schreib A oder B in die Kommentare", about this episode's own incident, so a stranger can vote. In a standalone video the question is the comment debate and is never paid back. In a serial the next episode pays the vote back in one line once its own incident is running (after 15 s, lock gate), or shows the consequence as part of the new incident; never as its opening.
- **Bright by default.** Day scenes, saturated colours and big expressions; dark or black-and-white shots are short accents (a memory, a threat), never the first frame. The audit fails a render darker than 95 on average, darker than 75 in its first 2 s, or dark for more than 10 s in a row or 35% of the runtime.

## 10. Depth: three layers in every episode

A glow-up or revenge episode that only carries out the last vote ("he ignored him", "he ate an apple") is too thin. Every episode has all three layers and a twist:

| Layer | Question | On screen |
| --- | --- | --- |
| **Body** (progress) | What changed this week? | a test, the scale, the mirror, clothes, a `compare` before/after split; a `hud` number moves |
| **Heart** | Why was he like this, and what does it cost? | one short real moment: family, loneliness, comfort eating, fear, a setback |
| **Conflict** | A move against the antagonist | a small win, a clever move or a new threat; the rival's `hud` bar drops or rises |

- **Use the protagonist's edge.** A hero who lived it before knows every bad day in advance: open on "Im ersten Leben war heute der Tag, an dem …" and change that day. The edge gives every episode a stranger-proof hook and its own topic.
- **The vote is a consequence, not an opening.** Once this episode's own incident is running, one line ("Ihr habt gewählt: Ignorieren.") and the consequence as an event. The vote is a strategy, never the whole episode, and never the first 15 seconds.
- **Every sentence is a picture.** Illustrate the words literally: "mein Rücken ist 80" gets a sign "RÜCKEN-ALTER: 80 JAHRE", "700 von euch" a long table of follower names, a memory a polaroid with "MIT 12". Talking heads repeating the line are the last resort.
- **Visible change.** The hero looks different every two or three episodes (conditions per stage: fewer pimples, new hoodie, haircut, new glasses) and a `compare` split shows it. Allow setbacks: a relapse episode where a number drops is honest and drives comments.
- **Real people.** The antagonist has a reason (pressure at home, jealousy), the family has its own problem, a new character carries a mystery. One line of each per episode, never a subplot that needs earlier episodes.
- **A twist before the choice.** The last five seconds turn something we thought we knew, then the A/B card asks about it. Options are concrete, funny and equally tempting.

## 11. Lessons from a finished glow-up serial (votes and arcs apply to `serial` only)

- **No series intro by default.** An intro costs 4-6 seconds of the first minute with nothing new. Open on the hook, say the premise in 5s, and add an intro only when the creator asks.
- **The vote is paid back, but not first.** From episode 2, the episode opens on its own incident; the previous vote returns as one line (and, if wanted, a result card) after 15 s. (Earlier versions put the card at 2-8 s; strangers did not understand it and swiped.)
- **Vote questions move the story.** Do not ask the same antagonist question every episode; alternate between body, heart and conflict, and make the options concrete and funny.
- **The last picture is the protagonist head to toe**, current look, with the title above (never covering him). It is the thumbnail of the episode and the proof of progress.
- **The creator writes scenarios, the skill sets timings.** When the creator hands over a scenario, keep their events and order, and let `plan.json` and `session -- lock` decide seconds; never promise second counts in the pitch beyond the target runtime.
- **Only what the picture shows is said.** Never invent an event the video does not contain (a class photo, a person) in captions or comments; check against the locked plan.
- **Finale shape.** Jump forward in time, show the payoff (the transformation next to the starting point), close the promise made in episode 1 and announce the next series in one line.
- **Reality check on growth.** Retention beats polish: check the first 3 seconds and the share of viewers who stay past 5s (platform insights) before changing anything else.

## 12. Lessons from a horror serial (apply to horror)

- **No rule cards.** "Regel 1/2/3" title cards read as a quiz, not a story. State a fact once as a plain narrator observation and let a `hud` timer carry it.
- **The narrator reacts like a person.** Everyday attitude first (annoyed, sarcastic), then noticing, then fear; never a line that states the twist ("he is no longer human"). See `screenwriting.md` sections 4-6.
- **Transformations stay half-hidden.** The light dies, a beat on an empty dark frame with the heartbeat rising ("Wo ist er hin?"), then only a partial backlit silhouette with the head out of frame. The full monster is never shown in light inside the episode that introduces it.
- **Body numbers carry tension.** A pulse in the `hud` that climbs with every threat, and a countdown (`countdown` + `zeroAt`) for the light or the deadline, say more than any explanation. A heartbeat in the music bed under the whole episode is the cheapest suspense there is.
- **Horror stays bright.** Lit stairwells and saturated rooms; darkness only as short accents near the end. "The light goes out" is drawn as a lit blue night with a coloured key light, never black: a plot where the light dies for half the episode fails the audit (the pilot ran 29 s dark in a row). A dark first frame loses strangers.
- **Text never sits on the captions.** A number or word shown while someone speaks is a `stamp` away from the caption band, not a `numberPop` (the lint warns).
- **The cover keeps the face.** Pick a cover camera where the title card sits above the face, never over it.
- **Monster voice on the final words.** A transforming character speaks normally and breaks only on the last words; never whispered, and the very last word may be small and human again.
- **An everyday threat first.** Open on something every viewer knows (the neighbour who complains about noise, a partner's phone), not on a supernatural rule; the supernatural arrives once they care.
- **New evidence every 4-5 seconds** in the middle: each beat a new proof that something is wrong, not a side errand.
- **Exaggerated faces.** Sweat drops, huge eyes, shaking: a face must read on a phone at arm's length.
- **The bed never stops.** A full drop-out of music and ambience sounds like a broken phone; at most 0.5s of near-silence, right before a scare.
- **Merge repeated pleas.** Three dialogue lines with the same tactic slow the middle; keep one per tactic (`screenwriting.md` section 3).

## 13. Comedy and embarrassment: the escalation chain (standalone default)

Measured on the creator's four reference shorts (2026-12: a crinkling pad in a silent classroom, a collapse on the bed that ends in hospital, thumbs that grow abs from scrolling, a dating explainer): 34-64 s, 92-100% speech at 2.8-4.8 words per second, a cut every 1.1-2 s, bright daylight, a bouncy beat, and no silence.

| Step | Time | Job |
| --- | --- | --- |
| Situation | 0-3 s | "Du hast …" + the embarrassing or absurd detail, on a body in action (feet walking, a face, a thumb) |
| Cause | 3-8 s | one line of why it is like this (late this morning, folded it wrong) |
| Chain | 8-45 s | 4-8 consequences, each caused by the one before and bigger, louder or more public (the room goes silent, a classmate notices, the teacher asks, grandma calls the ambulance, the neighbours film) |
| Turn | 45-55 s | the last way out fails or backfires (no pads left, only a tampon you never used) |
| Punchline | last 3-8 s | a deadpan twist or a lie everybody sees through ("Hausaufgaben"), then the A/B question where both options cost something |

- **Deadpan narrator.** The storyteller states absurd facts like the weather; the joke is the picture and the number ("Vier Minuten. Für zwei Meter."). Never explain a joke, never laugh at it.
- **Numbers and meters make it funny.** A `meter` hud item (PEINLICH, CHAOS, DURST) climbs with every step and pops at the turn; checkmark stamps ("SUPER ✓", "PERFEKT ✓") are sarcastic; time stamps exaggerate ("9 Stunden später").
- **Literal pictures.** Every sentence is drawn literally and big: the crinkle as a `*KNISTER*` stamp at the foot, thumbs with abs, five doctors around one bed.
- **Public audience.** The escalation peaks when strangers watch: classmates turn, neighbours film, the whole room stares. Draw the watchers.
- **A recurring look, not a recurring plot.** The same narrator voice, meter, font and art style make videos recognisable; the cast changes with the situation.

## 14. Look: `cel` or `lowpoly`

`series.json` `look` sets the art direction for every new character and set.

- `cel` (default): `3px #1E1B18` outlines, flat cel shading, the shared `Puppet` rig.
- `lowpoly`: the look of the comedy references. No outlines; every form is a block or faceted solid with a lit top, a base front and a shaded side (`Box`, `Facets` and `shade` in `backgrounds/layer.tsx`); bright daylight, light floors, saturated clothes, plain backgrounds behind the character. Characters are blocky (square head, box torso, cylinder limbs), with big simple eyes and brows that carry the acting. Details: `references/characters.md` and `references/environments.md`.
