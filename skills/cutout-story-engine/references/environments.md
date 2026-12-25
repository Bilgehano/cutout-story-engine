# Environment building

For `look: "cpp3d"`, use `references/hybrid-3d.md`: the plate supplies the back layer and ambient movement. Keep the SVG layers below transparent around the actors and props.

## 7. Environment layer hierarchy

A background component receives `BackgroundProps` and renders, inside one `AbsoluteFill`:

```
<g id="back">          sky / wall / far scenery (colors by timeOfDay)
<g id="mid">           furniture, window with scrolling view, door (rotates by doorState), lamp (opacity by lightFlicker), phone prop (shake when phoneVibrate)
{children}             characterSlot: characters are injected here
<g id="foreground">    desk / counter / plants drawn IN FRONT of seated characters
```

Time-of-day palettes: `day` bright and neutral, `sunset` warm orange wash + long shadows, `night` a **lit** blue scene (mid blues and violets, not near-black) with a warm or coloured key light. Every set, night included, must reach a mean brightness of 100 and saturation of 12 in its check still (`npm run audit -- out/environments/<Id>.png`); viral references average 111-130. Dark brown doors, black hallways and grey walls read as "nothing to see" on a phone: use saturated wall colours, light floors and a strong key light. A blackout is a few seconds of a dark accent, drawn as deep blue with the character's face still lit. Props animate from frame/props only (e.g. phone shake = `Math.sin(frame * 2.4) * 4` while `phoneVibrate`). Wrap each layer in an SVG `<svg viewBox="0 0 1080 1920">` positioned absolutely so z-order is explicit: `back`, `mid`, `children`, `foreground`.

## Low-poly sets (`look: "lowpoly"`)

Bright daylight rooms built from flat-shaded blocks without outlines: walls in light pastel or mint, light wooden or tiled floors, furniture as `Box` blocks (desks, beds, a fridge), windows as bright rectangles, a soft shadow under every object. Keep the background calmer and less saturated than the characters so they pop, and leave the floor plane visible: the references shoot from low angles (feet walking down an aisle) and from above (a body on a bed), so plan cues for those framings.

## Lessons

- **State that changes stays changed.** A set whose prop changes on a cue (a clock flips, a door breaks, a cup spills) also offers a cue for the changed state from the first frame (`after`), so later scenes of the same set show it without replaying the change. Document both in the component comment and the design.
- **Keep the top band free.** The HUD and the title card sit in the top ~280px of the screen. On full-screen UI sets (phone chats, video calls, a computer screen) place headers and name bars so they stay below that band at the zoom the plan uses: screen y = 960 + (canvasY - cameraY) * zoom.
- **Captions sit at mid-height.** Keep a chat bubble, label or photo the viewer must read above the caption zone (about canvas y 1000-1150 at zoom 1.2), or make it short enough to end above it.
- **One set, several screens.** A phone set can show several chats chosen by cues (a chat list by default, then each conversation); give the most specific cue priority and let a reply cue add to its conversation.

## QA

Props `{"environmentId":"Bedroom","characterId":"Mara","pose":"sitting_desk"}`:

`npx remotion still src/index.ts EnvironmentCheck out/environments/Bedroom.png --props=src/data/check.env.json --scale=0.5 --log=error`
