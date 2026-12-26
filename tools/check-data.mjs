/* Stops a bad build from being published. The site then keeps its last good files.
   node tools/check-data.mjs */
import fs from "node:fs";
import { TEAMS } from "./shape.mjs";
const bad = [], must = (ok, text) => { if (!ok) bad.push(text); };
const read = (f) => JSON.parse(fs.readFileSync("data/" + f + ".json", "utf8"));
const onMap = (p) => Array.isArray(p) && p[0] >= 0 && p[0] <= 552 && p[1] >= 0 && p[1] <= 305;
const league = read("league");
must(league.rank.length === 30, "ranking has " + league.rank.length + " teams");
TEAMS.forEach((t) => {
  const f = read("team/" + t), n = f.next;
  must(f.v === 1 && f.tri === t && f.made === league.made, t + ": wrong header");
  must(fs.statSync("data/team/" + t + ".json").size < 20000, t + ": file over 20 KB");
  [7, 14, 21, 31].forEach((d) => must(f.spans[d] && f.spans[d].days.length === d, t + ": bad " + d + " day stretch"));
  Object.values(f.spans).forEach((s) => s.stops.forEach((x) => must(onMap([x[1], x[2]]), t + ": " + x[0] + " is off the map")));
  must(f.out.teams.length === (n ? 2 : 1) && f.out.teams.every((x) => x[1].every((p) => p[0] && p[1])), t + ": bad injury lists");
  if (!n) return;
  must(n.oppTri !== t && TEAMS.includes(n.oppTri), t + ": bad opponent");
  must(n.win === null || (n.win >= 0 && n.win <= 100 && n.x.length > 0), t + ": bad win chance");
  must(f.games.length > 0 && f.games[0].t === n.oppTri, t + ": next game is not first in the list");
  if (n.win !== null) { // both files must tell the same story
    const o = read("team/" + n.oppTri);
    must(o.next && (o.next.date !== n.date || o.next.win === null || o.next.win + n.win === 100), t + ": the two teams' chances do not add up to 100");
  }
});
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
console.log("Data is fine: 30 teams, made " + league.made);
