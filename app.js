/* Schedule Density for Meta Ray-Ban Display.
   Plain JavaScript, no build step and no libraries. It reads small files in
   data/ that tools/build-data.mjs makes with the main app's own formulas, so
   nothing here works out a number: it only draws and moves the highlight. */
"use strict";
(function () {
const NAMES = { ATL: "Atlanta", BOS: "Boston", BKN: "Brooklyn", CHA: "Charlotte", CHI: "Chicago", CLE: "Cleveland",
  DAL: "Dallas", DEN: "Denver", DET: "Detroit", GSW: "Golden State", HOU: "Houston", IND: "Indiana", LAC: "LA Clippers",
  LAL: "LA Lakers", MEM: "Memphis", MIA: "Miami", MIL: "Milwaukee", MIN: "Minnesota", NOP: "New Orleans", NYK: "New York",
  OKC: "Oklahoma City", ORL: "Orlando", PHI: "Philadelphia", PHX: "Phoenix", POR: "Portland", SAC: "Sacramento",
  SAS: "San Antonio", TOR: "Toronto", UTA: "Utah", WAS: "Washington" };
const NICK = { ATL: "Hawks", BOS: "Celtics", BKN: "Nets", CHA: "Hornets", CHI: "Bulls", CLE: "Cavaliers Cavs", DAL: "Mavericks Mavs",
  DEN: "Nuggets", DET: "Pistons", GSW: "Warriors", HOU: "Rockets", IND: "Pacers", LAC: "Clippers Los Angeles", LAL: "Lakers Los Angeles", MEM: "Grizzlies",
  MIA: "Heat", MIL: "Bucks", MIN: "Timberwolves Wolves", NOP: "Pelicans", NYK: "Knicks", OKC: "Thunder", ORL: "Magic", PHI: "76ers Sixers",
  PHX: "Suns", POR: "Trail Blazers", SAC: "Kings", SAS: "Spurs", TOR: "Raptors", UTA: "Jazz", WAS: "Wizards" };
const DIVISIONS = { Atlantic: ["BOS", "BKN", "NYK", "PHI", "TOR"], Central: ["CHI", "CLE", "DET", "IND", "MIL"],
  Southeast: ["ATL", "CHA", "MIA", "ORL", "WAS"], Northwest: ["DEN", "MIN", "OKC", "POR", "UTA"],
  Pacific: ["GSW", "LAC", "LAL", "PHX", "SAC"], Southwest: ["DAL", "HOU", "MEM", "NOP", "SAS"] };
const TABS = ["game", "team", "players", "league"];
const root = document.getElementById("root");

/* ---------- what is remembered on the glasses ---------- */
const store = {
  get(k) { try { return localStorage.getItem("density-" + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem("density-" + k, v); } catch (e) { /* private mode */ } }
};
const fromLink = (new URLSearchParams(location.search).get("team") || "").toUpperCase();
const app = {
  team: NAMES[fromLink] ? fromLink : NAMES[store.get("team")] ? store.get("team") : null,
  span: store.get("span") || "14", day: "next", found: [],
  files: {}, saved: {}, failed: {}, asked: {}
};

/* ---------- data ---------- */
function load(name, fresh) {
  if (app.files[name] && !fresh) return Promise.resolve(app.files[name]);
  if (app.asked[name]) return app.asked[name];
  app.failed[name] = false;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
  app.asked[name] = fetch("data/" + name + ".json", { signal: stop.signal, cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error("HTTP " + r.status);
    app.saved[name] = r.headers.get("x-saved") === "1";
    return r.json();
  }).then((f) => { app.files[name] = f; app.files[name].at = Date.now(); return f; })
    .catch((e) => { app.failed[name] = true; if (!app.files[name]) throw e; app.saved[name] = true; return app.files[name]; })
    .finally(() => { clearTimeout(timer); delete app.asked[name]; });
  return app.asked[name];
}
const teamFile = (tri) => "team/" + (tri || app.team);

/* ---------- small drawing helpers ---------- */
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ICON = {
  game: '<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M2 12h20M12 2v20M5 5c4 4 4 10 0 14M19 5c-4 4-4 10 0 14" fill="none" stroke="#27282d" stroke-width="1.6"/>',
  team: '<path fill="currentColor" d="M5 5h14a2 2 0 0 1 2 2v2.500H3V7a2 2 0 0 1 2-2zM3 11.500h18V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M8 2.500v4M16 2.500v4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  players: '<circle cx="12" cy="7.500" r="4.500" fill="currentColor"/><path fill="currentColor" d="M3.500 21c0-4.700 3.800-7.500 8.500-7.500s8.500 2.800 8.500 7.500z"/>',
  league: '<path fill="currentColor" d="M3 13h5v8H3zM9.500 4h5v17h-5zM16 9h5v12h-5z"/>',
  mic: '<rect x="8.500" y="2.500" width="7" height="12" rx="3.500" fill="currentColor"/><path d="M5 11.500a7 7 0 0 0 14 0M12 18.500V22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' };
/* Logos and photos sit on top of letters, so a missing picture still says who it is. */
const pic = (cls, src, letters, s) => '<span class="' + cls + '" style="width:' + s + "px;height:" + s + "px;font-size:" + Math.round(s * 0.34) + 'px" aria-hidden="true">' +
  esc(letters) + '<img src="img/' + src + '.webp" alt="" loading="lazy" decoding="async" onload="this.parentNode.classList.add(\'in\')" onerror="this.remove()"></span>';
const logo = (t, s) => t ? pic("logo", "t/" + t, t, s) : "";
const initials = (name) => name.split(" ").map((w) => w[0]).filter((c, i, a) => i === 0 || i === a.length - 1).join("");
const face = (id, name, s) => pic("face", "p/" + (id || "none"), initials(name), s);
const icon = (n, s) => '<svg width="' + (s || 26) + '" height="' + (s || 26) + '" viewBox="0 0 24 24" aria-hidden="true">' + ICON[n] + "</svg>";
const tri = (s) => '<svg width="' + s + '" height="' + s + '" viewBox="0 0 20 20" role="img" aria-label="Pinch point"><path d="M10 1.500 19.500 18.500H.5z" fill="#ff8a2b"/></svg>';
const count = (n, one) => n + " " + one + (n === 1 ? "" : "s");
/* Every control is a real button. data-f is its name: the highlight comes back to it after Back. */
const btn = (f, inner, cls) => '<button type="button" class="f ' + (cls || "") + '" data-f="' + esc(f) + '">' + inner + "</button>";
const tabs = (on) => '<div class="tabs" role="tablist" data-g>' + TABS.map((t) => '<button type="button" role="tab" data-f="tabs" data-tab="' + t +
  '" aria-selected="' + (t === on) + '" tabindex="' + (t === on ? 0 : -1) + '" aria-label="' + cap(t) + '">' + icon(t) + "<span>" + cap(t) + "</span></button>").join("") + "</div>";
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const head = (t) => '<div class="head"><h1>' + esc(t) + "</h1></div>";
const dock = (list) => '<div class="dock" data-g>' + list.map((b) => btn(b[0], esc(b[1]))).join("") + "</div>";
const num = (n, a, b) => '<div class="num"><b>' + esc(n) + "</b><span>" + esc(a) + "<br>" + esc(b) + "</span></div>";
const list = (rows) => '<div class="scroll" data-scroll="list"><div class="list">' + rows.join("") + '</div></div><div class="track"><i></i></div>';
const page = (title, inner) => head(title) + '<div class="scroll" data-scroll="page" tabindex="0" role="region" aria-label="' + esc(title) +
  '"><div class="page">' + inner + '</div></div><div class="track"><i></i></div>';
function row(f, title, sub, right, o) {
  o = o || {};
  return '<div data-g>' + btn(f, (o.pic || "") + '<span class="t">' + esc(title) + (sub ? "<small>" + (o.pin ? tri(18) : "") + esc(sub) + "</small>" : "") + "</span>" +
    (o.radio == null ? (right ? "<em>" + esc(right) + "</em>" : "")
      : '<span class="dot">' + (o.radio ? "<i></i>" : "") + "</span>"), "row" + (sub ? "" : " low")) + "</div>";
}
function arrows(x, all) {
  /* One scale for both sides, and the middle line moves so that the longest
     arrow on each side fits between the labels (312 px) and the edge (548 px). */
  const most = (sign) => Math.max(0, ...all.map((a) => a[1] * sign)), L = most(-1), R = most(1), k = 196 / Math.max(L + R, 0.0001);
  const zero = Math.round(332 + L * k), home = app.files[teamFile()].next.home;
  return '<ol class="arrows"><li class="zero" style="left:' + zero + 'px" aria-hidden="true"></li>' + x.map(([label, v]) => {
    const w = Math.max(18, Math.round(Math.abs(v) * k)), h = Math.min(16, w), up = v >= 0;
    const blue = up === !!home; // pointing right is a push to a home win; blue is always the chosen team
    const pts = up ? "0,3 " + (w - h) + ",3 " + (w - h) + ",-3 " + w + ",14 " + (w - h) + ",31 " + (w - h) + ",25 0,25"
      : w + ",3 " + h + ",3 " + h + ",-3 0,14 " + h + ",31 " + h + ",25 " + w + ",25";
    return "<li>" + esc(label) + '<svg width="' + w + '" height="28" style="overflow:visible;left:' + (up ? zero + 3 : zero - 2 - w) + 'px" viewBox="0 0 ' + w +
      ' 28" role="img" aria-label="towards ' + (up ? "the home team" : "the away team") + '"><polygon fill="' + (blue ? "#2694fe" : "#ff5668") + '" points="' + pts + '"/></svg></li>';
  }).join("") + "</ol>";
}

/* ---------- maps: positions arrive in map pixels, so there is no projection here ---------- */
const LAND = "M29 17L3 1L-8 -2L-8 -8L560 -8L560 3L548 3L541 11L529 16L505 42L513 40L528 25L547 16L560 15L560 78L558 80L551 79L551 69L560 64L560 60L542 62L536 55L536 40L531 36L525 38L522 35L515 44L509 58L502 60L501 63L470 63L452 79L435 79L431 81L433 88L398 102L394 97L404 80L400 59L390 54L391 52L387 50L385 46L381 47L378 41L346 25L338 29L324 26L316 27L291 21L287 13L284 13L284 17L55 17ZM23 23L18 25L3 19L0 15L-8 11L-8 0L2 2L10 12L19 17ZM29 17L284 17L284 13L287 13L291 21L316 27L324 26L338 29L346 25L378 41L381 47L385 46L387 50L391 52L390 54L400 59L404 80L394 97L398 102L433 88L431 81L435 79L452 79L470 63L501 63L502 60L509 58L515 44L522 35L525 38L531 36L536 40L536 55L543 66L514 79L508 88L508 94L511 100L514 100L513 96L516 99L515 102L481 110L495 108L497 110L484 114L479 112L476 116L479 116L477 124L470 133L464 127L469 139L461 153L463 145L458 140L457 131L455 136L457 143L451 141L457 145L458 156L460 157L462 172L457 181L437 192L431 200L420 207L411 220L409 228L423 272L422 284L420 291L417 293L412 291L398 265L399 253L396 247L385 235L376 240L364 232L339 232L335 234L338 244L337 246L333 244L323 246L316 240L308 241L301 239L288 242L266 261L263 274L266 284L262 284L248 278L244 264L230 243L224 239L216 239L211 248L203 245L198 241L193 229L179 216L163 216L163 221L138 221L103 207L104 205L82 207L80 201L70 193L69 190L49 183L48 177L39 165L32 147L21 133L20 124L15 117L16 98L14 89L19 57L18 42L12 27L13 24L26 28L31 39L34 36L32 27ZM82 207L104 205L103 207L138 221L163 221L163 216L179 216L193 229L198 241L203 245L211 248L216 239L224 239L230 243L244 264L248 278L266 284L260 313L179 313L162 292L154 287L154 277L144 269L141 261L136 260L127 248L118 227L118 223L103 215L102 220L104 234L132 275L141 302L146 302L153 313L145 313L127 297L126 282L106 269L101 262L105 262L109 253L96 241L85 217Z";
const leg = (a, b, cls) => {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.12;
  return '<path class="' + cls + '" d="M' + a[0] + " " + a[1] + " Q" + mx.toFixed(0) + " " + my.toFixed(0) + " " + b[0] + " " + b[1] + '"/>';
};
const chart = (label, inner) => '<svg class="map" viewBox="0 0 552 305" width="552" height="305" role="img" aria-label="' + esc(label) + '"><path class="land" d="' + LAND + '"/>' +
  (/c?x="532"/.test(inner) ? '<text class="over" x="548" y="44">Overseas</text>' : "") + inner + "</svg>"; // 532 is the edge spot for games in Europe
function tripMap(sp, i) {
  const at = (x) => [x[1], x[2]], now = sp.stops[i];
  let g = sp.start ? leg(sp.start, at(sp.stops[0]), "way") + '<circle class="from" r="5" cx="' + sp.start[0] + '" cy="' + sp.start[1] + '"/>' : "";
  sp.stops.forEach((x, j) => { if (j) g += leg(at(sp.stops[j - 1]), at(x), j <= i ? "way" : "way later"); });
  sp.stops.forEach((x) => { g += '<circle class="stop" r="7" cx="' + x[1] + '" cy="' + x[2] + '"/>'; });
  return chart("Route: " + sp.stops.map((x) => x[0]).join(", "), g + '<circle class="now" r="18" cx="' + now[1] + '" cy="' + now[2] + '"/><text x="' + now[1] + '" y="' + (now[2] + 8) + '">' + (i + 1) + "</text>");
}

/* ---------- the screens: each returns HTML ---------- */
function gameTab(f, inside) { // inside: opened from Next games, so no tabs and Back returns to the list
  const n = f.next, top = inside ? head(f.games[0].d) : tabs("game");
  if (!n) return tabs("game") + '<div class="body"><p class="eye">' + esc(f.name.toUpperCase()) + '</p><p class="ttl">No game coming up</p>' +
    '<p class="txt">Next season\u2019s schedule is not out yet. This season stays in Team and League.</p></div>' + dock([["hardest", "See hardest"]]);
  const now = Date.now(), tip = n.tip ? Date.parse(n.tip) : null, name = teamFile();
  const old = now - Date.parse(f.made) > 30 * 3600000;
  const when = tip && now > tip + 3 * 3600000 ? "PLAYED, NEW NUMBERS SOON" : tip && now > tip ? "PLAYING NOW" : n.when;
  const note = app.saved[name] ? "No connection. Saved numbers from " + stamp(f.made) + "."
    : old ? "Not updated since " + stamp(f.made) + "." : null;
  return top + '<div class="body"><p class="eye">' + esc(when) + '</p><p class="ttl">' + esc(n.title) + "</p>" +
    (n.win == null ? num(n.den, "density for " + f.name + ",", "season average " + f.avg)
      : num((n.win >= 50 ? n.win : 100 - n.win) + "%", n.win === 50 ? "each," : n.win > 50 ? f.name : n.opp, n.win === 50 ? "an even game" : "to win") +
        '<div class="split" role="img" aria-label="' + esc(f.name) + " " + n.win + '%">' + logo(f.tri, 56) + '<i style="width:' + Math.round(n.win * 4.1) +
        'px"></i><i></i>' + logo(n.oppTri, 56) + "</div>") +
    (note ? '<p class="txt pin">' + tri(24) + "<span>" + esc(note) + "</span></p>"
      : '<p class="txt">' + (n.night ? [n.night, n.lines[0]] : n.lines).map(esc).join("<br>") + (n.win == null ? '<br><span class="soft">Win chance comes within a few hours.</span>' : "") + "</p>") +
    "</div>" + dock((n.win == null ? [] : [["why", "Why"]]).concat([["cmp", "Compare"], ["gmap", "Map"], ["out", "Out"]]));
}
function stamp(iso) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
function spanBody(f, key) {
  const s = f.spans[key] || f.spans["14"];
  return '<div class="body"><p class="eye">' + esc((f.name + ", " + s.range).toUpperCase()) + "</p>" +
    '<span class="corner">' + logo(f.tri, 72) + "</span>" + num(s.n, s.n === 1 ? "game in" : "games in", key === "trip" ? "a " + s.of + " day trip" : s.of + " days") +
    '<ol class="strip' + (s.of > 14 ? " long" : "") + '" aria-label="Density, day by day">' + s.days.map((d) => !d ? '<li class="off"><i></i><span></span></li>'
      : '<li class="' + (d[2] ? "p" : "") + '">' + (d[2] ? tri(16) : "") + '<i style="height:' + Math.round(16 + d[1] * 0.84) + 'px"></i><span>' + d[0] + "</span></li>").join("") +
    '</ol><p style="margin-top:10px">' + esc(s.line) + '</p><p class="pin">' + (s.pins ? tri(22) + count(s.pins, "pinch point") : "No pinch points") + "</p></div>";
}
function teamTab(f) {
  const key = f.spans[app.span] ? app.span : "14";
  return tabs("team") + spanBody(f, key) + dock([["games", "Games"], ["map", "Map"], ["span", f.spans[key].label], ["switch", "Switch"]]);
}
function playersTab(f) {
  const p = f.lead == null ? null : f.players[f.lead], d = [["plist", "Players"], ["out", "Out"], ["switch", "Switch team"]];
  if (!f.players.length) d.shift();
  if (!p) return tabs("players") + '<div class="body"><p class="eye">' + esc(f.name.toUpperCase()) + ', LAST 7 DAYS</p><p class="ttl">' +
    (f.players.length ? "No big jumps" : "No player minutes yet") + '</p><p class="txt">' +
    (f.players.length ? "No regular has played enough in the last week to stand out." : "Weekly minutes start once players have ten games.") + "</p></div>" + dock(d);
  const max = Math.max(p[1], p[2], 1), bar = (label, v) => "<li><span>" + label + '</span><i style="width:' + Math.round(v / max * 318) + 'px"></i><b>' + v + "</b></li>";
  const up = p[5] >= 1.3;
  return tabs("players") + '<div class="body"><p class="eye">' + esc(f.name.toUpperCase()) + ', LAST 7 DAYS</p><p class="ttl">' + esc(p[0]) + '</p><span class="corner">' + face(p[6], p[0], 104) + "</span>" +
    num(p[1], up ? "minutes, the" : "minutes, near", up ? "biggest jump" : "his usual week") +
    '<ol class="meter">' + bar("This week", p[1]) + bar("Usual week", p[2]) + '</ol><p class="txt">' + Math.abs(p[1] - p[2]) +
    " minutes " + (p[1] < p[2] ? "less" : "more") + " than usual.<br>Exposure, not risk.</p></div>" + dock(d);
}
function leagueTab(f) {
  const d = (app.day === "last" ? f.last : f.next) || f.last || f.next;
  if (!d) return tabs("league") + '<div class="body"><p class="ttl">No games yet</p></div>' + dock([["hardest", "Hardest"]]);
  return tabs("league") + '<div class="body"><p class="eye">' + d.when + ", " + (d.n > d.games.length ? d.games.length + " OF " + d.n + " GAMES" : d.n === 1 ? "1 GAME" : "ALL " + d.n + " GAMES") +
    '</p><p class="soft">Closest first</p><ol class="day">' + d.games.map((g) => "<li><span>" + esc(g[0]) + '</span><b class="pin">' + logo(g[2], 40) + esc(g[1]) + "</b></li>").join("") +
    "</ol></div>" + dock([["day", d.d], ["hardest", "Hardest"]]);
}
const SCREENS = {
  game: () => gameTab(app.files[teamFile()]), team: () => teamTab(app.files[teamFile()]),
  players: () => playersTab(app.files[teamFile()]), league: () => leagueTab(app.files.league),
  onegame: () => gameTab(app.files[teamFile()], true),
  why() {
    const f = app.files[teamFile()], n = f.next, x = n.x, us = f.name, home = n.home ? n.win : 100 - n.win;
    const short = x.length > 6 ? x.slice(0, 3).concat(x.slice(-3)) : x;
    return head("Win chance") + '<div class="body"><p class="small" style="display:flex;justify-content:space-between"><span><b>' + (100 - home) + "%</b> " +
      esc(n.home ? n.opp : us) + "</span><span>" + esc(n.home ? us : n.opp) + " <b>" + home + "%</b></span></p>" +
      '<div class="split' + (n.home ? " flip" : "") + '" style="margin-top:6px"><i style="width:' + (100 - home) + '%"></i><i></i></div>' + arrows(short, x) + "</div>" +
      dock([["all", "All " + x.length]]);
  },
  all() { const x = app.files[teamFile()].next.x; return page("All " + x.length, arrows(x, x)); },
  cmp() {
    const f = app.files[teamFile()];
    return page("Compare", '<div class="vs">' + logo(f.tri, 48) + "<b>" + esc(f.name) + "</b><b>" + esc(f.next.opp) + "</b>" + logo(f.next.oppTri, 48) + '</div><table class="cmp">' +
      f.next.cmp.map((r) => '<tr><td class="' + (r[3] === 1 ? "hard" : "") + '">' + esc(r[0]) + "</td><td>" + esc(r[1]) + '</td><td class="' + (r[3] === 2 ? "hard" : "") + '">' + esc(r[2]) + "</td></tr>").join("") +
      '</table><p class="small soft" style="margin-top:12px">Bold is the harder side.</p>');
  },
  out() {
    const f = app.files[teamFile()], o = f.out;
    return page("Out", o.teams.map((t) => '<p class="side' + (t[2] === f.tri ? "" : " them") + '">' + logo(t[2], 40) + esc(t[0].toUpperCase()) + ", " + t[1].length + "</p>" +
      (t[3] ? '<p class="who soft">No report for this game yet. This is the list of ' + esc(t[3]) + ".</p>" : "") +
      (t[1].length ? t[1].map((p) => '<div class="who">' + face(p[2], p[0], 64) + "<p><b>" + esc(p[0]) + "</b><small>" + esc(p[1]) + "</small></p></div>").join("") : '<p class="who soft">Nobody listed</p>')).join("") +
      '<p class="small soft" style="margin-top:24px">' + (o.report ? "Official report of " + stamp(o.report) : "No report yet") + "</p>");
  },
  gmap() {
    const n = app.files[teamFile()].next, m = n.map, us = m.us, them = m.them;
    const line = (t, cls) => t[2] && m.at ? leg(t[2], m.at, "way " + cls) : "", pin = (t) => t[2] ? '<circle class="stop" r="8" cx="' + t[2][0] + '" cy="' + t[2][1] + '"/>' : "";
    return head("Map") + '<div class="body mapped">' + chart("How both teams reach " + m.city, line(them, "red") + line(us, "") + pin(them) + pin(us) +
      (m.at ? '<circle class="now" r="13" cx="' + m.at[0] + '" cy="' + m.at[1] + '"/>' : "")) +
      '<p class="eye">INTO ' + esc(m.city.toUpperCase()) + '</p><p class="legend">' + logo(us[0], 48) + '<i></i>' + esc(us[1]) + '</p><p class="legend them">' + logo(them[0], 48) + "<i></i>" + esc(them[1]) +
      '</p></div><div data-scroll="page" tabindex="0" class="quiet" aria-label="Map"></div>';
  },
  map(s) {
    const f = app.files[teamFile()], sp = f.spans[app.span] || f.spans["14"], n = sp.stops.length;
    if (!n) return head(sp.label) + '<div class="body"><p class="ttl">No games in these days</p></div>';
    const i = Math.min(s.i || 0, n - 1), x = sp.stops[i];
    return head(sp.label) + '<div class="body mapped">' + tripMap(sp, i) + '<div data-g class="stopcard">' +
      btn("stop", '<span class="t">' + esc(x[0]) + "<small>" + (x[3] >= 50 ? x[3].toLocaleString("en-GB") + " km in" : i ? "Short trip" : "No travel") + "</small></span><em>" + esc(x[4]) + "</em>", "row") +
      '</div><p class="steps"><span>' + (i ? "\u2039" : "") + "</span>Stop " + (i + 1) + " of " + n + "<span>" + (i < n - 1 ? "\u203a" : "") + "</span></p></div>";
  },
  games() {
    const g = app.files[teamFile()].games;
    return head("Next games") + (g.length ? list(g.map((x, i) => row("g" + i, x.opp, x.sub, x.d, { pin: x.pin, pic: logo(x.t, 56) }))) : '<div class="body"><p class="ttl">No games coming up</p></div>');
  },
  later(s) {
    const f = app.files[teamFile()], g = f.games[s.i];
    return page(g.d, '<p class="eye">' + esc(g.when) + '</p><p class="ttl">' + esc(g.title) + "</p>" + num(g.den, "density for " + f.name + ",", "season average " + f.avg) +
      (g.pin ? '<div class="txt">' + g.why.map((w) => '<p class="pin">' + tri(22) + esc(w) + "</p>").join("") + "</div>" : "") +
      '<p class="txt">' + esc(g.rest) + '</p><p class="txt soft" style="border-top:2px solid var(--line);padding-top:18px">Win chance comes when this is the next game.</p>');
  },
  switch() {
    const mine = Object.keys(DIVISIONS).find((d) => DIVISIONS[d].includes(app.team));
    const order = Object.keys(DIVISIONS).sort((a, b) => (b === mine) - (a === mine));
    return head(app.team ? "Switch team" : "Pick a team") + list(['<div data-g><label class="f row low">' + icon("mic", 30) +
      '<span class="t"><input type="text" data-f="say" placeholder="Say or write a team" aria-label="Team name" autocomplete="off" enterkeyhint="search"></span></label></div>']
      .concat(order.map((d) => row("d" + d, d, d === mine ? NAMES[app.team] + " now" : NAMES[DIVISIONS[d][0]] + ", " + NAMES[DIVISIONS[d][1]] + " and 3 more"))));
  },
  division: (s) => head(s.d) + list(DIVISIONS[s.d].map((t) => row("t" + t, NAMES[t], "", "", { radio: t === app.team, pic: logo(t, 48) }))),
  found: () => head("Which team?") + list(app.found.map((t) => row("t" + t, NAMES[t], "", "", { radio: t === app.team, pic: logo(t, 48) }))),
  plist() { return head("Players") + list(app.files[teamFile()].players.map((p, i) => row("p" + i, p[0], p[1] + " min, usual " + p[2], signed(p[1] - p[2]) + " min", { pic: face(p[6], p[0], 64) }))); },
  player(s) {
    const p = app.files[teamFile()].players[s.i];
    return page(p[0], '<span class="corner">' + face(p[6], p[0], 104) + "</span>" + num(p[1], "minutes in 7 days,", "usual week " + p[2]) + '<p class="eye" style="margin-top:18px">LOAD, LAST ' + p[3].length + ' GAMES</p><ol class="loads">' +
      p[3].map((v, i) => '<li class="' + (i >= p[3].length - p[4] ? "new" : "") + '">' + v + '<i style="height:' + Math.max(4, Math.round(v * 2)) + 'px"></i></li>').join("") +
      '</ol><p class="key"><i></i>Last 7 days</p>');
  },
  rank(s) {
    const r = app.files.league.rank.filter((x) => s.c === "All" || x[1] === s.c);
    return head(s.c === "All" ? "Hardest" : "Hardest, " + s.c) + list(r.map((x, i) => row("r" + x[0], (i + 1) + "\u2002" + NAMES[x[0]], "", "Density " + x[2], { pic: logo(x[0], 48) })));
  },
  peek: (s) => head(NAMES[s.t]) + spanBody(app.files[teamFile(s.t)], "14") + dock([["t" + s.t, "Make it my team"]]),
  "m-span": () => under("team") + menu(Object.keys(app.files[teamFile()].spans).map((k) => ["k" + k, app.files[teamFile()].spans[k].label, k === app.span]), 175, 250),
  "m-day": () => under("league") + menu([["next", "next"], ["last", "played"]].filter((k) => app.files.league[k[0]])
    .map((k) => ["y" + k[0], app.files.league[k[0]].d + ", " + k[1], k[0] === app.day]), 120, 290),
  "m-conf": () => under("league") + menu(["All", "West", "East"].map((c) => ["c" + c, c === "All" ? "All 30" : c, c === "All"]), 290, 200)
};
const under = (t) => '<div class="under" inert>' + SCREENS[t]() + "</div>";
const menu = (items, left, w) => '<div class="menu" style="left:' + left + "px;width:" + w + 'px">' +
  items.map((m) => "<div data-g>" + btn(m[0], esc(m[1]) + (m[2] ? "<i></i>" : ""), "wide") + "</div>").join("") + "</div>";
const signed = (v) => (v > 0 ? "+" : "") + v;
/* The file each screen needs before it can be drawn. */
const needs = (s) => s.s === "league" || s.s === "rank" || s.s === "m-day" || s.s === "m-conf" ? "league"
  : s.s === "switch" || s.s === "division" || s.s === "found" ? null : teamFile(s.s === "peek" ? s.t : null);

/* ---------- steps: every screen is one entry in the browser's history ---------- */
let here = { s: "game", n: 1 }, reset = null;
function draw(focus) {
  const need = needs(here), s = here;
  if (need && !app.files[need]) {
    const failed = app.failed[need];
    root.innerHTML = (TABS.includes(s.s) ? tabs(s.s) : head("Schedule Density")) + (failed
      ? '<div class="body"><p class="ttl">Could not load</p><p class="txt">Check the phone\u2019s connection, then try again.</p></div>' + dock([["again", "Try again"]])
      : '<div class="boot" role="status" aria-label="Loading"><i style="width:420px;height:34px"></i><i style="width:300px;height:78px"></i><i style="width:552px;height:14px"></i><i style="width:500px;height:28px"></i></div>');
    if (!failed) load(need).then(() => { if (here === s) draw(); }, () => { if (here === s) draw(); });
    return light(focus);
  }
  root.innerHTML = SCREENS[s.s](s);
  light(focus);
}
/* Put the highlight on the remembered control, else the chosen option, else the first one. */
function light(focus) {
  const want = focus || here.f;
  const all = [...root.querySelectorAll("[data-f]")].filter((e) => !e.closest("[inert]") && e.tabIndex >= 0);
  const el = all.find((e) => e.dataset.f === want) || (root.querySelector(".menu .f:has(i), .row:has(.dot i)")) ||
    all.find((e) => e.dataset.f !== "tabs" && e.dataset.f !== "say") || root.querySelector("[data-scroll=page]") || all[0];
  if (el) el.focus({ preventScroll: true });
  if (el && el.closest(".list") && el.classList.contains("row")) el.scrollIntoView({ block: "nearest" });
  const page = root.querySelector("[data-scroll=page]");
  if (page && here.y) page.scrollTop = here.y;
  track();
}
const current = () => { const a = document.activeElement; return a && a.dataset ? a.dataset.f : null; };
function keep() { // remember the highlight and scroll position in this step before leaving it
  const p = root.querySelector("[data-scroll=page]");
  here = Object.assign({}, here, { f: current() || here.f, y: p ? p.scrollTop : 0 });
  history.replaceState(here, "");
}
function open(next) { keep(); here = Object.assign({ n: here.n + 1 }, next); history.pushState(here, ""); draw(); }
function swap(next) { here = Object.assign({ n: here.n }, next); history.replaceState(here, ""); draw(); }
function goHome(next) { // back to the first step, then show `next` there
  if (here.n === 1) return swap(next);
  reset = next; history.go(1 - here.n);
}
addEventListener("popstate", (e) => {
  here = e.state || { s: "game", n: 1 };
  if (reset) { const next = reset; reset = null; return swap(next); }
  draw();
});
function choose(tri) { app.team = tri; store.set("team", tri); goHome({ s: "game" }); }

/* ---------- pinch: one handler for every button ---------- */
root.addEventListener("click", (e) => {
  const b = e.target.closest("[data-f]");
  if (!b || b.tagName === "INPUT") return;
  const f = b.dataset.f, k = f.slice(1);
  if (f === "tabs") { if (b.dataset.tab === here.s) return down(); return swap({ s: b.dataset.tab, f: "tabs" }); }
  if (f === "again") { app.failed[needs(here)] = false; return draw(); }
  if (f === "games" && here.s === "team") return open({ s: "games" });
  const plain = { why: "why", all: "all", cmp: "cmp", out: "out", map: "map", gmap: "gmap", plist: "plist", switch: "switch", span: "m-span", day: "m-day", hardest: "m-conf" }[f];
  if (plain === "m-conf" && here.s !== "league") return open({ s: "rank", c: "All" });
  if (plain) return open({ s: plain });
  if (f === "stop") {
    const f = app.files[teamFile()], sp = f.spans[app.span] || f.spans["14"], i = sp.stops[Math.min(here.i || 0, sp.stops.length - 1)][5];
    return i === 0 ? open({ s: "onegame" }) : f.games[i] ? open({ s: "later", i }) : undefined;
  }
  if (here.s === "games") return +k === 0 && app.files[teamFile()].next ? open({ s: "onegame" }) : open({ s: "later", i: +k });
  if (here.s === "plist") return open({ s: "player", i: +k });
  if (here.s === "switch") return open({ s: "division", d: k });
  if (here.s === "m-span") { app.span = k; store.set("span", k); return history.back(); }
  if (here.s === "m-day") { app.day = k; return history.back(); }
  if (here.s === "m-conf") return swap({ s: "rank", c: k });
  if (here.s === "rank") return open({ s: "peek", t: k });
  if (f[0] === "t") return choose(k);
});

/* ---------- team by voice or handwriting: the glasses open their own writer ---------- */
const plainText = (s) => String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "").replace(/^the /, "").trim();
function findTeams(text) {
  const q = plainText(text);
  if (!q) return [];
  const words = (t) => plainText(NAMES[t] + " " + NICK[t] + " " + t);
  const exact = Object.keys(NAMES).filter((t) => t.toLowerCase() === q || plainText(NAMES[t]) === q || plainText(NICK[t]).split(" ").includes(q));
  return exact.length ? exact : Object.keys(NAMES).filter((t) => q.split(" ").every((w) => (" " + words(t)).includes(" " + w)));
}
root.addEventListener("change", (e) => {
  if (e.target.dataset.f !== "say") return;
  const hit = findTeams(e.target.value);
  if (hit.length === 1) return choose(hit[0]);
  if (hit.length) { app.found = hit.slice(0, 8); return open({ s: "found" }); }
  e.target.value = ""; e.target.placeholder = "No team found, try again";
});

/* ---------- swipes arrive as arrow keys ---------- */
const groups = () => [...root.querySelectorAll("[data-g]")].filter((g) => !g.closest("[inert]"))
  .map((g) => [...g.querySelectorAll("[data-f]")]).filter((g) => g.length);
function to(el) {
  el.focus({ preventScroll: true });
  const r = el.closest(".row");
  if (r && r.closest(".list")) {
    const rows = [...root.querySelectorAll(".row")], box = r.closest(".scroll");
    if (r === rows[0]) box.scrollTop = 0; else if (r === rows[rows.length - 1]) box.scrollTop = box.scrollHeight;
    else r.scrollIntoView({ block: "nearest" });
  }
  track();
}
function down() { const g = groups()[1]; if (g) to(g[0]); }
function track() { // the small scroll bar, and the fade that says there is more
  const box = root.querySelector(".scroll"), bar = root.querySelector(".track");
  if (!box || !bar) return;
  const more = box.scrollHeight - box.clientHeight;
  bar.hidden = more < 4;
  box.classList.toggle("end", box.scrollTop >= more - 4);
  const h = Math.max(24, 112 * box.clientHeight / box.scrollHeight);
  bar.firstChild.style.cssText = "height:" + h + "px;top:" + (more > 0 ? (112 - h) * box.scrollTop / more : 0) + "px";
}
addEventListener("keydown", (e) => {
  const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], at = document.activeElement;
  /* Escape stands in for the Back gesture on a computer. The glasses never send it. */
  if (e.key === "Escape") { if (here.n > 1) history.back(); return; }
  if (!d) return;
  if (at && at.tagName === "INPUT" && at.value && d[0]) return; // moving inside typed text
  e.preventDefault();
  if (at && at.dataset && at.dataset.f === "tabs" && d[0]) {
    const t = TABS[TABS.indexOf(here.s) + d[0]];
    return t ? swap({ s: t, f: "tabs" }) : undefined;
  }
  if (here.s === "map" && d[0]) { // left and right walk along the trip
    const f = app.files[teamFile()], sp = f.spans[app.span] || f.spans["14"], i = (here.i || 0) + d[0];
    return sp.stops[i] ? swap({ s: "map", i }) : undefined;
  }
  const page = root.querySelector("[data-scroll=page]");
  if (page && d[1]) { page.scrollTop += d[1] * 150; return track(); }
  const g = groups(), i = g.findIndex((x) => x.includes(at));
  if (i < 0) return light();
  const next = d[0] ? g[i][g[i].indexOf(at) + d[0]] : (g[i + d[1]] || [])[g[i + d[1]] && g[i + d[1]][0].dataset.f === "tabs" ? TABS.indexOf(here.s) : 0];
  if (next) to(next);
});

/* ---------- start ---------- */
if (!app.team) here = { s: "switch", n: 1 };
history.replaceState(here, "");
draw();
/* Coming back after ten minutes asks for new numbers without moving the highlight. */
document.addEventListener("visibilitychange", () => {
  const need = needs(here), f = need && app.files[need];
  if (document.hidden || !f || Date.now() - f.at < 600000) return;
  load(need, true).then(() => { keep(); draw(); }, () => {});
});
if (here.s === "game") load("league").catch(() => {}); // ready before the wearer gets there
if ("serviceWorker" in navigator && location.protocol === "https:" || location.hostname === "localhost")
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));

/* voice.js uses these to open the same screens the buttons open */
window.density = { app, load, teamFile, findTeams, NAMES, choose, goHome, open: (s) => open(s),
  show(steps) { reset = null; const go = () => { swap(steps[0]); steps.slice(1).forEach((x) => open(x)); };
    if (here.n === 1) return go(); addEventListener("popstate", () => setTimeout(go), { once: true }); history.go(1 - here.n); },
  screen: () => here };
if (document.modelContext && document.modelContext.registerTool) {
  const v = document.createElement("script"); v.src = "voice.js?v=2"; document.head.append(v);
}
})();
