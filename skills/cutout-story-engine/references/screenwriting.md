# Screenwriting: the writer's room pass

`/create` runs this pass in step 3, before any timing or `plan.json`. The playbook (`storytelling.md`) decides how an episode holds a viewer; this file decides whether the story is any good: who wants what, what stands in the way, what the viewer knows when, and whether every line earns its place. It is written for 45-95 second vertical episodes, where a feature film's craft has to fit into 15-25 beats.

Work in this order. Each step writes one short block into `brief.md` under `## Writer's room`, so a later revision can see why the story is built this way.

## 1. Series engine (new series only)

A series is a machine that produces a new conflict every episode. Before the first episode, write:

- **Logline:** protagonist + situation + what is at stake + the ticking element, in one sentence.
- **Engine:** the situation that renews itself ("every neighbour turns into what they wished for", "a new customer brings a new impossible order"). Test it: write eight future episodes in one line each. If they repeat or run dry by the fifth, the engine is too thin; widen it before writing episode 1.
- **Character web:** the protagonist, one recurring ally, one recurring threat and a rotating guest per episode. Each of them wants something that collides with the protagonist's want.
- **Tacit contract:** the three things every episode promises (a new monster, a choice, a ticking clock). The audience comes back for these; never drop one.

## 2. Genre: hit the beats the audience expects

Pick a primary genre and mix in one or two more. Each genre promises the viewer a specific experience; missing its beats feels generic even when the craft is fine.

| Genre | The promise | Beats a short episode must hit | Fails when |
| --- | --- | --- | --- |
| Horror | Dread that only grows | A barrier (door, light, rule) that will fail; pressure that only rises (closed space, no help, a wound, a lie about the threat's real strength); reveals as faster and faster nightmares | The threat is shown in full too early, or the pressure drops |
| Mystery / thriller | A question the viewer wants answered | A fair clue in every episode; a reveal that changes the meaning of what we saw | Clues are hidden from the viewer, or the reveal comes from nowhere |
| Comedy | Escalating embarrassment | A want, a wrong method, three escalating attempts, a reversal | Jokes are told instead of played, or nothing escalates |
| Underdog / glow-up | Earned progress | A visible small win each episode and its cost | Wins come free, or no number moves |
| Revenge | Satisfaction | A wrong we feel, a clever move, the antagonist's face when it lands | The antagonist has no reason, or the move is luck |
| Romance | Two people pulled together and apart | An obstacle between them that is part of who they are | The obstacle is outside them only |

**Horror in particular:**

- **The monster is a double.** It embodies a fear or a desire of the protagonist (a neighbour obsessed with silence threatens the one who lives in silence). Say in one sentence which fear or desire it mirrors; if you cannot, the monster only startles.
- **Dread beats shock.** What we almost see is scarier than what we see. Keep the threat's real form back until the series has earned it; the cliffhanger always holds the last piece.

## 3. Episode spine

- **The want this episode:** concrete, small and now ("keep the door shut until the light comes back"), not the season goal.
- **Stakes said aloud once,** in the narrator's words, early.
- **Each scene changes a value.** Safe becomes unsafe, hope becomes doubt. A scene that ends where it began is cut or merged.
- **Enter late, leave early.** Start a scene at its last possible moment and cut as soon as the change lands.
- **Escalate by tactic, not repetition.** When a character pushes the same want again, it uses a new tactic (polite, then flattering, then begging, then demanding). Two lines with the same tactic become one.
- **The darkest point comes just before the choice,** and the choice is between two options that both cost something.

## 4. Suspense and information control

Suspense needs the viewer to know enough to fear, and a clock. Before writing lines, decide for every beat what the viewer learns, what is withheld, and whether they are being misled.

**The suspicion ladder.** Anything uncanny climbs step by step, one beat and one image per step, never skipping:

1. normal, a little annoying;
2. one odd detail;
3. something is wrong;
4. a threat;
5. a partial reveal.

For example: "Three in the morning, and he's complaining again?", then "Wait, why does he look so strange?", then "His eyes. Something's off. And he's shaking." Each step is a close-up that proves the line.

**Half-hidden reveals.** Show a transformation or a monster through:

- darkness, with one light source;
- a backlit silhouette with its head out of frame;
- fog or breath on the lens;
- the edge of the frame;
- sound before the image;
- an empty frame where the figure just stood ("Where did he go?").

The camera may come close, but never shows the full thing in light until the payoff episode.

## 5. Twist protection

- **The narrator observes and reacts; the viewer concludes.** No line states the conclusion the picture should prove: never "he is no longer human", never "he knows your name" when the story has not set it up. Replace a conclusion with an observation plus a feeling.
- **Audit every narrator line.** Ask: "Does this give away what the next three beats should reveal?" If it does, cut it or turn it into an observation.
- **No game mechanics unless the story is a game.** Numbered "Rule 1/2/3" cards turn a story into a quiz. State facts as plain observations instead ("The light out there goes off after sixty seconds."). The timer on the hud does the rest.

## 6. The narrator's voice

- **The narrator is a person in the room, not a rulebook.** They have an attitude: sarcastic about the everyday first, then curious, then scared. That shift is the tension curve the viewer hears.
- **Humour comes from the attitude,** not from jokes: a dry comparison, an annoyed question, understatement in the middle of danger.
- **Short sentences,** 3-8 words, one per picture.
- **Second person** (storyteller mode, `storytelling.md` section 5) makes the viewer the protagonist; first person makes the protagonist a friend telling a story. Pick one per series.

## 7. Dialogue

- **Every line is an action.** The speaker tries to get something: persuade, threaten, plead, deflect. Write the action next to the line in `intent` ("flatters to get in").
- **Subtext.** What they say is not what they want: "It's so quiet at yours" means "let me in". On-the-nose lines ("I want to come in and hurt you") kill tension.
- **One voice per character.** Vocabulary, sentence length and rhythm differ. Cover-the-names test: cover the speaker names; each line should still tell who speaks.
- **Short punches.** At most 8 words per dialogue line in short form; one take per thought.
- **The last words carry the turn.** A monster or villain voice changes on the final words of a line, never on the whole speech.

## 8. Setups and payoffs

- **Plant 1-3 seeds per episode:** an object, a habit or a detail (orange earplugs, a voicemail never played, a note signed with initials).
- **List them in `brief.md`,** with the episode where each pays off; record series-wide seeds in `series.json` `arc`.
- **Pay off at least one earlier seed per episode** from episode 2 on.

## 9. Table read (before `plan.json`)

Read the script top to bottom twice and fix what fails:

1. **Ears only:** does it make sense with eyes closed? Is every reveal heard: a line, a sound or a silence?
2. **Eyes only:** does it make sense muted? Is every reveal seen?
3. **Want and stakes:** is the protagonist's want clear in the first 10 seconds, and the stakes said aloud?
4. **Scene changes:** does every scene change a value, and does the pressure only rise?
5. **The ladder:** does the suspicion ladder climb without skipping a step?
6. **Spoilers:** does any line spoil a twist or state a conclusion?
7. **Voices:** do the voices pass the cover-the-names test?
8. **Tactics:** is any tactic repeated, and can two lines merge?
9. **Choice:** does the ending choice cost something either way?
10. **Seeds:** are the seeds planted and listed?

## 10. Deeper craft (optional)

If the `screenwriting` plugin is installed, consult only the section the problem needs, then translate it into these rules; never paste from it:

| Problem | Skill and section |
| --- | --- |
| Genre feels generic | `sw-genre-anatomy`: the genre's section and its diagnostic |
| A scene is flat | `sw-scene-craft` |
| Lines are on-the-nose | `sw-dialogue` |
| Engine test for a new series | `sw-series-engine-bible` |
| A flat character or a weak antagonist | `sw-character-conflict` |

This file is complete without the plugin.
