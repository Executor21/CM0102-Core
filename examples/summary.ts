/*
 * node dist/examples/summary.js "<file.sav or Data folder>"
 * Prints the game date and the ten best players by current ability, with age, position and passing / finishing.
 */
import * as fs from "fs";
import { openSave, openDatabase, defaultSchema } from "../src/node";
import { staffName, shortPosition, positionRatingsOf, playerRating, ratingContext, staffAge, formatCmDate, ymdToCmDate, Table } from "../src";

const target = process.argv[2];
if (!target) { console.log("usage: node dist/examples/summary.js <file.sav | Data folder>"); process.exit(1); }
const schema = defaultSchema();
const isSave = fs.statSync(target).isFile();
const src = isSave ? openSave(target, schema) : openDatabase(target, schema);
const today = isSave ? (src as ReturnType<typeof openSave>).gameDate : ymdToCmDate(2001, 7, 1);
console.log(isSave ? `Saved game, date ${formatCmDate(today)}` : "Database (ages on 01/07/2001)");

const staff: Table = src.table("staff"), players: Table = src.table("player");
const rows = [...staff.rows()].map((s) => ({ s, p: staff.link(s, "player", players) })).filter((x) => x.p >= 0);
rows.sort((a, b) => (players.get(b.p, "current_ability") as number) - (players.get(a.p, "current_ability") as number));
for (const { s, p } of rows.slice(0, 10)) {
  const ctx = ratingContext(players, p);
  const rating = (f: string) => (isSave ? playerRating(schema, f, players.get(p, f), ctx) : players.get(p, f));
  console.log([
    staffName(src, s).padEnd(28), String(staffAge(src, s, today)).padStart(3),
    shortPosition(positionRatingsOf((f) => players.get(p, f))).padEnd(12),
    `CA ${ctx.currentAbility}`, `Pas ${rating("passing")}`, `Fin ${rating("finishing")}`,
  ].join("  "));
}
