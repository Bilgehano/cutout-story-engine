# Storytelling and direction

## 0. What decides the cut

Start with the creator's intent, the genre promise and the selected Library card. Reference clips are examples, not quotas. `session -- lock` checks the plan, standalone continuity and any explicit `series.json.maxRuntimeSec`. Only the creator can waive a gate. The audit measures the export; it cannot judge a performance or authorize a retry.

## 1. Standalone or serial

- **Standalone:** introduce and resolve one incident without needing a recap, a prior vote or a sequel. A disturbing ending can still answer the opening question.
- **Serial:** save `title`, `logline`, `genre`, `audience`, `language`, `tone`, `protagonist` (id, want, wound, look), `rules` and `arc` in `series.json`. Give each arc entry an `episode` and a `beat` with an immediate goal, setback and consequence. Anchor the season in a tangible goal. Compress a novel around its reversals rather than adapting every subplot.
- Resume the next unplayed beat via `session -- summary`. Orient a stranger through the present conflict. Resolve any earlier cliffhanger and let the consequence open the next thread. Use an intro only on request.

## 2. Story-led timing

Write the last image and the opening question it answers. Work backwards to the clue that makes the answer fair. For each scene write: **because of what → what the character notices → what they do about it → what becomes possible or impossible**. If the next scene could play unchanged without this one, merge it or give it a consequence. Protect the first reaction to each discovery.

Time the resulting actions, natural delivery and listening beats. Sum them for the runtime. If an explicit limit conflicts, simplify the incident rather than speeding up every voice or losing the cause of the ending.

## 3. Rhythm by genre

| Promise | Open on | Hold or cut for | Payoff |
| --- | --- | --- | --- |
| Horror (§12) | a familiar safety cue behaving incorrectly | the listener locating the source, a defence failing | proof that changes what was safe |
| Mystery | a contradiction the viewer can inspect | a fair clue, the wrong inference, the test | the same clue read differently |
| Drama | a person about to lose something specific | hesitation, a choice, the other person's response | an irreversible cost or repair |
| Comedy (§13) | a recognizable want and a bad method | anticipation, escalation and the witness's reaction | a reversal that follows from the method |

One room can sustain an entire incident. Change the viewer's knowledge, not the wallpaper. Keep a still frame when movement would point out a hidden clue. Remove a pause only if nothing changes in the viewer's expectation.

## 4. Time and memory

Make each time change legible through a matched object, light, sound, transition or short `label` in the episode language. SVG `perspective: "memory"` darkens and desaturates the picture. Establish the return to the present with the same anchor.

## 5. Performance

`narration` is the storyteller; `thought` is private and `dialogue` is audible to other characters. Keep viewpoint consistent. Narration adds knowledge, stakes or perspective the image cannot supply. Leave discovery to the audience.

For each voice establish a natural register and the pressure that changes it. Read consecutive lines as a single performance: who is listening, what must the speaker conceal, which word changes the listener? Keep a continuous thought in one take. Split on a change of intention, space, speaker or an intentional pause. See `sound.md` for what reaches the voice model.

## 6. Sound perspective

Choose the sound that matters most in each beat. Establish the room, locate the source, then change distance, rhythm or absence when the story changes. Keep a consistent room tone across angles in the same place. Check a Library sound's material, distance and decay before reuse. Remove a competing cue before raising the voice. A score, title hit or transition sound needs its own dramatic purpose.

## 7. Picture

Give each character a recognizable outline, posture and gaze. Establish screen geography before breaking it. Show a change of thought with eyes, brows, posture or distance from the threat. Frame the evidence and the person who can see it. Direct the camera toward new information, keeping the frame inside the set. Inspect important details at phone size with captions in place.

## 8. Before lock and on the export

1. Retell the incident without the brief. Identify the want, obstacle, choice, consequence and answer to the opening. Point to the scene proving each link.
2. Check the opening, each turn and the ending muted. Locate the clue, the first reaction and the resulting change. Check exactly when a concealed detail becomes recognizable.
3. Read the sound sequence alone; on the export listen if possible. Check identity, emotional progression, room continuity, effect timing and whether the key words survive. A loudness number cannot establish any of these.
4. Compare the decisive shots to the chosen style card and the genre promise. If a cue contradicts the story, fix the draft before lock. After render report time, impact and proposed repair; leave the media untouched. Name unverified checks.

## 9. Optional graphics

Use `title`, `endCard`, `choice` or `hud` only when they clarify the story or implement an agreed format. Keep text clear of faces and captions. For a tracked value copy the starting `hud` item from the series and update it with `{ key, value, bar? }` when earned. `meter: true` draws a gauge; `hidden: true` waits for its first change. A `countdown` with `zeroAt` reaches zero in the named later scene.

## 10. Audience-led stories

Use a supplied vote result after establishing why it matters. Give both choices a concrete cost. In a standalone story a discussion question belongs after the payoff and can live in the post instead of on screen.

## 11. Progress and revenge serials

Tie visible progress to emotional cost and conflict. Show the initial state, the tactic, resistance and the small win or setback. Carry changes through outfits and conditions; use `compare` when the contrast itself is the evidence. Pay off the season promise by returning to the starting image.

## 12. Horror

- **Fear:** name the protection the protagonist trusts and how the threat exploits it. Establish normal behaviour before violating it. Each attempted defence must change the danger. A puzzle becomes horror when the viewer knows what the answer will cost.
- **Design:** choose a recognizable silhouette and one wrong physical behaviour tied to the premise. Test it without a caption, glowing eyes, a sting or a familiar monster face. If the threat looks friendly or generic, change its proportions, stillness or movement before adding effects.
- **Reveal:** specify what the audience can see, what the protagonist can see and what remains occluded in each shot. Use negative space, a foreground edge or backlight. Keep the defining feature hidden until its discovery changes a decision. A full view is optional. Show the reaction at the first perceptible evidence, not several lines later.
- **Light:** preserve a readable edge, eye line or moving object against shadow. Check the actual crop before, during and after the reveal. Lift local contrast rather than flooding the room.
- **Sound:** establish a credible source, then break one expectation. Let the listener react before explaining. Keep any imitation close enough to the familiar voice to be believable; reserve distortion for an earned break.
- **Example:** a guard recognizes the night cleaner by the squeak of a heavy cart. He unlocks the service lift. The squeak stops but the wheels keep turning. He pulls the gate shut; the same squeak answers from inside his booth. Hold on his eyes turning toward the reflection. The sound changed sides because he opened the gate; stage the crossing so the ending can be reconstructed.

## 13. Comedy and embarrassment

Let a bad tactic cause a bigger problem: an attempt to hide a noise draws a witness, the cover story recruits more witnesses, the solution exposes the original mistake. Contrast a dry voice with a disproportionate picture. A reaction hold, a meter, a literal visual gag or a rhythmic cut can land the reversal. Choose what fits; stop once the joke lands.

## 14. Renderer

`cel` uses outlined SVG and flat shading; legacy `lowpoly` uses faceted SVG planes. Follow `characters.md` and `environments.md` for implementation. `cpp3d` uses `cpp3d.md` and Code to Video for all visual direction and rehearsal.
