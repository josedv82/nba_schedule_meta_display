/* Optional: lets Meta AI open screens and read them (WebMCP). app.js loads this
   file only when the glasses offer document.modelContext. Everything here is
   also reachable by swiping, so nothing breaks without it. */
"use strict";
(function () {
const D = window.density, ctx = document.modelContext;
const say = (summary, more) => JSON.stringify(Object.assign({ summary }, more));
const nice = (s) => s.toLowerCase().replace(/(^| )(?!in |to )[a-z]/g, (c) => c.toUpperCase()); // "FRI 25 DEC" to "Fri 25 Dec"
const problem = (message, suggestion) => JSON.stringify({ error: true, message, suggestion });
const TEAM = { type: "string", description: "Team name as the wearer said it, such as Lakers or Denver. Leave out for the wearer's own team." };

/* The team in the request, or the wearer's own. Asking about another team changes the chosen team. */
async function team(input) {
  if (!input || !input.team) return D.app.team || null;
  const hit = D.findTeams(input.team);
  if (hit.length !== 1) return { ask: hit.map((t) => D.NAMES[t]) };
  D.app.team = hit[0];
  return hit[0];
}
const needTeam = (t) => t && t.ask && t.ask.length ? problem("More than one team fits.", "Ask which one: " + t.ask.join(", ") + ".")
  : problem("I do not know that team.", "Ask the wearer for an NBA team name.");
async function add(tool) {
  try { await ctx.registerTool(tool); } catch (e) { console.error(tool.name + " was not registered", e); }
}
add({
  name: "show_next_game", description: "Show a team's next game: opponent, time, win chance and travel.",
  inputSchema: { type: "object", properties: { team: TEAM } },
  execute: async (input) => {
    const t = await team(input); if (typeof t !== "string") return needTeam(t);
    const f = await D.load(D.teamFile()), n = f.next; D.show([{ s: "game" }]);
    if (!n) return say(f.name + " have no game coming up.");
    return say(n.title + ", " + nice(n.when) + "." + (n.win == null ? "" : " Win chance for " + f.name + ": " + n.win + "%."), { travel: n.lines });
  }
});
add({
  name: "show_who_is_out", description: "Show which players are listed out for a team's next game, on both teams.",
  inputSchema: { type: "object", properties: { team: TEAM } },
  execute: async (input) => {
    const t = await team(input); if (typeof t !== "string") return needTeam(t);
    const f = await D.load(D.teamFile()); D.show([{ s: "game", f: "out" }, { s: "out" }]);
    return say(f.out.teams.map((x) => x[0] + ": " + (x[1].map((p) => p[0]).join(", ") || "nobody") + (x[3] ? ", from the list of " + x[3] : "")).join(". ") + ".", { report: f.out.report });
  }
});
add({
  name: "show_schedule", description: "Show how hard a team's coming days are. length is 7, 14, 21, 31 or trip for the next road trip.",
  inputSchema: { type: "object", properties: { team: TEAM, length: { type: "string", description: "One of: 7, 14, 21, 31, trip. Default 14." } } },
  execute: async (input) => {
    const t = await team(input); if (typeof t !== "string") return needTeam(t);
    const f = await D.load(D.teamFile()), key = f.spans[input && input.length] ? input.length : "14", s = f.spans[key];
    D.app.span = key; D.show([{ s: "team", f: "span" }]);
    return say(s.n + " games, " + nice(s.range) + ". " + s.line + " " + s.pins + " pinch points.");
  }
});
add({
  name: "show_travel_map", description: "Show a map of a team's coming trips. length is 7, 14, 21, 31 or trip for the next road trip.",
  inputSchema: { type: "object", properties: { team: TEAM, length: { type: "string", description: "One of: 7, 14, 21, 31, trip. Default 14." } } },
  execute: async (input) => {
    const t = await team(input); if (typeof t !== "string") return needTeam(t);
    const f = await D.load(D.teamFile()), key = f.spans[input && input.length] ? input.length : "14", s = f.spans[key];
    D.app.span = key; D.show([{ s: "team", f: "map" }, { s: "map", i: 0 }]);
    return say(s.stops.length ? "The route: " + s.stops.map((x) => x[0]).join(", ") + "." : "No games in these days.");
  }
});
add({
  name: "show_player", description: "Show one player's minutes in the last seven days against his usual week, for the chosen team.",
  inputSchema: { type: "object", properties: { player: { type: "string", description: "Player's name as the wearer said it." } }, required: ["player"] },
  execute: async (input) => {
    if (!D.app.team) return problem("No team is chosen yet.", "Ask which team.");
    const f = await D.load(D.teamFile()), plain = (x) => String(x).toLowerCase().normalize("NFD").replace(/[^a-z ]/g, "");
    const i = f.players.findIndex((p) => plain(p[0]).includes(plain(input && input.player || "?")));
    if (i < 0) return problem("He is not in " + f.name + "'s list this week.", "Offer: " + f.players.slice(0, 3).map((p) => p[0]).join(", ") + ".");
    const p = f.players[i]; D.show([{ s: "players" }, { s: "plist", f: "p" + i }, { s: "player", i }]);
    return say(p[0] + " played " + p[1] + " minutes in seven days. His usual week is " + p[2] + ".");
  }
});
add({
  name: "show_hardest_schedules", description: "Show the teams with the hardest schedules. conference is All, West or East.",
  inputSchema: { type: "object", properties: { conference: { type: "string", description: "One of: All, West, East. Default All." } } },
  execute: async (input) => {
    const c = /west/i.test(input && input.conference) ? "West" : /east/i.test(input && input.conference) ? "East" : "All";
    const f = await D.load("league"); D.show([{ s: "league", f: "hardest" }, { s: "rank", c }]);
    return say("Hardest first: " + f.rank.filter((r) => c === "All" || r[1] === c).slice(0, 3).map((r) => D.NAMES[r[0]]).join(", ") + ".");
  }
});
add({
  name: "get_current_screen", description: "Tell what the app is showing now, for questions such as what does this mean.",
  inputSchema: { type: "object", properties: {} },
  execute: async () => say("Showing " + D.screen().s + (D.app.team ? " for " + D.NAMES[D.app.team] : "") + ".",
    { text: document.getElementById("root").innerText.replace(/\s+/g, " ").slice(0, 600) })
});
})();
