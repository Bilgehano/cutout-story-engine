# Environment building

## 7. Environment layer hierarchy

A background component receives `BackgroundProps` and renders, inside one `AbsoluteFill`:

```
<g id="back">          sky / wall / far scenery (colors by timeOfDay)
<g id="mid">           furniture, window with scrolling view, door (rotates by doorState), lamp (opacity by lightFlicker), phone prop (shake when phoneVibrate)
{children}             characterSlot: characters are injected here
<g id="foreground">    desk / counter / plants drawn IN FRONT of seated characters
```

Time-of-day palettes: `day` bright and neutral, `sunset` warm orange wash + long shadows, `night` desaturated blue wash with warm lamp glow. Props animate from frame/props only (e.g. phone shake = `Math.sin(frame * 2.4) * 4` while `phoneVibrate`). Wrap each layer in an SVG `<svg viewBox="0 0 1080 1920">` positioned absolutely so z-order is explicit: `back`, `mid`, `children`, `foreground`.

## Lessons

- **State that changes stays changed.** A set whose prop changes on a cue (a clock flips, a door breaks, a cup spills) also offers a cue for the changed state from the first frame (`after`), so later scenes of the same set show it without replaying the change. Document both in the component comment and the design.
- **Keep the top band free.** The HUD and the title card sit in the top ~280px of the screen. On full-screen UI sets (phone chats, video calls, a computer screen) place headers and name bars so they stay below that band at the zoom the plan uses: screen y = 960 + (canvasY - cameraY) * zoom.
- **Captions sit at mid-height.** Keep a chat bubble, label or photo the viewer must read above the caption zone (about canvas y 1000-1150 at zoom 1.2), or make it short enough to end above it.
- **One set, several screens.** A phone set can show several chats chosen by cues (a chat list by default, then each conversation); give the most specific cue priority and let a reply cue add to its conversation.

## QA

Props `{"environmentId":"Bedroom","characterId":"Mara","pose":"sitting_desk"}`:

`npx remotion still src/index.ts EnvironmentCheck out/environments/Bedroom.png --props=src/data/check.env.json --scale=0.5 --log=error`
