// Core 2.3: League Sizes. Needs env CM_CLEAN_DATA (clean 3.9.68 Data) for the database part, CM_CLEAN_EXE (the original cm0102.exe) for the bytes; else skipped.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import * as crypto from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as api from "../../src/db/api";
import { CONFIG } from "../../src/db/config";
import { Database } from "../../src/db/database";
import { minClubs } from "../../src/db/rules";
import * as DATA from "../../src/db/sizesdata.json";
import * as S from "../../src/db/schema";
import { swapNations } from "../../src/db/swap";

const CLEAN = process.env.CM_CLEAN_DATA, skip = !CLEAN, EXE = process.env.CM_CLEAN_EXE, PLACES: Record<string, any> = (DATA as any).default ?? DATA;
const copy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cm23-")); fs.cpSync(CLEAN!, d, { recursive: true }); return d; };
const counts = (d: string) => { const db = new Database(d), m = new Map<string, number>(); for (let c = 0; c < db.nDom; c++) { const n = db.comps[db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_DIV)]; if (n) m.set(n, (m.get(n) ?? 0) + 1); } return m; };
const plain = CONFIG.divisionClubs; afterEach(() => { CONFIG.divisionClubs = plain; });
const sized = (places: string[]) => { const m = api.changedSizes(places); CONFIG.divisionClubs = (n, k) => m.get(n.trim().toLowerCase()) ?? k; };
const all = Object.keys(PLACES).map(place => ({ place, on: true }));

test("2.3: every place gets exactly its clubs, and the way back gives the old numbers", { skip }, () => {
  const d = copy(), was = counts(d), r = api.writeSizes(d, all).reports, now = counts(d);
  assert.deepEqual(["English Premier Division", "English First Division", "English Second Division", "English Conference", "Greek National A Division", "Greek National B Division", "Italian Serie A", "Croatian First Division", "Russian Premier Division", "Russian First Division", "German First Division", "German Second Division"].map(n => now.get(n)), [22, 22, 24, 20, 18, 20, 16, 18, 18, 24, 18, 20]);
  assert.equal([...now.values()].reduce((a, b) => a + b, 0), [...was.values()].reduce((a, b) => a + b, 0));
  for (const x of r) for (const y of x.divisions) assert.equal(now.get(y.name), y.after, y.name);
  api.writeSizes(d, all.map(a => ({ ...a, on: false }))); const back = counts(d);
  for (const p of Object.values(PLACES)) for (const [n, normal] of p.tiers.flat()) if (normal !== null) assert.equal(back.get(n), normal, n);
});
test("2.3: the best clubs go up, one step only, and a preview writes nothing", { skip }, () => {
  const d = copy(), f = fs.readFileSync(path.join(d, "club.dat")), [r] = api.previewSizes(d, [{ place: "England", on: true }]); assert.ok(f.equals(fs.readFileSync(path.join(d, "club.dat"))));
  assert.equal(r.moves.length, 4); assert.equal(r.moves.filter(m => m.from === "English First Division" && m.to === "English Premier Division").length, 2); assert.equal(r.moves.filter(m => m.from === "English Conference").length, 2);
  assert.throws(() => api.previewSizes(d, []), /at least one/); assert.throws(() => api.previewSizes(d, [{ place: "Wales", on: true }]), /cannot change/);
});
test("2.3: the checks and the swaps know the new sizes", { skip }, () => {
  assert.equal(minClubs("Russian First Division"), 18); sized(["Russia", "Croatia"]); assert.equal(minClubs("Russian First Division"), 24); assert.equal(minClubs("English Premier Division"), 20);
  const d = copy(); fs.writeFileSync(path.join(d, "builder_names.json"), JSON.stringify({ renames: [], patches: [{ id: "league-size:Russia", bytes: [] }] })); api.writeSizes(d, [{ place: "Croatia", on: true }]);
  assert.throws(() => api.writeSizes(d, [{ place: "Russia", on: true }]), /already/);
  const r = swapNations(d, { slot: "Croatia", nation: "Yugoslavia" }), to = r.renames.find(x => x.from === "Croatian First Division")!.to; assert.equal(counts(d).get(to), 18);
});
test("2.3: Italy swapped with other sizes keeps last season's divisions for the cups", { skip }, () => {
  const last = (d: string, nation: string) => { const db = new Database(d), n = db.nations.indexOf(nation), m = new Map<string, number>(); for (let c = 0; c < db.nDom; c++) if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_NATION) === n) { const x = db.comps[db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_LASTDIV)]; if (x) m.set(x, (m.get(x) ?? 0) + 1); } return m; };
  for (const [place, top, second] of [["Italy", "Italian Serie A", "Italian Serie B"]]) {
    const a = copy(), b = copy(), x = swapNations(a, { slot: place, nation: "Holland" }); sized([place]); const y = swapNations(b, { slot: place, nation: "Holland" });
    const name = (r: typeof x, n: string) => r.renames.find(q => q.from === n)!.to; for (const n of [top, second]) assert.equal(last(b, "Holland").get(name(y, n)), last(a, "Holland").get(name(x, n)), n);
    const want = api.changedSizes([place]); for (const n of [top, second]) assert.equal(counts(b).get(name(y, n)), want.get(n.toLowerCase()) ?? 20); CONFIG.divisionClubs = plain;
  }
});
test("2.3: the bytes fit the original exe, no two changes touch", { skip: !EXE }, () => {
  const b = fs.readFileSync(EXE!), all: [number, number][] = []; assert.match(crypto.createHash("sha256").update(b).digest("hex"), /^0c78e7da/);
  for (const [n, p] of Object.entries(PLACES)) for (const x of p.bytes) { assert.equal(b.subarray(x.at, x.at + x.old.length / 2).toString("hex"), x.old, `${n} ${x.at}`); assert.equal(x.old.length, x.new.length); all.push([x.at, x.at + x.old.length / 2]); }
  all.sort((x, y) => x[0] - y[0]); for (let i = 1; i < all.length; i++) assert.ok(all[i][0] >= all[i - 1][1]);
});
