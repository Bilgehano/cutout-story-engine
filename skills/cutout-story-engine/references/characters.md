# Character building

## 2. Character SVG layer hierarchy

Draw back-to-front. Every layer is a named `<g id="...">`. Props make colors customizable (`colors?.hair ?? "#3B2A20"`).

```
<svg viewBox="0 0 600 1200">
  <g id="shadow">            ground ellipse (standing) -- skipped when sitting_desk
  <g id="body-root">         breathing + sway transform (translateY / scaleY around hips)
    <g id="hair-back">
    <g id="leg-back"> <g id="leg-front">          (standing only; sitting_desk hides legs behind the desk)
    <g id="arm-back">        upper arm -> <g id="forearm-back" transform=rotate(a, elbowX, elbowY)> -> hand
    <g id="torso">           outfit, collar, neck
    <g id="head">            pivot at the neck; tiny tilt on gestures
      <g id="face">          skin, ears, nose, cheeks, freckles/scars
      <g id="eyes">          whites, pupils (offset by eyeLook), eyelids (blink), glasses
      <g id="eyebrows">      lerped from prevMood -> mood with moodBlend
      <g id="mouth">         9-viseme switch (see below)
      <g id="facial-hair">
      <g id="hair-front">    fringe, hat
    <g id="arm-front">       same elbow-pivot structure as arm-back
```

Mandatory behaviours:

- **Breathing:** `Math.sin(frame / 22)` drives a +/-3 unit `translateY` and a +/-0.4% `scaleY` on `body-root`.
- **Auto-blink:** a blink every ~105 frames: `const phase = frame % 105; const blink = interpolate(phase, [0, 3, 6], [1, 0.05, 1], { extrapolateRight: "clamp" })`. Offset the phase per character so two characters never blink together. Scale the eyelid/eye `scaleY` by `blink`.
- **eyeLook:** pupils translate by `eyeLook.x * 7` and `eyeLook.y * 5` units (clamped inside the eye white).
- **Mood eyebrows:** define a target `{ lift, tilt, curve }` per mood; blend `prev -> current` using `moodBlend` (already a Remotion `spring` computed by the composition). Mouth corners may follow the mood only while the mouth is `X`.
- **Arms:** the engine renders every character `still` (no speech gestures: waving hands while talking looked random). Arms keep a rest pose that suits the character (hands in pockets, arms crossed, clutching a strap) and change only for planned actions such as clutching the chest or covering the face.
- **Readable at a glance:** exaggerate the archetype in the look so one frame tells who is who (taped glasses, acne and greasy hair for the outsider; a smug grin and expensive clothes for the bully). Faces carry the acting, so eyes, brows and the mouth corners must read at 30% size.
- **Poses:** `standing` draws the full body; `sitting_desk` draws torso up, hands resting/gesturing above the desk line (the desk is a foreground layer of the environment); `lying_floor` draws the full body collapsed horizontally, inside the 600-unit box width, resting on its bottom edge (the floor line), with no standing shadow. The environment must keep that floor area unobstructed.

## 3. Rhubarb viseme switch-case

Always implement all nine shapes. `X` is the closed/idle mouth.

```tsx
const Mouth: React.FC<{ shape: MouthShape }> = ({ shape }) => {
  switch (shape) {
    case "A": // closed, P / B / M
      return <path d="M-14 0 Q0 2 14 0" stroke={OUTLINE} strokeWidth={3} fill="none" />;
    case "B": // slightly open, clenched teeth: K / S / T / EE
      return <rect x="-16" y="-4" width="32" height="8" rx="3" fill="#6B2D2D" stroke={OUTLINE} strokeWidth={3} />;
    case "C": // open: EH / AE
      return <ellipse cx="0" cy="2" rx="16" ry="11" fill="#6B2D2D" stroke={OUTLINE} strokeWidth={3} />;
    case "D": // wide open: AA
      return <ellipse cx="0" cy="4" rx="18" ry="18" fill="#6B2D2D" stroke={OUTLINE} strokeWidth={3} />;
    case "E": // rounded, slightly open: AO / ER
      return <ellipse cx="0" cy="3" rx="11" ry="13" fill="#6B2D2D" stroke={OUTLINE} strokeWidth={3} />;
    case "F": // puckered: UW / OW / W
      return <ellipse cx="0" cy="2" rx="7" ry="8" fill="#6B2D2D" stroke={OUTLINE} strokeWidth={3} />;
    case "G": // upper teeth on lower lip: F / V
      return <path d="M-15 -3 H15 Q10 8 0 8 Q-10 8 -15 -3 Z" fill="#6B2D2D" stroke={OUTLINE} strokeWidth={3} />; // + white upper teeth rect
    case "H": // tongue up: L
      return <ellipse cx="0" cy="3" rx="15" ry="10" fill="#6B2D2D" stroke={OUTLINE} strokeWidth={3} />; // + pink tongue ellipse
    case "X": // idle / closed
    default:
      return <path d="M-12 0 Q0 3 12 0" stroke={OUTLINE} strokeWidth={3} fill="none" />;
  }
};
```

Adapt coordinates/proportions to each character's face; keep the shape semantics.

## Low-poly look (`series.json` `look: "lowpoly"`)

The look of the comedy references: blocky game-style figures without outlines.

- **No strokes on forms.** Every body part is a solid built from flat planes: the front in the base colour, the top and the light side lighter (`shade(c, 0.25)`), the far side and the underside darker (`shade(c, -0.25)`). `Box` draws a block in 3/4 view and `Facets` turns any outline into a faceted solid (both in `backgrounds/layer.tsx`).
- **Blocky proportions.** A square or slightly tapered head (about a quarter of the height), a box torso, cylinder or box limbs, mitten hands, flat shoes. Hair is a few angular chunks. Clothes are saturated (pink hoodie, blue jeans, black shirt with a print).
- **Faces stay simple and big.** Dark oval or square eyes with one white highlight, thick angular brows, a mouth as a dark flat shape; the nine visemes and the mood brows still apply. Exaggeration comes from size: wide eyes, sweat drops, a huge open mouth.
- **No ground outline either:** a soft dark ellipse at 20% opacity is the shadow.
- The shared `Puppet` rig draws cel outlines; a low-poly character is its own component with the same props, breathing, blink and mouth switch as section 2.

## Outfits and conditions

One component per character. Switch only the affected layers from `outfit` (clothes) and `conditions` (for example `acne`, `tired`, `stubble`); face, proportions and hair stay identical. Draw every state listed in the plan.

## Rig looks

Characters built on the shared `Puppet` rig pass one `look` object; later keys win. Spread a condition's or outfit's overrides (`...(fit ? { face, shoulderDx, ... } : {})`) at the end of the object, after every default key, or the defaults silently replace them. When a condition changes the silhouette (a fitter body, a new haircut), check the combination the plan actually uses with `CharacterCheck` (`{"characterId","mood","outfit","conditions"}`): the sheet shows each condition on its own.

A `lying_floor` body lies with the head at the left end of its slot: frame the camera on the head (a smaller x than the character's `x`), not on the slot centre, or the face leaves the picture.

## QA

Use `animation.md` rules only if needed. Render one sheet, with props `{"characterId":"Mara","poses":["standing"],"outfits":[],"conditions":[]}`:

`npx remotion still src/index.ts CharacterSheet out/characters/Mara.png --props=src/data/check.char.json --scale=0.5 --log=error`

Approved files are fingerprinted. Never edit a locked character; extending one requires the user to approve `npm run session -- unlock <id>`.
