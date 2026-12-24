// 6.1: the load checks of the guide (loadchecks.ts). Needs the clean CM0102 Data folder (env CM_CLEAN_DATA), skipped without it.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { Database } from "../../src/db/database";
import * as S from "../../src/db/schema";
import { loadChecks, fixHistoryWinners, fixEnglishRep, LOAD_CHECKS_BEFORE_SAVE } from "../../src/db/loadchecks";
import { edValidate, edValidateFix } from "../../src/db/validate";

const CLEAN = process.env.CM_CLEAN_DATA || "";
const have = !!CLEAN && fs.existsSync(path.join(CLEAN, "index.dat"));
function copy(): string { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmlc-")); for (const f of fs.readdirSync(CLEAN)) { const s = path.join(CLEAN, f); if (fs.statSync(s).isFile() && /\.(dat|cfg)$/i.test(f)) fs.copyFileSync(s, path.join(d, f)); } return d; }
const get = (r: ReturnType<typeof loadChecks>, id: string) => r.find(c => c.id === id)!;

test("6.1: the clean database passes every load check except the euro.cfg hint", { skip: !have }, () => {
  const d = copy(), db = new Database(d), r = loadChecks(db, d, {});
  assert.deepEqual(r.filter(c => c.items.length && c.id !== "euro_cfg_clubs").map(c => c.id), []);
  for (const id of LOAD_CHECKS_BEFORE_SAVE.filter(x => x !== "euro_cfg_names")) assert.ok(get(r, id), id);   // euro_cfg_names is the Check of validate.ts
});
test("6.1: a cup without a winner is found and the fix gives it one (and the nation history ids follow)", { skip: !have }, () => {
  const d = copy(), db = new Database(d);
  const ci = db.comps.indexOf("Asian Cup Winners' Cup");
  const ch = Buffer.from(fs.readFileSync(path.join(d, "club_comp_history.dat")));
  const nh0 = fs.readFileSync(path.join(d, "nation_comp_history.dat"));
  const rows: Buffer[] = []; let dropped = 0;
  for (let i = 0; i + 26 <= ch.length; i += 26) { if (ch.readInt32LE(i + 4) === ci) { dropped++; continue; } rows.push(ch.subarray(i, i + 26)); }
  db.extra.set("club_comp_history.dat", Buffer.concat(rows));
  assert.ok(dropped > 3);
  assert.equal(get(loadChecks(db, d, {}), "hist_key").items.length, 1);
  assert.equal(fixHistoryWinners(db, "hist_key").added, 1);
  assert.equal(get(loadChecks(db, d, {}), "hist_key").items.length, 0);
  const out = db.extra.get("club_comp_history.dat")!, nh = db.extra.get("nation_comp_history.dat")!;
  assert.equal(out.length, ch.length - (dropped - 1) * 26);
  assert.equal(nh.readInt32LE(0), nh0.readInt32LE(0) + 1);   // one row more in the club history than before the fix: the national ids carry on after it
  // the row is a real club with a nation
  const last = out.readInt32LE(out.length - 26 + 10); assert.ok(last >= 0 && last < db.nDom && db.cbuf.readInt32LE(last * S.CLUB_SIZE + S.C_NATION) >= 0);
  assert.equal(db.index.readInt32LE(8 + db.tables.find(t => t.name === "club_comp_history.dat")!.pos * 67 + 55), out.length / 26);
});
test("6.1: a winner that is no club is found", { skip: !have }, () => {
  const d = copy(), db = new Database(d), ch = Buffer.from(fs.readFileSync(path.join(d, "club_comp_history.dat"))), ci = db.comps.indexOf("European Champions Cup");
  let best = -1, by = -1; for (let i = 0; i + 26 <= ch.length; i += 26) if (ch.readInt32LE(i + 4) === ci && ch.readUInt16LE(i + 8) >= best) { best = ch.readUInt16LE(i + 8); by = i; }
  ch.writeInt32LE(-1, by + 10); db.extra.set("club_comp_history.dat", ch);
  assert.equal(get(loadChecks(db, d, {}), "hist_key").items.length, 1);
  assert.equal(fixHistoryWinners(db, "hist_key").added, 1);
  assert.equal(get(loadChecks(db, d, {}), "hist_key").items.length, 0);
});
test("6.1: national teams, nations without clubs, coaches, MLS, Japan, Brazil, English reputation", { skip: !have }, () => {
  const d = copy(), db = new Database(d);
  // national team of another nation
  db.ncbuf.writeInt32LE(5, 3 * S.CLUB_SIZE + S.C_NATION);
  assert.equal(get(loadChecks(db, d, {}), "nat_teams").items.length, 1);
  db.ncbuf.writeInt32LE(3, 3 * S.CLUB_SIZE + S.C_NATION);
  // a nation whose clubs all left
  const nid = db.nations.indexOf("Finland"); const saved: [number, number][] = [];
  for (let c = 0; c < db.nDom; c++) if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_NATION) === nid) { saved.push([c, nid]); db.cbuf.writeInt32LE(-1, c * S.CLUB_SIZE + S.C_NATION); }
  assert.match(get(loadChecks(db, d, {}), "nation_no_clubs").items.join("|"), /Finland/);
  for (const [c, n] of saved) db.cbuf.writeInt32LE(n, c * S.CLUB_SIZE + S.C_NATION);
  assert.equal(get(loadChecks(db, d, {}), "nation_no_clubs").items.length, 0);
  // a coach taken out of his club's places
  const mem = db.members(); let hit = false;
  for (const [c, m] of mem) { if (c >= db.nDom || hit) continue; const co = m.find(x => x[1] === 8); if (!co) continue; const sl = db.rosterSlots(c); sl[sl.indexOf(co[0])] = -1; db.writeRoster(c, sl); hit = true; }
  assert.ok(hit); assert.equal(get(loadChecks(db, d, {}), "coach_slots").items.length, 1);
  db.repairDerived(); assert.equal(get(loadChecks(db, d, {}), "coach_slots").items.length, 0);
  // MLS: one club out of the league
  const m = db.comps.indexOf("American Major League"); let c1 = -1; for (let c = 0; c < db.nDom; c++) if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_DIV) === m) { c1 = c; break; }
  db.cbuf.writeInt32LE(-1, c1 * S.CLUB_SIZE + S.C_DIV); assert.equal(get(loadChecks(db, d, {}), "mls_clubs").items.length, 1);
  db.cbuf.writeInt32LE(m, c1 * S.CLUB_SIZE + S.C_DIV);
  // Japan: the Administrative Division loses a club
  const a = db.comps.indexOf("Japanese Administrative Division"); let c2 = -1; for (let c = 0; c < db.nDom; c++) if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_DIV) === a) { c2 = c; break; }
  db.cbuf.writeInt32LE(-1, c2 * S.CLUB_SIZE + S.C_DIV); const j = get(loadChecks(db, d, {}), "japan_cup"); assert.equal(j.items.length, 1); assert.equal(j.level, "stop");
  db.cbuf.writeInt32LE(a, c2 * S.CLUB_SIZE + S.C_DIV);
  // Brazil: a club leaves the Gaucho State Championship (its reserve division)
  const g = db.comps.indexOf("Brazilian Gaúcho State Championship"); let c3 = -1; for (let c = 0; c < db.nDom; c++) if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_RESDIV) === g) { c3 = c; break; }
  db.cbuf.writeInt32LE(-1, c3 * S.CLUB_SIZE + S.C_RESDIV); assert.match(get(loadChecks(db, d, {}), "bra_states").items.join("|"), /Gaúcho.*16/);
  db.cbuf.writeInt32LE(g, c3 * S.CLUB_SIZE + S.C_RESDIV);
  // English club of 400 reputation in the Premier Division
  const p = db.comps.indexOf("English Premier Division"); let c4 = -1; for (let c = 0; c < db.nDom; c++) if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_DIV) === p) { c4 = c; break; }
  db.cbuf.writeInt16LE(400, c4 * S.CLUB_SIZE + S.C_REP); assert.equal(get(loadChecks(db, d, {}), "eng_rep").items.length, 1);
  assert.equal(fixEnglishRep(db), 1); assert.equal(get(loadChecks(db, d, {}), "eng_rep").items.length, 0);
  assert.deepEqual(loadChecks(db, d, {}).filter(c => c.items.length && c.id !== "euro_cfg_clubs").map(c => c.id), []);
});
test("6.1: Check lists the new checks and the fix of a missing winner works through edValidateFix", { skip: !have }, () => {
  const d = copy(), db = new Database(d), ci = db.comps.indexOf("Asian Club Championship");
  const ch = fs.readFileSync(path.join(d, "club_comp_history.dat")), rows: Buffer[] = [];
  for (let i = 0; i + 26 <= ch.length; i += 26) if (ch.readInt32LE(i + 4) !== ci) rows.push(ch.subarray(i, i + 26));
  const nb = Buffer.concat(rows); fs.writeFileSync(path.join(d, "club_comp_history.dat"), nb);
  const idx = fs.readFileSync(path.join(d, "index.dat")); const t = db.tables.find(x => x.name === "club_comp_history.dat")!; idx.writeInt32LE(nb.length / 26, 8 + t.pos * 67 + 55); fs.writeFileSync(path.join(d, "index.dat"), idx);
  const c = edValidate(d, "original"); const k = c.find(x => x.id === "hist_key")!; assert.equal(k.count, 1); assert.equal(k.level, "stop");
  const r = edValidateFix(d, ["hist_key"], "original");
  assert.equal(r.checks.find(x => x.id === "hist_key")!.count, 0);
  assert.equal(r.done.history_rows, 1);
});
