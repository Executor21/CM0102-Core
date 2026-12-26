// 2.4: links past the end of a table, links to the wrong record, and their fix (db/linkcheck.ts).
import { test } from "node:test"; import assert from "node:assert/strict"; import * as fs from "fs"; import * as os from "os"; import * as path from "path";
import { Database } from "../../src/db/database";
import * as S from "../../src/db/schema";
import { FILE_PLACES, NP_PLACES, PREFS_PLACES, staffPlaces, linkChecks, findShift, LinkCheckId } from "../../src/db/linkcheck";
import { edValidate, edValidateFix } from "../../src/db/validate";
import { edCheckReport } from "../../src/db/checkreport";
import { readTable } from "../../src/db/tableio";
const CLEAN = process.env.CM_CLEAN_DATA || "", skip = !(CLEAN && fs.existsSync(path.join(CLEAN, "index.dat")));
function copy(src: string): string { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmlk-")); for (const f of fs.readdirSync(src)) if (/\.(dat|cfg)$/i.test(f)) fs.copyFileSync(path.join(src, f), path.join(d, f)); return d; }
const edit = (d: string, f: string, fn: (b: Buffer) => Buffer | void) => { const p = path.join(d, f), b = fs.readFileSync(p); fs.writeFileSync(p, fn(b) ?? b); };
const of = (d: string, id: LinkCheckId) => linkChecks(new Database(d)).find(c => c.id === id)!;

test("2.4: the list of links is the one of the schema, for every table", () => {
  const s = JSON.parse(fs.readFileSync(path.join(process.cwd(), "schema/schema.json"), "utf8"));
  const name: Record<string, string> = { club_comp: "comp" };
  const want = (rec: string) => s.records[rec].fields.filter((f: any) => f.target).flatMap((f: any) => Array.from({ length: f.count }, (_, k) => `${f.offset + 4 * k} ${name[f.target] ?? f.target}`)).sort();
  const have = (pl: { at: number; target: string }[]) => pl.map(p => `${p.at} ${p.target}`).sort();
  const seen = new Set<number>();
  for (const t of Object.values<any>(s.tables)) for (const id of t.database?.table_ids ?? []) {
    const p = FILE_PLACES.find(x => x.tid === id), w = want(t.database.record); if (!p) { if (![6, 9, 22].includes(id)) assert.equal(w.length, 0, `table ${id} has links and is not checked`); continue; }
    seen.add(id); assert.equal(p.size, s.records[t.database.record].size); assert.deepEqual(have(p.places), w, p.file);
  }
  assert.equal(seen.size, FILE_PLACES.length);
  assert.deepEqual(have(staffPlaces("v1")), want("staff_file")); assert.deepEqual(have(PREFS_PLACES), want("preferences")); assert.deepEqual(have(NP_PLACES), want("non_player"));
});
for (const lay of ["v1", "v2"] as const) test(`2.4: links past the end are found at their exact place and cleared (${lay})`, () => {
  const d = copy(path.join(process.cwd(), "testdata", lay)), db0 = new Database(d), sz = db0.L.size, n = db0.nStaff;
  const before = new Map(linkChecks(db0).map(c => [c.id, c.findings.length]));
  edit(d, "club.dat", b => { b.writeInt32LE(n + 90, S.C_FAVSTAFF); });                 // the game ignores it
  edit(d, "staff.dat", b => { b.writeInt32LE(99999, sz + S.S_NATION2); b.writeInt32LE(99999, 2 * sz + S.S_NATION1); });   // the game follows them
  const none = of(d, "links_none"), kept = of(d, "links_kept");
  assert.equal(none.findings.length, before.get("links_none")! + 1);
  const f = none.findings.find(x => x.field === "club.favourite_staff")!; assert.deepEqual([f.file, f.row, f.offset, f.value, f.limit, f.effect], ["club.dat", 0, S.C_FAVSTAFF, n + 90, n, "none"]);
  assert.deepEqual(kept.findings.filter(x => x.value === 99999).map(x => [x.field, x.offset, x.fixable]), [["person.nation", 2 * sz + S.S_NATION1, false], ["person.second_nation", sz + S.S_NATION2, true]]);
  const r = edValidateFix(d, ["links_none", "links_kept"]); assert.ok(r.backup);
  assert.equal(of(d, "links_none").findings.length, 0);
  assert.deepEqual(of(d, "links_kept").findings.map(x => x.field), ["person.nation"], "a person keeps the nation to be chosen by hand");
  assert.equal(fs.readFileSync(path.join(d, "club.dat")).readInt32LE(S.C_FAVSTAFF), -1);
  // nothing else in the file changed
  const was = fs.readFileSync(path.join(r.backup, "club.dat")), now = fs.readFileSync(path.join(d, "club.dat")); let diff = 0; for (let i = 0; i < was.length; i++) if (was[i] !== now[i] && (i < S.C_FAVSTAFF || i > S.C_FAVSTAFF + 3)) diff++;
  if (!before.get("links_none")) assert.equal(diff, 0);
});
test("2.4: a person whose player data does not exist does not break the check, and the fix clears it", () => {
  const d = copy(path.join(process.cwd(), "testdata", "v2")), db = new Database(d);
  edit(d, "staff.dat", b => { b.writeInt32LE(db.nPl + 5, db.L.pl_ptr); });
  const c = edValidate(d); assert.equal(c.find(x => x.id === "links_box")!.count, 1); assert.equal(c.find(x => x.id === "links_box")!.level, "stop"); assert.ok(!c.some(x => x.id === "derived"));
  const r = edValidateFix(d, ["links_box"]); assert.equal(r.checks.find(x => x.id === "links_box")!.count, 0); assert.ok(r.checks.some(x => x.id === "derived"));
});
test("2.4: links that moved together are recognised, scattered wrong ones and small tables are not", () => {
  // 400 cities, each nation has every 7th one; two referees in each city; city 100 and city 250 were deleted without moving the links
  const nation = (c: number) => c % 7, right = Array.from({ length: 800 }, (_, i) => i >> 1);
  const after = right.map(c => c), cities = right.length / 2, table = Array.from({ length: cities }, (_, c) => nation(c)).filter((_, c) => c !== 100 && c !== 250);
  const fits = (i: number, id: number) => id < table.length ? table[id] === nation(right[i]) : null;
  const s = findShift(after, fits)!; assert.equal(s.steps, 2); assert.ok(s.from >= 100 && s.from <= 102); assert.ok(s.fitBack / s.compared > 0.97 && s.fitNow < 20);
  assert.equal(findShift(right, (i, id) => nation(id) === nation(right[i])), null);
  assert.equal(findShift(right, (i, id) => i % 5 !== 0 && nation(id) === nation(right[i])), null);
  assert.equal(findShift(right.slice(0, 6), (i, id) => id === right[i] - 1), null);
});
test("2.4: the original database has only the left-overs that we know", { skip }, () => {
  const c = linkChecks(new Database(CLEAN)); assert.deepEqual(c.filter(x => x.findings.length || x.shifts?.length).map(x => [x.id, x.findings.length]), [["links_np", 329]]);
});
test("2.4: a city deleted without its referees (Builder 2.9) is recognised, one that moved them is not", { skip }, () => {
  const CI = 56, OF = 43, id = 1500, run = (moveReferees: boolean) => {
    const d = copy(CLEAN), db = new Database(d), e = db.byTid.get(21)!; const m = (v: number) => v > id ? v - 1 : v;
    edit(d, "city.dat", b => Buffer.concat([b.subarray(0, id * CI), b.subarray((id + 1) * CI)]));
    edit(d, "stadium.dat", b => { for (let i = 56; i < b.length; i += 78) b.writeInt32LE(m(b.readInt32LE(i)), i); });
    edit(d, "index.dat", b => { b.writeInt32LE(e.count - 1, 8 + e.pos * 67 + 55); });
    if (moveReferees) edit(d, "officials.dat", b => { for (let i = 26; i < b.length; i += OF) b.writeInt32LE(m(b.readInt32LE(i)), i); });
    return of(d, "links_shifted").shifts!;
  };
  const s = run(false); assert.equal(s.length, 1); assert.equal(s[0].field, "official.city"); assert.equal(s[0].steps, 1); assert.ok(Math.abs(s[0].from - id) < 300, String(s[0].from));
  assert.deepEqual(run(true), []);
});
test("2.4: award lines written over the end of the line before are found, and only their third place is cleared", { skip }, () => {
  const d = copy(CLEAN);
  edit(d, "staff_comp_history.dat", b => { b.writeInt32LE(b.readInt16LE(10 * 58 + 38), 10 * 58 + 38); b.copy(b, 10 * 58 + 40, 11 * 58, 11 * 58 + 18); });
  const f = of(d, "links_awards_third").findings; assert.deepEqual(f.map(x => x.row), [10]);
  const b0 = fs.readFileSync(path.join(d, "staff_comp_history.dat")); edValidateFix(d, ["links_awards_third"]); const b1 = fs.readFileSync(path.join(d, "staff_comp_history.dat"));
  assert.equal(b1.readInt32LE(10 * 58 + 38), b0.readInt16LE(10 * 58 + 38)); assert.deepEqual([0, 4, 8, 12].map(k => b1.readInt32LE(10 * 58 + 42 + k)), [-1, -1, -1, 0]);
  assert.ok(b1.subarray(0, 10 * 58 + 38).equals(b0.subarray(0, 10 * 58 + 38)) && b1.subarray(11 * 58).equals(b0.subarray(11 * 58)));
});
test("2.4: the report has one line for each finding, with its place", async () => {
  const d = copy(path.join(process.cwd(), "testdata", "v2")); edit(d, "club.dat", b => { b.writeInt32LE(77777, S.C_FAVSTAFF); });
  const c = edValidate(d), f = path.join(d, "report.csv"), n = await edCheckReport(c, f, { columns: { finding: "Εύρημα" }, checks: { links_none: { title: "Τίτλος" } } });
  assert.equal(n, c.reduce((a, x) => a + x.items.filter(Boolean).length, 0));
  const { rows } = await readTable(f); assert.equal(rows.length, n);
  const r = rows.find((x: any) => x.value === "77777") as any; assert.equal(r.check, "Τίτλος"); assert.equal(r.file, "club.dat"); assert.equal(r.file_offset, String(S.C_FAVSTAFF)); assert.equal(r.confidence, "STRONGLY SUPPORTED"); assert.match(r["Εύρημα"] ?? r["εύρημα"], /favourite staff: 77777/);
});
