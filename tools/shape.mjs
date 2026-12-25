/* Turns the data API's answers into the small files the glasses read.
   Pure functions only: no network, no disk. All the maths (density, rest,
   pinch points, ranks, load, win chance) comes from the main app's app.js,
   passed in as M, so both apps always show the same numbers. */

export const NAMES = { ATL: "Atlanta", BOS: "Boston", BKN: "Brooklyn", CHA: "Charlotte",
  CHI: "Chicago", CLE: "Cleveland", DAL: "Dallas", DEN: "Denver", DET: "Detroit",
  GSW: "Golden State", HOU: "Houston", IND: "Indiana", LAC: "LA Clippers",
  LAL: "LA Lakers", MEM: "Memphis", MIA: "Miami", MIL: "Milwaukee", MIN: "Minnesota",
  NOP: "New Orleans", NYK: "New York", OKC: "Oklahoma City", ORL: "Orlando",
  PHI: "Philadelphia", PHX: "Phoenix", POR: "Portland", SAC: "Sacramento",
  SAS: "San Antonio", TOR: "Toronto", UTA: "Utah", WAS: "Washington" };
export const TEAMS = Object.keys(NAMES);

const DAY = 86400000;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ms = (iso) => Date.parse(iso + "T00:00:00Z");
export const day = (iso) => { const d = new Date(ms(iso)); return d.getUTCDate() + " " + MON[d.getUTCMonth()]; };
const dow = (iso) => DOW[new Date(ms(iso)).getUTCDay()] + " " + day(iso);
const km = (v) => Math.round(+v || 0).toLocaleString("en-GB") + " km";
const count = (n, one) => n + " " + one + (n === 1 ? "" : "s");
const plural = (tri) => NAMES[tri].startsWith("LA "); // "LA Lakers fly", "Denver flies"

/* ---- three small readers copied from the main app, which keeps them in
        its browser-only part. Keep them in step with web/app.js. ---- */
export function unwrap(p, key) {
  if (Array.isArray(p)) return p;
  if (p && Array.isArray(p[key])) return p[key];
  if (p && p.data) return Array.isArray(p.data) ? p.data : p.data[key] || null;
  return null;
}
export function injuryEvents(p) {
  const d = (p && p.data) || p || {};
  if (d.injuries && Array.isArray(d.injuries.events) && d.injuries.events.length) return d.injuries.events;
  const out = [];
  (d.players || []).forEach((pl) => (pl.injuries || []).forEach((e) => {
    const text = String(e.description || "");
    const seen = text.match(/last seen (\d{4}-\d{2}-\d{2})/);
    const clean = text.replace(/\s*\(official NBA injury report;.*\)\s*$/, "");
    const parts = clean.split(" \u2014 ");
    out.push({ player: pl.player, first_seen: e.date, last_seen: seen ? seen[1] : e.date,
      status: e.status || (parts.length > 1 ? parts[0] : "Listed"),
      reason: parts.length > 1 ? parts.slice(1).join(" ") : clean });
  }));
  return out;
}
export function groupInjuries(events) {
  const by = {};
  events.forEach((e) => (by[e.player] = by[e.player] || []).push({ status: e.status,
    reason: String(e.reason || "").replace(/^\s*Injury\/Illness\s*[-:]?\s*/i, "").trim(),
    first: e.first_seen, last: e.last_seen }));
  return Object.keys(by).map((player) => {
    const h = by[player].sort((a, b) => String(b.last).localeCompare(String(a.last)));
    return { player, latest: h[0], history: h };
  });
}

/* ---- map: 552 x 305 px, the same flat projection as the main app's map.
        Games in Europe go to a spot on the right edge, Mexico City to the bottom. ---- */
export const place = (lat, lon) => lat == null || lon == null ? null
  : +lon > -60 ? [532, Math.round(Math.min(280, Math.max(60, 150 - (lat - 50) * 12)))]
  : [Math.round((+lon + 126) * 9.2), Math.min(290, Math.round((50.5 - +lat) * 11.52))];
const cityOf = (M, r) => M.venueLabel(r) || NAMES[r.is_home ? r.team : r.opponent];

/* ---- words ---- */
function tripLine(tri, r) {
  const far = +r.travel_distance_km >= 50, many = plural(tri), n = NAMES[tri];
  if (far) return n + (many ? " fly " : " flies ") + (r.is_home ? "home " : "in ") + km(r.travel_distance_km) + ".";
  return n + (many ? " are already " : " is already ") + (r.is_home ? "home." : "in town.");
}
/* Only when one of the two teams played the day before, the case that costs points. */
function nightLine(M, tri, r) {
  const kind = M.nightOf && M.nightOf(r);
  if (!kind) return null;
  const who = kind === "tired" ? tri : r.opponent;
  return "Only " + NAMES[who] + (plural(who) ? " are" : " is") + " on a back-to-back.";
}
function restWords(r) {
  return r.restDays == null ? "season opener" : count(r.restDays, "rest day");
}
const SHORT = [ // one reason per list row, the first that applies
  ["b2b", () => "back-to-back"], ["three_in_four", () => "3rd game in 4 days"],
  ["less_rest", (v) => v + " fewer rest days"], ["altitude", (v) => "at " + v.toLocaleString("en-GB") + " m"],
  ["long_trip", (v) => km(v) + " in"], ["east", (v) => v + " time zones east"],
  ["four_in_six", () => "4th game in 6 days"], ["late_sleep", () => "late night after"]];
const LONG = {
  less_rest: (v, o) => v + " fewer rest days than " + o, b2b: () => "Back-to-back",
  three_in_four: () => "Third game in four days", four_in_six: () => "Fourth game in six days",
  altitude: (v) => "Played at " + v.toLocaleString("en-GB") + " m", east: (v) => v + " time zones east",
  long_trip: (v) => km(v) + " trip in", late_sleep: (v) => "Earliest sleep about " + v };
function subLine(r, why) {
  const where = r.is_home ? "Home, " : "Away, ";
  const hit = SHORT.find(([type]) => why.some((w) => w.type === type));
  if (hit) return where + hit[1](why.find((w) => w.type === hit[0]).value);
  return where + (+r.travel_distance_km >= 50 ? km(r.travel_distance_km) + " in" : restWords(r));
}
function titleOf(r) {
  return r.is_home ? NAMES[r.opponent] + " at " + NAMES[r.team] : NAMES[r.team] + " at " + NAMES[r.opponent];
}
function tipLabel(r) {
  if (!r.tipoff_utc || !r.venue_tz) return dow(r.game_date_local).toUpperCase() + ", TIME NOT SET";
  const t = new Intl.DateTimeFormat("en-GB", { timeZone: r.venue_tz, hour: "2-digit", minute: "2-digit",
    hourCycle: "h23" }).format(new Date(r.tipoff_utc));
  return (dow(r.game_date_local) + ", " + t + (r.venue_city ? " in " + r.venue_city : "")).toUpperCase();
}

/* ---- arrows: short names that fit 290 px at 24 px text ---- */
const F = {
  "Scoring margin difference": "Scoring margin", "Elo difference (incl. home advantage)": "Elo gap",
  "Elo difference": "Elo gap", "Win % difference": "Win rate gap", "Last-10 win % difference": "Last 10 gap",
  "Streak difference": "Streak gap", "Availability advantage (minutes)": "Missing minutes",
  "Players out, difference": "Players out gap", "Rest advantage (days)": "Rest gap",
  "Travel advantage (1,000 km)": "Travel gap", "Neutral site": "Neutral site",
  "Venue elevation (1,000 m)": "Arena altitude", "Rest advantage x travel advantage": "Rest x travel",
  "Elo difference x rest advantage": "Elo x rest", "Elo difference x availability advantage": "Elo x missing",
  "Win % difference x rest advantage": "Win rate x rest", "Win % difference x streak difference": "Win rate x streak",
  "Games previous 7 days, difference": "Games in 7 days gap", "Games previous 14 days, difference": "Games in 14 days gap",
  "Back-to-backs previous 14 days, difference": "Back-to-backs gap",
  "Travel previous 7 days, difference (1,000 km)": "7-day travel",
  "Travel previous 14 days, difference (1,000 km)": "14-day travel" };
const SIDE = { "Elo": "Elo (model)", "Elo (model)": "Elo (model)", "win % before": "win rate", "streak": "streak",
  "rest (days)": "rest days", "minutes unavailable": "minutes out", "travel into game (1,000 km)": "trip in",
  "time-zone change (hrs)": "time zones", "elevation change (1,000 m)": "climb", "4-in-6": "4 in 6 days" };
export function shortFactor(name, value, home, away) {
  const side = name.match(/^(Home|Away) (.+)$/);
  let label = F[name], sfx = "";
  if (!label && side) label = (side[1] === "Home" ? home : away) + " " + (SIDE[side[2]] || side[2]);
  if (!label) label = name.replace(/\s*\(.*\)/, "");
  let v = value;
  if (/1,000 k?m/.test(name) && isFinite(v)) { v = Math.round(v * 1000).toLocaleString("en-GB"); sfx = / km/.test(name) ? " km" : " m"; }
  if (/difference|advantage/i.test(name) && parseFloat(v) > 0) v = "+" + v;
  return label + ", " + v + sfx;
}

/* ---- one team ---- */
const LENGTHS = [7, 14, 21, 31];
function span(M, byTeam, tri, from, days, label) {
  const rows = byTeam[tri], s = M.stretchSummary(rows, from, days);
  const L = M.stretchLeague(byTeam, tri, from, days), pins = M.pinchPoints(rows, from, days);
  const isPin = new Set(pins.map((p) => p.row.game_date_local));
  const inDay = {}; M.stretchRows(rows, from, days).forEach((r) => { inDay[r.game_date_local] = r; });
  const days_ = [];
  for (let i = 0; i < days; i++) {
    const iso = M.addDays(from, i), r = inDay[iso];
    days_.push(r ? [new Date(ms(iso)).getUTCDate(), r.index, isPin.has(iso) ? 1 : 0] : 0);
  }
  /* stops: [city, x, y, km in, dates, index of the first game there] */
  const stops = [];
  const trail = M.stretchRows(rows, from, days);
  trail.forEach((r) => {
    const last = stops[stops.length - 1], at = place(r.venue_lat, r.venue_lon) || [0, 0], n = rows.filter((x) => !x.outcome && x._ms < r._ms).length;
    if (last && +r.travel_distance_km < 50) last[4].push(r.game_date_local);
    else stops.push([cityOf(M, r), at[0], at[1], Math.round(+r.travel_distance_km || 0), [r.game_date_local], n]);
  });
  stops.forEach((s) => { // "25, 27, 29 Dec"
    s[4] = s[4].map((d, i) => i < s[4].length - 1 && d.slice(0, 7) === s[4][i + 1].slice(0, 7) ? String(+d.slice(8)) : day(d)).join(", ");
  });
  const first = trail[0], start = first && +first.travel_distance_km >= 50 ? place(first.prevLat, first.prevLon) : null;
  const a = from.slice(0, 7) === s.to.slice(0, 7) ? String(+from.slice(8)) : day(from);
  return { label, range: (a + " to " + day(s.to)).toUpperCase(), n: s.games, of: days,
    line: (s.travelKm >= 50 ? km(s.travelKm) + ", " + M.ordinal(L.travelKm.rank) + " of 30. " : "No travel. ") +
      (s.b2b ? count(s.b2b, "back-to-back") + "." : "No back-to-backs."),
    pins: pins.length, days: days_, start, stops };
}
function gamesIn7(rows, r) {
  return rows.filter((x) => x._ms <= r._ms && x._ms > r._ms - 7 * DAY).length;
}
function compare(byTeam, g, o) {
  const row = (label, a, b, show, harder) => {
    const h = harder && a !== b ? (harder(a, b) ? 1 : 2) : 0;
    return [show ? show(a) : String(a), label, show ? show(b) : String(b), h];
  };
  const more = (a, b) => a > b, less = (a, b) => a < b;
  const trip = (v) => v >= 50 ? km(v) : "No travel", rest = (v) => v == null ? "Opener" : String(v);
  return [
    row("Density", g.index, o.index, null, more),
    row("Travel in", Math.round(+g.travel_distance_km || 0), Math.round(+o.travel_distance_km || 0), trip, more),
    row("Time zones", Math.abs(+g.tz_offset_change_hours || 0), Math.abs(+o.tz_offset_change_hours || 0), null, more),
    row("Rest days", g.restDays, o.restDays, rest, g.restDays == null || o.restDays == null ? null : less),
    row("Games, 7 days", gamesIn7(byTeam[g.team], g), gamesIn7(byTeam[o.team], o), null, more),
    row("Elo", g.eloBefore, o.eloBefore, null, null)];
}
function gameMap(M, g, o) {
  const one = (r) => {
    const zones = Math.abs(+r.tz_offset_change_hours || 0), far = +r.travel_distance_km >= 50;
    return [r.team, NAMES[r.team] + ": " + (far ? km(r.travel_distance_km) + (zones ? ", " + count(zones, "time zone") : "")
      : r.is_home ? "already home" : "already in town"), far ? place(r.prevLat, r.prevLon) : null];
  };
  return { at: place(g.venue_lat, g.venue_lon), city: cityOf(M, g), us: one(g), them: one(o) };
}
export function outFor(M, tri, payload, anchorIso, idOf) {
  const groups = groupInjuries(injuryEvents(payload)), at = ms(anchorIso);
  const now = M.splitAvailability(groups, at).current;
  const newest = groups.map((g) => g.latest.last).filter((d) => d && ms(d) <= at + DAY).sort().pop() || null;
  const people = now.map((g) => {
    const st = M.statusLabel(g.latest.status), why = g.latest.reason.split("/")[0].trim() || "Not given";
    const text = why.charAt(0).toUpperCase() + why.slice(1).toLowerCase();
    return [g.player, (st === "Out" ? "" : st + ", ") + (st === "Out" ? text : text.toLowerCase()) +
      ", since " + day(g.latest.first), (idOf && idOf[tri + g.player]) || null];
  });
  return { newest, list: [NAMES[tri], people, tri] };
}
export function playersFor(M, tri, logs, rows) {
  const mine = M.filterLogsToSchedule(logs.filter((l) => l.team === tri), rows), by = {};
  const lastGame = Math.max(...rows.filter((r) => r.outcome).map((r) => r._ms), 0);
  mine.forEach((l) => { if (+l.minutes > 0) (by[l.player_id || l.player] = by[l.player_id || l.player] || []).push(l); });
  return Object.values(by).map((list) => {
    list.sort((a, b) => a._ms - b._ms);
    const m = M.loadMetrics(list, rows), last = list.slice(-10), end = list[list.length - 1]._ms;
    return { id: list[0].player_id, name: list[0].player, games: list.length, week: m.acute7, usual: m.chronicWeekly, ratio: m.acuteChronic,
      end, loads: last.map((l) => Math.round(l.load || 0)), recent: last.filter((l) => l._ms > end - 7 * DAY).length };
  }).filter((p) => p.games >= 10 && p.usual > 0 && p.end > lastGame - 7 * DAY);
}
/* Most minutes above his usual week first. */
export function orderPlayers(list) {
  const jump = (p) => p.week - p.usual;
  return list.slice().sort((a, b) => jump(b) - jump(a) || a.name.localeCompare(b.name));
}
/* The player on the Players tab, by the main app's rule: at least 100 minutes
   in the last week, then the highest ratio to his usual week. */
export function leadPlayer(list) {
  return list.filter((p) => p.week >= 100).sort((a, b) => b.ratio - a.ratio)[0] || null;
}

export function buildAll(M, src, nowMs) {
  const games = M.regularSeasonOnly(unwrap(src.schedule, "games") || []);
  if (games.length < 2000) throw new Error("The schedule has only " + games.length + " rows.");
  const { byTeam } = M.computeSeason(games, M.DEFAULT_WEIGHTS, 7);
  const logs = M.annotatePlayerLoads((unwrap(src.logs, "logs") || []).map((l) => ({
    player_id: String(l.player_id), player: l.player_name || l.player, team: l.team,
    game_date: String(l.date || l.game_date).slice(0, 10), opponent: l.opponent, minutes: l.minutes,
    player_rest_days: l.rest_days != null ? l.rest_days : null })));
  const feed = src.win ? M.indexPredictions(src.win) : null;
  const made = new Date(nowMs).toISOString().slice(0, 19) + "Z";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(nowMs));
  const idOf = {}; logs.forEach((l) => { idOf[l.team + l.player] = l.player_id; });
  const out = {}; TEAMS.forEach((t) => { out[t] = outFor(M, t, src.injuries[t], today, idOf); });
  const files = {}, year = +String(games[0].season || M.seasonForDate(today));
  const oppRow = (r) => byTeam[r.opponent].find((x) => x.game_date_local === r.game_date_local && x.opponent === r.team);

  TEAMS.forEach((tri) => {
    const rows = byTeam[tri], n = M.nextGame(rows, nowMs), sum = M.seasonSummary(rows);
    const upcoming = rows.filter((r) => !r.outcome && n && r._ms >= n._ms).slice(0, 18); // covers the longest stretch, 31 days
    const why = {}; M.pinchPoints(rows, today, 60).forEach((p) => { why[p.row.game_date_local] = p.why; });
    const f = { v: 1, made, tri, name: NAMES[tri], season: year + "-" + String((year + 1) % 100).padStart(2, "0"),
      avg: Math.round(sum.avgIndex), next: null, out: null, games: [], spans: {}, players: [], lead: null };
    if (n) {
      const night = nightLine(M, tri, n);
      const o = oppRow(n), p = feed && M.predictionFor(feed, n);
      const home = n.is_home ? tri : n.opponent, away = n.is_home ? n.opponent : tri;
      f.next = { date: n.game_date_local, tip: n.tipoff_utc, when: tipLabel(n), title: titleOf(n), home: n.is_home ? 1 : 0,
        opp: NAMES[n.opponent], oppTri: n.opponent, den: n.index, map: gameMap(M, n, o),
        lines: [[+n.travel_distance_km || 0, tripLine(tri, n)], [+o.travel_distance_km || 0, tripLine(n.opponent, o)]]
          .sort((a, b) => b[0] - a[0]).map((x) => x[1]),
        night,
        win: p ? M.winPct(p, n.is_home) : null, inj: p ? p.r : 0, winMade: feed ? feed.made : null,
        x: p ? M.forceRows(feed.factors, p).map((r) => [shortFactor(r.name, r.value, home, away), +r.shap.toFixed(3)]) : [],
        cmp: compare(byTeam, n, o) };
      f.out = { date: [out[tri].newest, out[n.opponent].newest].filter(Boolean).sort().pop() || null,
        teams: [out[n.opponent].list, out[tri].list] };
    } else f.out = { date: out[tri].newest, teams: [out[tri].list] };
    f.games = upcoming.map((r) => {
      const w = why[r.game_date_local] || [], o = oppRow(r);
      return { d: day(r.game_date_local), when: (dow(r.game_date_local) + (r.is_home ? ", home" : ", away")).toUpperCase(),
        opp: NAMES[r.opponent], t: r.opponent, title: titleOf(r), sub: subLine(r, w), den: r.index, pin: w.length ? 1 : 0,
        why: w.length ? w.slice(0, 3).map((x) => LONG[x.type](x.value, NAMES[r.opponent])) : [],
        rest: NAMES[tri] + ": " + restWords(r) + ". " + NAMES[r.opponent] + ": " + restWords(o) + "." };
    });
    LENGTHS.forEach((d) => { f.spans[d] = span(M, byTeam, tri, today, d, d + " days"); });
    const trip = M.nextRoadTrip(rows, ms(today));
    if (trip) f.spans.trip = span(M, byTeam, tri, trip.from, trip.days, "Next trip");
    const list = playersFor(M, tri, logs, rows), lead = leadPlayer(list);
    f.players = orderPlayers(list).map((p) => [p.name, p.week, p.usual, p.loads, p.recent, p.ratio, p.id]);
    f.lead = lead ? f.players.findIndex((p) => p[0] === lead.name) : null;
    files["team/" + tri + ".json"] = f;
  });

  /* league: the next game day, the last one, and the season ranking */
  const homes = TEAMS.flatMap((t) => byTeam[t].filter((r) => r.is_home));
  const dayFile = (iso) => {
    const list = homes.filter((r) => r.game_date_local === iso).map((r) => {
      const p = feed && M.predictionFor(feed, r);
      if (!p || !M.winAllowed(r, M.nextGame(byTeam[r.team], nowMs))) return [titleOf(r), "", 100, null];
      const h = M.winPct(p, true);
      return [titleOf(r), h === 50 ? "Even" : Math.max(h, 100 - h) + "%", Math.abs(p.p - 0.5), h === 50 ? null : h > 50 ? r.team : r.opponent];
    }).sort((a, b) => a[2] - b[2]);
    return { d: day(iso), when: dow(iso).toUpperCase(), n: list.length, games: list.slice(0, 5).map((x) => [x[0], x[1], x[3]]) };
  };
  const dates = [...new Set(homes.map((r) => r.game_date_local))].sort();
  const open = dates.filter((d) => homes.some((r) => r.game_date_local === d && !r.outcome) && ms(d) >= ms(today) - DAY)[0];
  const done = dates.filter((d) => homes.filter((r) => r.game_date_local === d).every((r) => r.outcome)).pop();
  files["league.json"] = { v: 1, made, next: open ? dayFile(open) : null, last: done ? dayFile(done) : null,
    rank: TEAMS.map((t) => [t, M.CONFERENCE[t], M.seasonSummary(byTeam[t]).avgIndex])
      .sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0])).map((x) => [x[0], x[1], x[2].toFixed(1)]) };
  return files;
}

/* ---- the optional glance card: plain HTML with final values, no script ---- */
export function glanceCard(f) {
  const ball = '<svg class="icon" data-icon="basketball_outline_24" width="24" height="24" viewBox="0 0 24 24">' +
    '<circle cx="12" cy="12" r="9" fill="none" stroke="#FFFFFF" stroke-width="2" />' +
    '<line x1="3" y1="12" x2="21" y2="12" stroke="#FFFFFF" stroke-width="2" />' +
    '<line x1="12" y1="3" x2="12" y2="21" stroke="#FFFFFF" stroke-width="2" /></svg>';
  const head = '<div class="row" style="margin-bottom:8px"><div>' + ball + '</div><span class="tp">Next game</span></div>\n';
  const n = f.next;
  if (!n) return head + '<div class="col">\n  <span class="tl">No game coming up</span>\n  <span class="ts" style="font-size:22px">' + f.name + "</span>\n</div>\n";
  const when = n.when.split(" IN ")[0].toLowerCase().replace(/(^|\s)[a-z]/g, (c) => c.toUpperCase());
  const bar = n.win == null ? "" : '  <div style="height:8px;background:rgba(255,255,255,0.25);border-radius:4px"><div style="width:' +
    n.win + '%;background:#78BEFF;border-radius:4px"></div></div>\n';
  return head + '<div class="col">\n  <span class="tl">' + (n.win == null ? n.opp : f.name + " " + n.win + "%") + "</span>\n" + bar +
    '  <span style="font-size:22px">' + (n.home ? "Home to " : "Away to ") + n.opp + "</span>\n" +
    '  <span class="ts" style="font-size:22px">' + when + "</span>\n</div>\n";
}
