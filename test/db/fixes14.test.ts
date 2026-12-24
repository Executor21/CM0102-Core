// Core 1.4: the bugs of the code review of 2026-12-24
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as api from "../../src/db/api";
import { Database } from "../../src/db/database";
import { deletePeople } from "../../src/db/blank";
import { parseCsv } from "../../src/db/tableio";
import { adaptPlan, adaptApply } from "../../src/db/adapt";
import { decodeText } from "../../src/db/text";
import * as S from "../../src/db/schema";

const SYN = path.resolve(__dirname, "..", "testdata");
const copy = (v: string) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cm14-")); for (const f of fs.readdirSync(path.join(SYN, v))) fs.copyFileSync(path.join(SYN, v, f), path.join(d, f)); return d; };

for (const v of ["v1", "v2"] as const) {
  test(`1.4: ${v}: after a delete, the people named in other people's records are still the same people`, () => {
    for (const how of ["edDelete", "deletePeople"]) {
      const d = copy(v), db = new Database(d), np = [...Array(db.nStaff).keys()].find(s => db.hasNp(s))!;
      const prefs = (x: Database, sid: number) => v === "v1" ? x.so(sid) + S.V1_PREF_STAFF : x.pfOff + x.sbuf.readInt32LE(x.so(sid) + x.L.pf_ptr!) * S.PREF_SIZE + S.PREF_STAFF;
      const who = 7, o = prefs(db, who), n = db.nOff(np) + S.NP_PREF0;
      [3, 9, 12].forEach((s, k) => db.sbuf.writeInt32LE(s, o + 4 * k));
      [9, 3, 2005459].forEach((s, k) => db.sbuf.writeInt32LE(s, n + 4 * k));
      const name9 = db.fullName(9), name12 = db.fullName(12);
      fs.writeFileSync(path.join(d, "staff.dat"), db.sbuf);
      if (how === "edDelete") api.edDelete(d, [3]); else deletePeople(d, [3]);
      const c = new Database(d), o2 = prefs(c, who - 1), n2 = c.nOff(np > 3 ? np - 1 : np) + S.NP_PREF0, at = (p: number, k: number) => c.sbuf.readInt32LE(p + 4 * k);
      assert.equal(at(o2, 0), -1); assert.equal(c.fullName(at(o2, 1)), name9); assert.equal(c.fullName(at(o2, 2)), name12);
      assert.equal(c.fullName(at(n2, 0)), name9); assert.equal(at(n2, 1), -1); assert.equal(at(n2, 2), 2005459);
    }
  });
}

test("1.4: bulk raise and lower leave the random codes (PA -1, -2, CA and attributes 0) alone and never make one", async () => {
  const d = copy("v2"), ids = api.edListIds(d, "players", "").slice(0, 4), val = (s: number, f: string) => api.edGet(d, s).player![f];
  await api.edSave(d, { edits: ids.map((s, i) => ({ staff_id: s, kind: "players" as const, fields: { ca: ["0", "50", "3", "50"][i], pa: ["-1", "-2", "4", "150"][i], finishing: ["0", "5", "2", "20"][i] } })) });
  const r = await api.edBulk(d, "players", ids, "pa", "add", "10"); assert.deepEqual(r.errors, []);
  assert.deepEqual(ids.map(s => val(s, "pa")), [-1, -2, 14, 160]);
  await api.edBulk(d, "players", ids, "pa", "sub", "20"); assert.deepEqual(ids.map(s => val(s, "pa")), [-1, -2, 1, 140]);
  await api.edBulk(d, "players", ids, "finishing", "sub", "5"); assert.deepEqual(ids.map(s => val(s, "finishing")), [0, 1, 1, 15]);
  await api.edBulk(d, "players", ids, "pa", "set", "-2"); assert.deepEqual(ids.map(s => val(s, "pa")), [-2, -2, -2, -2]);
});

test("1.4: merge of groups that share a person keeps exactly one", () => {
  const d = copy("v2"), db = new Database(d), n = db.nStaff, name = db.fullName(5);
  const r = api.edMergeMany(d, [[3, 4], [4, 5]], 1, false); assert.equal(r.removed, 2);
  const c = new Database(d); assert.equal(c.nStaff, n - 2); assert.equal(c.fullName(3), name);
  const e = copy("v2"), first = db.fullName(3);
  assert.equal(api.edMergeMany(e, [[3, 4], [4, 5]], 0, false).removed, 2); assert.equal(new Database(e).fullName(3), first);
});

test("1.4: the separator of a CSV file is not looked for inside quotes", () => {
  assert.deepEqual(parseCsv('"a,b,c,d";name\n1;x\n'), [["a,b,c,d", "name"], ["1", "x"]]);
});

const CLEAN = process.env.CM_CLEAN_DATA, DBS = (process.env.CM_ADAPT_DBS ?? "").split(path.delimiter).filter(Boolean);
test("1.4: Adapt: everything that names a national team follows it to its new number, and Leinster has its 12 clubs", { skip: !CLEAN || !DBS.length }, () => {
  /** every reference to a national team as "place: team, senior or under-21" */
  const refs = (dir: string) => {
    const db = new Database(dir), rd = (f: string) => fs.readFileSync(path.join(dir, f)), out: string[] = [], half = db.nNat / 2, end = db.nDom + db.nNat;
    const add = (where: string, id: number) => { if (id >= db.nDom && id < end) { const t = id - db.nDom; out.push(`${where}: ${decodeText(db.nbuf, (t % half) * 290 + 4, 51)}${t >= half ? " U21" : ""}`); } };
    for (let s = 0; s < db.nStaff; s++) { const o = db.so(s); add("staff " + s, db.sbuf.readInt32LE(o + 36)); add("club of " + s, db.sbuf.readInt32LE(o + 57)); }
    const nc = rd("nat_club.dat"); for (let i = 0; i < db.nNat; i++) for (const k of [179, 183, 187]) { const t = i % half; add(`rival of ${decodeText(db.nbuf, t * 290 + 4, 51)}${i >= half ? " U21" : ""}`, nc.readInt32LE(i * 581 + k)); }
    const cc = rd("nation_comp.dat").readInt32LE(0), nh = rd("nation_comp_history.dat"); for (let i = 0; i + 26 <= nh.length; i += 26) for (const k of [10, 14, 18, 22]) add(`winner ${nh.readInt32LE(i + 4) - cc} ${nh.readInt16LE(i + 8)} ${k}`, nh.readInt32LE(i + k));
    return out;
  };
  for (const src of DBS) {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "cm14a-")), plan = adaptPlan(src, CLEAN), choices: Record<string, boolean> = {}; for (const i of plan.items) choices[i.id] = i.on;
    const r = adaptApply(src, path.join(out, "o"), choices, { gameData: CLEAN, full: true, text: false }), a = refs(src), b = refs(path.join(out, "o", "Data"));
    // renamed nations ("Holland" ...) and the rivals copied to a new nation are the only differences
    const ren = new Map(r.report.map(l => /^RENAMED nation: "(.*)" -> "(.*)" \(/.exec(l)).filter(Boolean).map(m => [m![1], m![2]]));
    const same = (x: string) => [...ren].reduce((t, [o, n]) => t.split(o).join(n), x);
    const have = new Set(b); assert.deepEqual(a.map(same).filter(x => !have.has(x)), [], src);
    assert.ok(a.length > 200, src);
    const line = r.report.find(l => /play in Leinster/.test(l));
    if (line) {
      const D = path.join(out, "o", "Data"), db = new Database(D), st = fs.readFileSync(path.join(D, "stadium.dat")), ct = fs.readFileSync(path.join(D, "city.dat")); let n = 0;
      const div = ["Irish Premier Division", "Irish First Division"].map(x => db.comps.indexOf(x)); assert.ok(div.every(x => x >= 0));
      for (let c = 0; c < db.nDom; c++) { if (!div.includes(db.cbuf.readInt32LE(c * 581 + 87))) continue; const s = db.cbuf.readInt32LE(c * 581 + 105); if (s < 0) continue; const ci = st.readInt32LE(s * 78 + 56); if (ci >= 0 && /^(Dubl.*|Bray|Longford|Dundalk|Drogheda|Athlone|Kilkenny)$/.test(decodeText(ct, ci * 56 + 4, 51).trim())) n++; }
      assert.equal(n, Number(/: (\d+) Premier/.exec(line)![1])); if (process.env.CM_SHOW) console.log(src, line);
    }
    fs.rmSync(out, { recursive: true, force: true });
  }
});
