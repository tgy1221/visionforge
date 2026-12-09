# Districts demo: adding a place

The demo at `demos/districts/` draws real places from OpenStreetMap data built in advance. The site never asks the map
servers anything; these two scripts do, by hand.

1. Fetch (one Nominatim and one Overpass request, cached in the git-ignored `.cache/districts/`):
   `nice -n 15 node scripts/districts/fetch.mjs "<place to search>" <radius m> <slug>`
   Wait 20–30 s between places: Overpass refuses requests sent close together.
2. Add one line to `demos/districts/places.json`: `slug`, `title`, `name` (switcher), `landmarkLabel`, `radius`
   (the same as in step 1) and `lmRadius` (how far from the searched point to look for the tallest mapped building
   when the search did not land on a building; 120 is usual).
   Labels name a place or a building, never a company or brand. The page shows only these labels.
3. Build: `nice -n 15 node scripts/districts/build-data.mjs <slug>` (fails if the file is over 300 KB).
4. Open `demos/districts/?place=<slug>&debug` in the preview and check it in the browser pane: the landmark is in
   frame and not blocked, and the place looks good at night. Only keep places that do.
5. `npm test` (the data test checks every listed place has its file and every file is listed), then commit on a
   small branch. It goes live on Yuan's yes.

Map data © OpenStreetMap contributors (ODbL); see `demos/districts/data/LICENSE-data.txt`.
