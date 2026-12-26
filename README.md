# NBA Schedule Density for Meta Ray-Ban Display

Your team's next game, in your glasses: who is likely to win, who is out, how
far they flew and what the next two weeks look like.

<p><img src="images/screens.png" width="880" alt="Eight screens: next game, why 65 percent, who flew where, who is out, the next 14 days, the route, player minutes and all games tonight" /></p>

**[Open it](https://josedv82.github.io/nba_schedule_meta_display/)** on the
glasses, or in a browser window of 600 x 600.

| Glasses | Keyboard | What it does |
| --- | --- | --- |
| Swipe | Arrow keys | Move |
| Pinch | Enter | Open |
| Back | Escape | Go back |

It is a small version of
[NBA Schedule Density](https://josedv82.github.io/NBA-Game-Density-App/web/)
([code](https://github.com/josedv82/NBA-Game-Density-App)). The numbers are the
same.

## Run it

```sh
git clone https://github.com/josedv82/nba_schedule_meta_display
cd nba_schedule_meta_display
git clone https://github.com/josedv82/NBA-Game-Density-App .main  # the main app has the formulas

node tools/build-data.mjs                                         # today's numbers
npm install --no-save sharp@0.34 playwright-core
node tools/build-images.mjs                                       # logos and photos

python3 -m http.server 8000                                       # open http://localhost:8000
```

No connection? Use the saved numbers of 24 December 2026:

```sh
node tools/build-data.mjs --from tests/answers.json.gz --now 2026-12-24T18:55:00Z
```

Tests:

```sh
node --test tests/*.test.mjs
node tests/screens.mjs    # all 30 teams, every screen, needs Google Chrome
```

## How it works

Six times a day in season, a job on GitHub asks for the schedule, the injury
report and the win chance, works everything out with the main app's code, and
writes one small file per team. The app on the glasses only draws. If something
looks wrong in the new numbers, the last good version stays up.

| File | What it is |
| --- | --- |
| `index.html`, `app.css`, `app.js` | The app |
| `voice.js` | Lets Meta AI open the screens |
| `sw.js` | Opens without a connection |
| `config.json`, `widgets/` | The team on the glance card, and the card |
| `tools/` | Gets, checks and saves the data and images |

Changing something? When you edit `app.js`, `app.css` or `voice.js`, raise the
version number in `index.html`, `app.js` and `sw.js`, or the glasses keep the
old one. To change the team on the glance card, edit `config.json` and `l2_url`
in `manifest.webmanifest`. In your own copy, set Settings, Pages, Source to
"GitHub Actions".

Logos and photos belong to the NBA and its teams.
