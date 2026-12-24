/* Walks every screen of all 30 teams with the arrow keys and looks for text
   that is cut, covered or off the screen, and for a lost highlight.
   npm install --no-save playwright-core && node tests/screens.mjs [LAL BOS ...] */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
const TYPE = { ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".html": "text/html", ".png": "image/png", ".webp": "image/webp" };
const server = http.createServer((q, r) => {
  let f = q.url.split("?")[0]; if (f === "/") f = "/index.html";
  try { const b = fs.readFileSync("." + f); r.setHeader("content-type", TYPE[path.extname(f)] || "text/plain"); r.end(b); }
  catch (e) { r.statusCode = 404; r.end(); }
}).listen(0);
await new Promise((ok) => server.once("listening", ok));
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" });
const context = await browser.newContext({ viewport: { width: 600, height: 600 }, serviceWorkers: "block" }), p = await context.newPage();
const problems = [], errors = []; let seen = 0;
p.on("pageerror", (e) => errors.push(e.message));
const read = (t) => JSON.parse(fs.readFileSync("data/team/" + t + ".json"));
await p.clock.install({ time: new Date(read("LAL").made) }); // the day the numbers were made
const K = async (...k) => { for (const x of k) await p.keyboard.press(x); };
const back = async () => { await p.goBack(); await p.waitForTimeout(25); };
const on = () => p.evaluate(() => window.density.screen().s);
const goto = async (f) => p.evaluate((x) => document.querySelector('[data-f="' + x + '"]').focus(), f);
async function look(tag) {
  seen++;
  const bad = await p.evaluate(() => {
    const o = [], root = document.getElementById("root"), a = document.activeElement;
    if (document.documentElement.scrollWidth > 600) o.push("wider than the screen");
    if (!a || a === document.body) o.push("no highlight");
    else { const q = a.getBoundingClientRect(); if (q.top < -1 || q.bottom > 601 || q.left < -1 || q.right > 601) o.push("highlight off the screen"); }
    root.querySelectorAll("p,span,b,em,small,td,h1,button").forEach((e) => {
      if (e.closest(".under") || e.matches(".face,.logo") || !e.textContent.trim()) return;
      const q = e.getBoundingClientRect();
      if (q.width && (q.right > 600.5 || q.left < -0.5)) o.push("off the side: " + e.textContent.slice(0, 40));
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible") o.push("cut: " + e.textContent.slice(0, 40));
    });
    const d = root.querySelector(":scope > .dock"), b = root.querySelector(":scope > .body");
    if (d && b && b.getBoundingClientRect().bottom > d.getBoundingClientRect().top + 1) o.push("text under the buttons");
    root.querySelectorAll(".arrows li:not(.zero)").forEach((li) => {
      const g = document.createRange(); g.selectNodeContents(li.firstChild);
      if (g.getBoundingClientRect().right > li.querySelector("svg").getBoundingClientRect().left - 2) o.push("label meets arrow: " + li.textContent);
    });
    return [...new Set(o)];
  });
  if (bad.length) problems.push(tag + ": " + bad.join(" | "));
}
const teams = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync("data/team").map((f) => f.slice(0, 3));
for (const t of teams) {
  const f = read(t), url = "http://localhost:" + server.address().port + "/?team=" + t;
  await p.goto(url); await p.waitForSelector(".dock"); await look(t + " game");
  if (f.next) for (const b of (f.next.win == null ? [] : ["why"]).concat("cmp", "gmap", "out")) {
    await goto(b); await K("Enter"); await look(t + " " + b);
    if (b === "why") { await K("Enter"); await look(t + " all"); await back(); }
    await back();
  }
  await K("ArrowUp", "ArrowRight"); await look(t + " team, on the tabs"); await K("ArrowDown", "Enter"); await look(t + " games");
  for (let i = 0; i < f.games.length; i++) { if (i) await K("ArrowDown"); await K("Enter"); await look(t + " game " + i); await back(); }
  await back();
  for (const span of Object.keys(f.spans)) {
    await goto("span"); await K("Enter"); await look(t + " stretch menu"); await goto("k" + span); await K("Enter"); await p.waitForTimeout(25); await look(t + " stretch " + span);
    await goto("map"); await K("Enter"); await look(t + " map " + span);
    for (let i = 1; i < f.spans[span].stops.length; i++) { await K("ArrowRight"); await look(t + " map " + span + " stop " + (i + 1)); }
    if (f.spans[span].stops.length) { await K("Enter"); if (!/later|onegame/.test(await on())) problems.push(t + ": the last stop opens " + await on()); await look(t + " from map"); await back(); }
    await back();
  }
  await K("ArrowUp", "ArrowRight", "ArrowDown"); await look(t + " players");
  if (f.players.length) { await K("Enter"); for (let i = 0; i < f.players.length; i++) { if (i) await K("ArrowDown"); await look(t + " player row " + i); await K("Enter"); await look(t + " player " + i); await back(); } }
}
console.log(seen + " screens, " + problems.length + " problems, " + errors.length + " errors");
console.log(problems.concat(errors).slice(0, 40).join("\n"));
await browser.close(); server.close(); process.exit(problems.length + errors.length ? 1 : 0);
