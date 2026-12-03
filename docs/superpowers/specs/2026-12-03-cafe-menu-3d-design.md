# Kopi Contoh menu in 3D — design

Date: 2026-12-03 · Status: builder's calls (Yuan: "the menu can be a video or a 3d object or the three.js") · Branch `cafe-menu-3d`, cut from `3d-cafe`

## Intent

The café demo's "Menu highlights" is text only. Each of its six items gets a small 3D model, built in code
in the same handmade style as the 3D café, shown in one shared viewer next to the list. Code-built 3D costs
nothing per item, where video would cost generation credits for every clip.

## What the visitor sees and does

- The menu section gets a viewer card: a round marble tabletop on a warm cream card, with one dish on it,
  turning slowly. Under the card: the dish's name and price, and "Drag sideways to turn".
- The list stays exactly as it is: names, notes and prices are real text. With the 3D running, each name
  becomes a button. Tapping or clicking it shows that dish in the viewer, and the selected row is highlighted.
- Dragging sideways on the viewer turns the dish, which eases to a stop and turns on its own again after a
  pause. Vertical swipes still scroll the page (`touch-action: pan-y`), so the viewer never traps the scroll.
- A link under the viewer, "Step inside the café in 3D →", goes to `../cafe-3d/`.
- Layout: on phones the viewer sits above the list and sticks under the banner while the list scrolls past
  (within the section only). From 760 px up, the viewer sits in a sticky left column and the list in one
  column on the right.

### The six models (my calls)

| Item | Model |
|---|---|
| Kopi O | Thick white kopitiam cup with a green band, on a saucer with a spoon; glossy black coffee |
| Kaya butter toast | Green-rimmed enamel plate; two triangles of charcoal-toasted bread with a kaya layer and a slab of cold butter |
| Flat white | Wider glazed cup on a saucer; microfoam with a heart of latte art |
| Half-boiled eggs | Small white dish; two soft eggs (loose whites, round yolks) with soy sauce and white pepper |
| Pandan chiffon | A tall wedge of green chiffon from a tube pan, with a golden crust, on a small plate with a fork |
| Iced teh tarik | A glass mug of milky tea with a foam head, ice cubes and a straw |

## Rules it keeps

- **Works without the 3D.** The list is the accessible version. Without JavaScript, a `<noscript>` style
  hides the viewer from the start, so nothing is left empty. Without WebGL, the viewer shows a still
  message and the list still works.
- **Loads late.** The section loads one small module that never imports three.js. It waits for the section
  to come within about one screen of view, probes for WebGL, and only then imports the viewer (three.js
  pinned on jsDelivr through an import map with SRI, the same release as the 3D café).
- **No layout jump.** The viewer's box has a fixed aspect ratio from the first paint. The name buttons
  replace the names with identically styled text, and the selected row's highlight changes colour, not size.
  Nothing scrolls sideways at 320 px.
- **Reduced motion.** Nothing turns on its own, and switching dishes doesn't animate. Dragging still turns the
  dish, and the frame is drawn only when something changes.
- **Phone budget.** Reuses the 3D café's quality tiers (`perf.js`): the pixel ratio is capped per tier and lowered
  by the governor if frames run slow, and antialiasing follows the same rule. There are no shadow maps; a soft
  contact shadow is drawn as a texture instead. Rendering stops when the viewer is off screen or the tab is hidden.
  Each model is built the first time it's shown, then kept.
- **Scope.** Only `section#menu` changes in the café page, plus new files and the new section's own
  styles. The header, the nav and the café's ≤520 px nav rule stay untouched (another branch edits them).

## Files

- `demos/cafe/menu3d/items.js` — the six items: id, name, how to frame them (pure, tested)
- `demos/cafe/menu3d/spin.js` — turntable, drag, ease-out and resume, reduced motion (pure, tested)
- `demos/cafe/menu3d/entry.js` — buttons, lazy loading, WebGL probe (no three.js import)
- `demos/cafe/menu3d/viewer.js` — renderer, stage, light, loop, switching dishes (three.js)
- `demos/cafe/menu3d/models.js`, `textures.js` — the six models and their code-drawn textures (three.js)

## Testing

- Unit tests: every `.menu .item` on the café page has a model, in the same order; the turntable maths;
  the page guards (import map with SRI, the entry never imports three.js statically, the viewer box has a
  fixed ratio, the noscript rule, the link to the 3D café, the header and nav unchanged).
- In the browser pane: phone (375 and 320 px) and desktop, every dish, reduced motion, no console errors.
- On a real phone, with the café 3D test.
