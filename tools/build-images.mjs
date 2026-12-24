/* Makes small copies of the team logos and player photos that the main app
   links to: img/t/LAL.webp (96 x 96) and img/p/1630559.webp (164 x 120).
   The originals are 10 to 20 times heavier than the glasses need.
   node tools/build-images.mjs     needs: npm i --no-save sharp
   A picture that cannot be fetched is skipped: the app then shows letters. */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { TEAMS } from "./shape.mjs";

const ESPN = { GSW: "gs", NOP: "no", NYK: "ny", SAS: "sa", UTA: "utah", WAS: "wsh" }; // same list as the main app
const logoUrl = (t) => "https://a.espncdn.com/i/teamlogos/nba/500-dark/" + (ESPN[t] || t.toLowerCase()) + ".png";
const photoUrl = (id) => "https://cdn.nba.com/headshots/nba/latest/260x190/" + id + ".png";

const ids = new Set();
TEAMS.forEach((t) => {
  const f = JSON.parse(fs.readFileSync("data/team/" + t + ".json", "utf8"));
  f.players.forEach((p) => ids.add(p[6]));
  f.out.teams.forEach((x) => x[1].forEach((p) => p[2] && ids.add(p[2])));
});
const jobs = TEAMS.map((t) => ["img/t/" + t + ".webp", logoUrl(t), 96, 96])
  .concat([...ids].map((id) => ["img/p/" + id + ".webp", photoUrl(id), 164, 120]));
let made = 0, kept = 0, missed = [];
async function one([to, url, width, height]) {
  if (fs.existsSync(to)) { kept++; return; }
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { "user-agent": "Mozilla/5.0" } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const small = await sharp(Buffer.from(await r.arrayBuffer())).resize({ width, height, fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 80, alphaQuality: 80 }).toBuffer();
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, small); made++;
  } catch (e) { missed.push(to + " (" + e.message + ")"); }
}
for (let i = 0; i < jobs.length; i += 6) await Promise.all(jobs.slice(i, i + 6).map(one)); // six at a time
console.log("Pictures: " + made + " new, " + kept + " kept, " + missed.length + " missing");
if (missed.length) console.log(missed.slice(0, 10).join("\n"));
