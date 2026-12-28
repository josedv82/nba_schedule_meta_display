/* node --test tests/*.test.mjs      needs the main app beside this repo as .main (see README) */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { createRequire } from "node:module";
import { buildAll, shortFactor, place, glanceCard, plainReason, outFor, TEAMS } from "../tools/shape.mjs";
const M = createRequire(import.meta.url)(path.resolve(process.env.MAIN || ".main/web/app.js"));
const src = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL("answers.json.gz", import.meta.url))));
const NOW = Date.parse("2026-12-24T18:55:00Z"), files = buildAll(M, src, NOW), LAL = files["team/LAL.json"];

test("next game matches the main app on 24 December 2026", () => {
  const n = LAL.next;
  assert.equal(n.title, "Philadelphia at LA Lakers");
  assert.equal(n.when, "FRI 25 DEC, 14:00 IN LOS ANGELES");
  assert.equal(n.win, 70);
  assert.deepEqual(n.lines, ["Philadelphia flies in 3,846 km.", "LA Lakers are already home."]);
  assert.equal(n.x.length, 12);
});
test("the reasons go from the strongest push to the home team down to the strongest against", () => {
  TEAMS.forEach((t) => { const x = (files["team/" + t + ".json"].next || { x: [] }).x.map((r) => r[1]);
    assert.deepEqual(x, x.slice().sort((a, b) => b - a), t); });
});
test("14 days, travel rank and pinch points", () => {
  const s = LAL.spans["14"];
  assert.equal(s.n, 7); assert.equal(s.pins, 4);
  assert.equal(s.line, "5,300 km, 16th of 30. 1 back-to-back.");
  assert.equal(s.days.length, 14);
});
test("map stops: games in one city are one stop, and the kilometres add up", () => {
  const s = LAL.spans["14"].stops;
  assert.deepEqual(s.map((x) => x[0]), ["Los Angeles", "New Orleans", "Chicago", "Toronto", "Washington"]);
  assert.equal(s[0][4], "25, 27, 29 Dec");
  assert.equal(s.reduce((a, x) => a + x[3], 0), 5300);
  TEAMS.forEach((t) => { const f = files["team/" + t + ".json"];
    Object.values(f.spans).forEach((sp) => sp.stops.forEach((x) => {
      assert.ok(x[1] >= 0 && x[1] <= 552 && x[2] >= 0 && x[2] <= 305, t + " " + x[0]);
      assert.ok(f.games[x[5]], t + ": no game behind " + x[0]); })); });
});
test("games in Europe sit on the right edge", () => {
  assert.deepEqual(place(48.84, 2.38), [532, 164]);
  assert.deepEqual(place(34.043, -118.267), [71, 190]);
});
test("players: the biggest jump leads, with an id for his photo", () => {
  const p = LAL.players[LAL.lead];
  assert.deepEqual([p[0], p[1], p[2], p[6]], ["Austin Reaves", 138, 75, "1630559"]);
});
test("short names keep their units and signs", () => {
  assert.equal(shortFactor("Travel previous 14 days, difference (1,000 km)", 2.59, "LAL", "PHI"), "14-day travel, +2,590 km");
  assert.equal(shortFactor("Away rest (days)", 1, "LAL", "PHI"), "PHI rest days, 1");
  assert.equal(shortFactor("Players available, difference (points)", 5.2, "LAL", "PHI"), "Players available, +5.2");
});
test("no win chance yet: everything else still works", () => {
  const f = buildAll(M, Object.assign({}, src, { win: null }), NOW)["team/LAL.json"];
  assert.equal(f.next.win, null); assert.deepEqual(f.next.x, []); assert.equal(f.next.den, LAL.next.den);
});
test("after the last game there is no next game and nothing breaks", () => {
  const done = structuredClone(src), g = done.schedule.games || done.schedule.data.games || done.schedule.data;
  g.forEach((r) => { if (r.score_for == null) { r.score_for = 100; r.score_against = 99; } });
  const all = buildAll(M, done, Date.parse("2027-07-10T12:00:00Z"));
  assert.equal(all["team/LAL.json"].next, null); assert.equal(all["league.json"].next, null);
  assert.match(glanceCard(all["team/LAL.json"]), /No game coming up/);
});
test("a short schedule is refused", () => {
  assert.throws(() => buildAll(M, Object.assign({}, src, { schedule: [] }), NOW), /only 0 rows/);
});
test("who is out: the players who miss the whole season are there, those who played are not", () => {
  const gsw = files["team/GSW.json"].out, us = gsw.teams[1], names = us[1].map((p) => p[0]);
  assert.equal(us[2], "GSW"); assert.equal(us[3], "23 Dec"); // not sent yet for the 25th
  assert.deepEqual(names, ["Jimmy Butler III", "Kristaps Porzingis", "Moses Moody", "De'Anthony Melton"]); // Curry and Green played on the 23rd
  assert.equal(us[1][0][1], "Right ACL repair, all season"); assert.equal(us[1][3][1], "Left knee injury management, since 16 Dec");
  assert.ok(gsw.report.startsWith("2026-12-2"));
});
test("who is out: in doubt, the G League and a season without reports", () => {
  const p = (player, status, type = "injury") => ({ player, player_id: player, status, type, reason: "Left Ankle Sprain", out_since: "2026-12-21", missed_before: 1 });
  const list = [{ date: "2026-12-25", filed: true, report_time: "2026-12-25T20:00:00Z", players: [p("A", "Questionable"), p("B", "Out"), p("C", "Out", "g_league"), p("D", "Available"), p("E", "Probable")] }];
  assert.deepEqual(outFor(M, "DEN", list, "2026-12-25", "2026-10-21").list, ["Denver", [["B", "Left ankle sprain, since 21 Dec", "B"], ["A", "Questionable, left ankle sprain", "A"]], "DEN", null]);
  assert.deepEqual(outFor(M, "DEN", [], "2026-10-21", "2026-10-21"), { at: null, list: ["Denver", [], "DEN", null] });
  assert.equal(plainReason("Right MCL Sprain"), "Right MCL sprain");
});
test("one tired team: the game tab says which one", () => {
  assert.equal(LAL.next.night, null);
  const later = buildAll(M, src, Date.parse("2026-12-26T18:00:00Z")), den = later["team/DEN.json"].next;
  assert.equal(den.title, "Indiana at Denver");
  assert.equal(den.night, "Only Indiana is on a back-to-back.");
  assert.equal(later["team/IND.json"].next.night, null);
});
