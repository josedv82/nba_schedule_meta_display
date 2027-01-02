<p><img src="images/banner.jpg" width="100%" alt="Meta Ray-Ban Display glasses with the app in the lens: Denver at Golden State, Denver 57 percent to win" /></p>

# NBA Schedule Density for Meta Ray-Ban Display

Pick your team and its next game is in your glasses: who is likely to win, who
is out and how far each team flew to get there. Swipe for the next two weeks.

**[Open the app](https://josedv82.github.io/nba_schedule_meta_display/)** on the
glasses. No glasses? A browser window of 600 x 600 works too.

## The next game

Denver are 57% to win. Pinch **Why** to see what pushed the number each way,
**Map** for the flights, **Out** for the injury report.

<p>
<img src="images/why.png" width="32%" alt="Why 57 percent: arrows for what helps Denver and what helps Golden State" />
<img src="images/flights.png" width="32%" alt="Map of both teams' flights into San Francisco, 560 km and 556 km" />
<img src="images/out.png" width="32%" alt="Who is out: three players for Denver, five for Golden State, with the injury and the date" />
</p>

## The next two weeks

A taller bar is a harder night. Orange marks the pinch points, such as a
back-to-back or a third game in four days. The map takes you through the trip
stop by stop.

<p>
<img src="images/next-14-days.png" width="32%" alt="Golden State's next 14 days as bars: 7 games, 2 back-to-backs and 5 pinch points" />
<img src="images/route.png" width="32%" alt="Map of Golden State's route, stop 1 of 3, San Francisco" />
</p>

## Players and the league

Who has played more than usual this week, and the other games that night with
the closest one first.

<p>
<img src="images/player-minutes.png" width="32%" alt="Gui Santos: 101 minutes this week, 60 in a usual week" />
<img src="images/all-games.png" width="32%" alt="All 5 games on 25 December with the win chance of each favourite" />
</p>

## Moving around

| Glasses | Keyboard | What it does |
| --- | --- | --- |
| Swipe | Arrow keys | Move |
| Pinch | Enter | Open |
| Back | Escape | Go back |

This is the small version of
[NBA Schedule Density](https://josedv82.github.io/NBA-Game-Density-App/web/)
([code](https://github.com/josedv82/NBA-Game-Density-App)). The numbers
are the same, but the full app goes into more detail.

## Run it yourself

```sh
git clone https://github.com/josedv82/nba_schedule_meta_display
cd nba_schedule_meta_display
git clone https://github.com/josedv82/NBA-Game-Density-App .main  # the main app has the formulas

node tools/build-data.mjs                                         # today's numbers
npm install --no-save sharp@0.34 playwright-core
node tools/build-images.mjs                                       # logos and photos

python3 -m http.server 8000                                       # open http://localhost:8000
```

Working offline? Use the numbers saved on 24 December 2026:

```sh
node tools/build-data.mjs --from tests/answers.json.gz --now 2026-12-24T18:55:00Z
```

Before you push, run the tests. The second one opens the screens of all 30 teams
and needs Google Chrome.

```sh
node --test tests/*.test.mjs
node tests/screens.mjs
```

## How it works

Six times a day in season, a GitHub job downloads the schedule, the injury
report and the win chances. It runs them through the main app's code and writes
one small file per team. The glasses only have to draw. If the new numbers look
wrong, the job stops and the last good version stays up.

| File | What it is |
| --- | --- |
| `index.html`, `app.css`, `app.js` | The app |
| `voice.js` | Lets Meta AI open the screens |
| `sw.js` | Opens the app without a connection |
| `config.json`, `widgets/` | The team on the glance card, and the card |
| `tools/` | Gets, checks and saves the data and images |

<details>
<summary><b>Changing the code or making your own copy</b></summary>

- After you edit `app.js`, `app.css` or `voice.js`, raise the version number in
  `index.html`, `app.js` and `sw.js`. Forget it and your glasses keep the old one.
- To put another team on the glance card, edit `config.json` and `l2_url` in
  `manifest.webmanifest`.
- In your own copy, go to Settings, Pages and set Source to "GitHub Actions".

</details>

Logos and player photos belong to the NBA and its teams. The glasses in the
banner are from [Meta's launch post](https://about.fb.com/news/2025/09/meta-ray-ban-display-ai-glasses-emg-wristband/),
edited to show this app. Meta, Ray-Ban and the NBA have no part in this project.
