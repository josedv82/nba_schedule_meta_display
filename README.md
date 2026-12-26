# NBA Schedule Density for Meta Ray-Ban Display

One team at a time, at a glance: the next game and its win chance, the
coming days, the travel map, player minutes and the league. When only
one team in the next game played the day before, the Game screen says
so first: "Only Denver is on a back-to-back." Made for the
600 x 600 screen of the glasses, moved with swipes and pinches.

Live: https://josedv82.github.io/nba_schedule_meta_display/
Main app: https://josedv82.github.io/NBA-Game-Density-App/web/

Plain HTML, CSS and JavaScript. No framework, no build step for the app.

## How it works

1. `.github/workflows/publish.yml` runs six times a day in season.
2. `tools/build-data.mjs` asks the data API, the win chance model and the
   main app's own `web/app.js` for everything, and writes one small file
   per team in `data/`. The formulas live in the main app only, and so do
   the rules for the injury report: who is out comes from `/v1/injuries`,
   the last version of the official report for each game. When a team has
   not sent it yet, the Out screen shows the list of its last game and
   says so.
3. `tools/check-data.mjs` stops a bad build. The last good site stays up.
4. `tools/build-images.mjs` makes small copies of logos and photos in
   `img/` (not stored in the repo).
5. GitHub Pages serves the result. The app only draws.

Settings, Pages, Source must be "GitHub Actions".

## Files

| File | What it does |
| --- | --- |
| `index.html`, `app.css`, `app.js` | The app |
| `voice.js` | Optional: Meta AI can open the screens |
| `sw.js` | Opens without a connection, with the saved numbers |
| `config.json` | The team on the glance card (change `l2_url` in the manifest too) |
| `widgets/next-game.html` | The glance card, made by the builder |
| `tools/shape.mjs` | Turns API answers into the small files |
| `tests/` | Tests, with real saved answers from 24 December 2026 |

## On your computer

```sh
git clone https://github.com/josedv82/NBA-Game-Density-App .main
node --test tests/*.test.mjs
node tools/build-data.mjs --from tests/answers.json.gz --now 2026-12-24T18:55:00Z   # sample numbers
node tools/build-data.mjs                                                           # or today's numbers
npm install --no-save sharp@0.34 playwright-core && node tools/build-images.mjs                     # logos and photos
python3 -m http.server 8000                                                         # open http://localhost:8000
```

Arrow keys are swipes, Enter is a pinch, Escape is the Back gesture.
Set the browser window to 600 x 600.

All 30 teams, every screen (needs Google Chrome and playwright-core from the step above):

```sh
node tests/screens.mjs
```

When `app.js`, `app.css` or `voice.js` changes, raise the number in three
places: the `?v=` links in `index.html`, `?v=` in `app.js` (voice.js), and
`V` plus the list in `sw.js`.

Logos and photos belong to the NBA and its teams.
