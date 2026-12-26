/* Writes data/ from the data API, the model's file and the main app's maths.
   node tools/build-data.mjs --main .main/web/app.js            live data
   node tools/build-data.mjs --main ... --from tests/answers.json.gz --now 2026-12-24T18:55:00Z
                                                            saved answers, no network */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";
import { buildAll, glanceCard, unwrap } from "./shape.mjs";

const arg = (name, or) => { const i = process.argv.indexOf("--" + name); return i < 0 ? or : process.argv[i + 1]; };
const API = "https://airball-api.onrender.com";
const WIN = "https://josedv82.github.io/NBA_Schedule_XGBoost_Classifier/app/";
const M = createRequire(import.meta.url)(path.resolve(arg("main", ".main/web/app.js")));
const from = arg("from"), out = arg("out", "."), now = arg("now") ? Date.parse(arg("now")) : Date.now();

/* The API sleeps on its free plan: the first answer can take a minute. */
async function get(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(180000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) {
      if (i === tries) throw new Error(url + ": " + e.message);
      console.log("Retry " + i + " for " + url + " (" + e.message + ")");
      await new Promise((ok) => setTimeout(ok, i * 15000));
    }
  }
}
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const season = M.seasonForDate(iso(now));
let src = {};
if (from) {
  src = JSON.parse(zlib.gunzipSync(fs.readFileSync(from)));
} else {
  src.schedule = await get(API + "/v1/schedule?season=" + season);
  /* Before opening night there are no player games and no injury reports. */
  const begun = (unwrap(src.schedule, "games") || []).some((g) => g.score_for != null);
  src.logs = begun ? await get(API + "/v1/players/game-logs?season=" + season) : [];
  src.injuries = begun ? await get(API + "/v1/injuries?season=" + season) : [];
  /* Win chance is optional: without it the Game tab shows density instead. */
  src.win = await get(WIN + "win-chance-" + season + ".json").catch((e) => { console.log("No win chance: " + e.message); return null; });
}
const files = buildAll(M, src, now);
for (const name of Object.keys(files)) {
  const to = path.join(out, "data", name);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, JSON.stringify(files[name]));
}
const card = JSON.parse(fs.readFileSync(new URL("../config.json", import.meta.url))).glanceTeam;
fs.mkdirSync(path.join(out, "widgets"), { recursive: true });
fs.writeFileSync(path.join(out, "widgets", "next-game.html"), glanceCard(files["team/" + card + ".json"]));
console.log("Wrote " + Object.keys(files).length + " files, made " + files["league.json"].made);
