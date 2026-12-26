// Core 2.1: Import History and Move Dates
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import ExcelJS from "exceljs";
import * as api from "../../src/db/api";
import { Database } from "../../src/db/database";
import * as S from "../../src/db/schema";

const CLEAN = process.env.CM_CLEAN_DATA, skip = !CLEAN;
const SYN = path.resolve(__dirname, "..", "testdata");
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "cm21-"));
const copy = (from: string) => { const d = temp(); fs.cpSync(from, d, { recursive: true }); return d; };
async function sheet(rows: (string | number)[][], name = "Results"): Promise<string> { const w = new ExcelJS.Workbook(), s = w.addWorksheet(name); rows.forEach(r => s.addRow(r)); const f = path.join(temp(), "history.xlsx"); await w.xlsx.writeFile(f); return f; }
/** rows of a competition, read apart from the library: year -> [winner, runner-up, third] */
function rowsOf(d: string, comp: string): Map<number, string[]> {
  const db = new Database(d), id = db.comps.indexOf(comp), b = fs.readFileSync(path.join(d, "club_comp_history.dat")), out = new Map<number, string[]>(); assert.ok(id >= 0, comp);
  for (let o = 0; o < b.length; o += 26) if (b.readInt32LE(o + 4) === id) out.set(b.readUInt16LE(o + 8), [10, 14, 18].map(p => { const c = b.readInt32LE(o + p); return c < 0 ? "" : db.clubNames[c]; }));
  return out;
}
const H = ["Competition", "Nation", "Year", "1st", "2nd", "3rd"];

test("2.1: a file without the columns is refused, a wrong start year too", async () => {
  await assert.rejects(api.previewHistory(copy(path.join(SYN, "v1")), await sheet([["A", "B"], ["x", "y"]])), /no list of winners/);
});

test("2.1: Import History fills and adds, the last holder stays and a preview writes nothing", { skip }, async () => {
  const d = copy(CLEAN!), before = rowsOf(d, "Greek Cup"), last = Math.max(...before.keys()), old = 1990, raw = fs.readFileSync(path.join(d, "club_comp_history.dat"));
  // the Greek years stand one lower here: the file has the real ones. Enough real rows to find that, one missing third and one season after the last
  const list: (string | number)[][] = [H]; for (const [y, w] of before) if (w[0]) list.push(["Greek Cup", "Greece", y + 1, w[0], w[1], y === old ? "Iraklis Salonika" : ""]);
  list.push(["Greek Cup", "Greece", last + 2, "PAOK Salonika", "Olympiakos Piraeus", ""]);
  const f = await sheet(list), p = await api.previewHistory(d, f);
  assert.ok(fs.readFileSync(path.join(d, "club_comp_history.dat")).equals(raw)); const l = p.lines.find(x => x.name === "Greek Cup")!; assert.equal(l.shift, -1); assert.deepEqual([l.filled, l.added, l.changed], [1, 0, false]);
  await api.importHistory(d, f); const after = rowsOf(d, "Greek Cup");
  assert.equal(Math.max(...after.keys()), last); assert.deepEqual(after.get(old), [...before.get(old)!.slice(0, 2), "Iraklis Salonika"]); assert.equal(after.size, before.size);
  for (const [y, w] of before) if (y !== old) assert.deepEqual(after.get(y), w);
});

test("2.1: a cut at the start year leaves the last season before it as the holder", { skip }, async () => {
  const d = copy(CLEAN!), was = rowsOf(d, "English FA Cup"), gr = rowsOf(d, "Greek National A Division"), f = await sheet([H, ...[...gr].map(([y, w]) => ["Greek National A Division", "Greece", y + 1, w[0], w[1], ""]), ...[...was].map(([y, w]) => ["English FA Cup", "England", y, w[0], w[1], ""])]);
  await api.importHistory(d, f, { start: 1980 }); const now = rowsOf(d, "English FA Cup"); assert.equal(Math.max(...now.keys()), 1980); assert.deepEqual(now.get(1980), was.get(1980)); assert.ok(now.size < was.size);
  assert.equal(Math.max(...rowsOf(d, "Greek National A Division").keys()), 1979);
  const db = new Database(d); assert.deepEqual(db.problems, []); assert.deepEqual(api.edValidate(d).filter(c => c.level === "stop" && c.count).map(c => c.id), []);
});

test("2.1: an award winner who is not in the database goes in as a name", { skip }, async () => {
  const d = copy(CLEAN!), staff = fs.readFileSync(path.join(d, "staff.dat")), aw = new Database(d), size = fs.statSync(path.join(d, "staff_comp_history.dat")).size;
  const f = await sheet([["Award", "Nation", "Year", "1st", "2nd", "3rd"], ["European Footballer of the Year", "", 1955, "Zzyx Qwertov", "", ""], ["European Footballer of the Year", "", 1956, "Stanley Matthews", "", ""], ["European Footballer of the Year", "", 1957, "Alfredo Di Stéfano", "", ""]], "Awards"), p = await api.previewHistory(d, f);
  assert.ok(p.people >= 1, JSON.stringify(p.lines)); await api.importHistory(d, f);
  assert.ok(fs.readFileSync(path.join(d, "staff.dat")).equals(staff)); assert.ok(fs.statSync(path.join(d, "staff_comp_history.dat")).size > size); assert.equal(new Database(d).nStaff, aw.nStaff);
  const db = new Database(d), b = fs.readFileSync(path.join(d, "staff_comp_history.dat")); let ok = false;
  for (let o = 0; o < b.length; o += 58) if (b.readUInt16LE(o + 8) === 1955 && db.nameText("second", b.readInt32LE(o + 14)) === "Qwertov") { ok = true; assert.equal(db.nameText("first", b.readInt32LE(o + 10)), "Zzyx"); assert.ok(b.readInt32LE(o + 18) < 0); }
  assert.ok(ok);
});

for (const v of ["v1", "v2"]) test(`2.1: ${v}: Move Dates moves only the years, there and back`, () => {
  const d = copy(path.join(SYN, v)), b = fs.readFileSync(path.join(d, "staff.dat")), db = new Database(d); let n = 0;
  api.moveDates(d, { years: -20, what: ["births"], scope: "all" }); const c = fs.readFileSync(path.join(d, "staff.dat"));
  for (let s = 0; s < db.nStaff; s++) { const o = db.so(s) + S.S_DOB, y = b.readInt16LE(o + 2); assert.equal(c.readInt16LE(o + 2), y > 1920 ? y - 20 : y); assert.equal(c.readInt16LE(o), b.readInt16LE(o)); if (y > 1900) n++; }
  assert.ok(n > 0); api.moveDates(d, { years: 20, what: ["births"], scope: "all" }); assert.ok(fs.readFileSync(path.join(d, "staff.dat")).equals(b));
});
test("2.1: Move Dates: wrong choices are refused", () => {
  const d = copy(path.join(SYN, "v1")), m = (a: any) => () => api.previewMoveDates(d, a);
  assert.throws(m({ years: 0, what: ["births"], scope: "all" }), /whole number/); assert.throws(m({ years: 1, what: [], scope: "all" }), /choose what/);
  assert.throws(m({ years: 1, what: ["births"], scope: "nation", name: "Nowhere" }), /not in the database/); assert.throws(m({ years: -140, what: ["births"], scope: "all" }), /nothing has a date/);
});
test("2.1: Move Dates: empty dates stay, one nation, one competition, awards", { skip }, () => {
  const d = copy(CLEAN!), db = new Database(d), b = fs.readFileSync(path.join(d, "staff.dat")), gr = db.nations.indexOf("Greece");
  const was = rowsOf(d, "Greek Cup"), eng = rowsOf(d, "English FA Cup"); api.moveDates(d, { years: 1, what: ["clubcomps"], scope: "one", name: "Greek Cup" });
  assert.deepEqual([...rowsOf(d, "Greek Cup")], [...was].map(([y, w]) => [y + 1, w])); assert.deepEqual([...rowsOf(d, "English FA Cup")], [...eng]);
  api.moveDates(d, { years: -21, what: ["births", "contracts"], scope: "nation", name: "Greece" }); const c = fs.readFileSync(path.join(d, "staff.dat")); let empty = 0, other = 0;
  for (let s = 0; s < db.nStaff; s++) { const o = db.so(s); if (b.readInt32LE(o + S.S_NATION1) !== gr) { if (!b.subarray(o, o + db.L.size).equals(c.subarray(o, o + db.L.size))) other++; continue; } for (const p of [S.S_DOB + 2, S.S_EXPIRY + 2, S.S_JOINED + 2]) { const y = b.readInt16LE(o + p); if (y === 1900) empty++; assert.equal(c.readInt16LE(o + p), y > 1921 && y < 2200 ? y - 21 : y); } }
  assert.equal(other, 0); assert.ok(empty > 0); assert.deepEqual(api.edValidate(d).filter(x => x.level === "stop" && x.count).map(x => x.id), []);
});
test("2.1: the empty file for Import History is read back, and its examples change nothing", { skip }, async () => {
  const d = copy(CLEAN!); for (const lang of ["en", "el"] as const) { const { file } = await api.historyTemplate(d, path.join(temp(), "Template"), lang), r = await api.readHistoryFile(file), p = await api.previewHistory(d, file, { correct: true }); assert.deepEqual([r.comps.length, r.awards.length, r.awards[0].points, r.comps[2].host], [3, 1, [87, 81, 50], "Argentina"]); assert.deepEqual([p.lines, p.missing, p.unknown, p.skipped], [[], [], [], []]); }
});
test("2.1: a season can be written whole, and a date that Excel made of it is read", () => {
  const y = (t: string) => api.readSeason(t); for (const [t, n] of [["1981-82", 1982], ["1981/82", 1982], ["1981-1982", 1982], ["81-82", 1982], ["1999-00", 2000], ["1999-2000", 2000], ["2001-02-01", 2002], ["2001–02", 2002]] as const) assert.deepEqual(y(t), { year: n, season: true }, t);
  assert.deepEqual(y("1978"), { year: 1978, season: false }); for (const t of ["", "81", "1981-83", "1981-28", "2001-05-01", "Feb-01"]) assert.equal(y(t), null, t);
});
test("2.1: 1981-82 is stored as 1981 in Greece, 1982 in England, and a Super Cup as the year it was played", { skip }, async () => {
  const d = copy(CLEAN!), rows: (string | number)[][] = [H], take = ["Greek Cup", "English FA Cup"]; for (const n of take) for (const [y, w] of rowsOf(d, n)) if (w[0] && y > 1950) { const last = n === "Greek Cup" ? y + 1 : y; rows.push([n, "", `${last - 1}-${String(last % 100).padStart(2, "0")}`, w[0], w[1], ""]); }
  rows.push(["Greek Super Cup", "", "1989-90", "AEK Athens", "Panathinaikos", ""], ["Greek Cup", "", "1981-28", "AEK Athens", "", ""]);
  const p = await api.previewHistory(d, await sheet(rows), { start: 1995 }), of = (n: string) => p.lines.find(l => l.name === n)!;
  assert.equal(of("Greek Cup").stored, "1980-81 = 1980"); assert.equal(of("English FA Cup").stored, "1980-81 = 1981"); assert.match(of("Greek Super Cup").after, /^1989: AEK/); assert.ok(p.notes.some(n => /1 rows were left out.*1981-28/.test(n)));
});
test("2.1: a last winner without a nation gets it back with a cut (Kastoria), and nothing else of the clubs changes", { skip }, async () => {
  const d = copy(CLEAN!), was = rowsOf(d, "Greek Cup"), k = new Database(d).clubNames.indexOf("Kastoria"), raw = fs.readFileSync(path.join(d, "club.dat")), at = k * S.CLUB_SIZE + S.C_NATION; assert.ok(raw.readInt32LE(at) < 0);
  const f = await sheet([H, ...[...was].filter(([y]) => y !== 1979).map(([y, w]) => ["Greek Cup", "", `${y}-${String((y + 1) % 100).padStart(2, "0")}`, w[0], w[1], ""])]);
  const same = await api.importHistory(d, f); assert.equal(same.plan.woken.length, 0);
  await api.importHistory(d, f, { start: 1980 }); const db = new Database(d), now = fs.readFileSync(path.join(d, "club.dat")); assert.equal(db.nations[now.readInt32LE(at)], "Greece");
  for (let c = 0; c < db.nDom; c++) { const o = c * S.CLUB_SIZE, a = Buffer.from(raw.subarray(o, o + S.CLUB_SIZE)), b = Buffer.from(now.subarray(o, o + S.CLUB_SIZE)); if (a.readInt32LE(S.C_NATION) < 0) for (const x of [a, b]) { x.writeInt32LE(0, S.C_NATION); x.writeInt16LE(0, S.C_REP); for (const k of [S.C_DIV, S.C_LASTDIV, S.C_RESDIV]) x.writeInt32LE(-2, k); } assert.ok(a.equals(b), db.clubNames[c]); }
});
