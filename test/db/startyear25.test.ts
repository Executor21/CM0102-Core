// 2.5: the checks and the editor count from the start year of the database, and Import History takes its rows from memory too.
import test from "node:test"; import assert from "node:assert"; import * as fs from "fs"; import * as os from "os"; import * as path from "path";
import { CONFIG } from "../../src/db/config"; import { Database } from "../../src/db/database"; import { u21FirstYear } from "../../src/db/fixers"; import { edValidate } from "../../src/db/validate"; import { importHistoryData } from "../../src/db/historyimport"; import { moveDates } from "../../src/db/movedates";
const CLEAN = process.env.CM_CLEAN_DATA, skip = !CLEAN;
const copy = () => { const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "c25-")), "Data"); fs.cpSync(CLEAN!, d, { recursive: true }); return d; };
const at = <T>(year: number, f: () => T): T => { const was = CONFIG.startYear; CONFIG.startYear = year; try { return f(); } finally { CONFIG.startYear = was; } };

test("the first birth year of an under-21 player follows the start year", () => { assert.equal(u21FirstYear(), 1980); assert.equal(at(1980, u21FirstYear), 1959); assert.equal(u21FirstYear(), 1980); });
test("dates moved by 21 years are right for a start in 1980, and wrong for 2001", { skip }, () => {
  const d = copy(), count = (id: string) => edValidate(d).find(c => c.id === id)?.count ?? 0, dob = count("dob_range"), year = count("hist_year");
  moveDates(d, { years: -21, what: ["births", "contracts", "careers"], scope: "all" }); assert.ok(count("dob_range") > dob + 1000);
  at(1980, () => { assert.ok(count("dob_range") <= dob + 5); assert.equal(count("hist_year"), year); });
});
test("rows from memory: the last holder before the start stays, a competition of nations that began later keeps one row", { skip }, () => {
  const d = copy(), row = { name: "English FA Cup", year: 1980, season: false, who: ["West Ham United", "Arsenal", ""], points: [0, 0, 0], host: "", check: 0 };
  importHistoryData(d, { comps: [row], awards: [], marked: false, faults: null, bad: [] }, { start: 1980 });
  const db = new Database(d), h = fs.readFileSync(path.join(d, "club_comp_history.dat")), n = fs.readFileSync(path.join(d, "nation_comp_history.dat")), cup = db.comps.indexOf("English FA Cup"), l: number[][] = [];
  for (let i = 0; i + 26 <= h.length; i += 26) { const y = h.readUInt16LE(i + 8); if (h.readInt32LE(i + 4) >= 0) assert.ok(y <= 1980 || y > 2100, String(y)); if (h.readInt32LE(i + 4) === cup) l.push([y, h.readInt32LE(i + 10)]); }
  assert.equal(db.clubNames[l.sort((a, b) => b[0] - a[0])[0][1]], "West Ham United");
  const kept = new Set<number>(), before = new Set<number>(), was = fs.readFileSync(path.join(CLEAN!, "nation_comp_history.dat")); for (let i = 0; i + 26 <= n.length; i += 26) kept.add(n.readInt32LE(i + 4)); for (let i = 0; i + 26 <= was.length; i += 26) before.add(was.readInt32LE(i + 4));
  assert.deepEqual([...kept].sort((a, b) => a - b), [...before].sort((a, b) => a - b));
});
