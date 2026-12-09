# The character's model file

`build_tapir.py` builds `demos/character/abang-tapi.glb`: Abang Tapi, the made-up café's tapir barista, as one skinned
mesh with a skeleton, four keyframed moves (`idle`, `wave`, `dance`, `bow`) and the parts the outfits switch
(`apron`, `trim`, `songkok`, `orange.L`, `orange.R`).

```bash
nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -t 2 \
  --python scripts/character/build_tapir.py -- demos/character/abang-tapi.glb
npm test   # scripts/lib/character-glb.test.mjs checks the file against demos/character/character.js
```

Blender 4.3, headless; a few seconds and about 400 MB. Nothing is rendered or baked. It is not run in CI: the GLB is
committed, and the tests check what the page needs from it. Change a part's name, a bone or a clip in both the script
and `demos/character/character.js`.

How it is made: a soft body from metaball ellipsoids, turned into one mesh; duplicate points merged (QuadriFlow refuses
a mesh with them), then QuadriFlow to about 2,200 quads; the tapir pattern as vertex colours; small parts built with
bmesh and placed on the body by ray casts; automatic weights for the body, one bone each for the rigid parts; moves
keyed as bone rotations and exported as separate animations. The ear and apron-string bones have no keys: the page
swings them with springs (`demos/character/springs.js`).
