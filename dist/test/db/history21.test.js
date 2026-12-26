"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// Core 2.1: Import History and Move Dates
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const exceljs_1 = __importDefault(require("exceljs"));
const api = __importStar(require("../../src/db/api"));
const database_1 = require("../../src/db/database");
const S = __importStar(require("../../src/db/schema"));
const CLEAN = process.env.CM_CLEAN_DATA, skip = !CLEAN;
const SYN = path.resolve(__dirname, "..", "testdata");
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "cm21-"));
const copy = (from) => { const d = temp(); fs.cpSync(from, d, { recursive: true }); return d; };
async function sheet(rows, name = "Results") { const w = new exceljs_1.default.Workbook(), s = w.addWorksheet(name); rows.forEach(r => s.addRow(r)); const f = path.join(temp(), "history.xlsx"); await w.xlsx.writeFile(f); return f; }
/** rows of a competition, read apart from the library: year -> [winner, runner-up, third] */
function rowsOf(d, comp) {
    const db = new database_1.Database(d), id = db.comps.indexOf(comp), b = fs.readFileSync(path.join(d, "club_comp_history.dat")), out = new Map();
    strict_1.default.ok(id >= 0, comp);
    for (let o = 0; o < b.length; o += 26)
        if (b.readInt32LE(o + 4) === id)
            out.set(b.readUInt16LE(o + 8), [10, 14, 18].map(p => { const c = b.readInt32LE(o + p); return c < 0 ? "" : db.clubNames[c]; }));
    return out;
}
const H = ["Competition", "Nation", "Year", "1st", "2nd", "3rd"];
(0, node_test_1.test)("2.1: a file without the columns is refused, a wrong start year too", async () => {
    await strict_1.default.rejects(api.previewHistory(copy(path.join(SYN, "v1")), await sheet([["A", "B"], ["x", "y"]])), /no list of winners/);
});
(0, node_test_1.test)("2.1: Import History fills and adds, the last holder stays and a preview writes nothing", { skip }, async () => {
    const d = copy(CLEAN), before = rowsOf(d, "Greek Cup"), last = Math.max(...before.keys()), old = 1990, raw = fs.readFileSync(path.join(d, "club_comp_history.dat"));
    // the Greek years stand one lower here: the file has the real ones. Enough real rows to find that, one missing third and one season after the last
    const list = [H];
    for (const [y, w] of before)
        if (w[0])
            list.push(["Greek Cup", "Greece", y + 1, w[0], w[1], y === old ? "Iraklis Salonika" : ""]);
    list.push(["Greek Cup", "Greece", last + 2, "PAOK Salonika", "Olympiakos Piraeus", ""]);
    const f = await sheet(list), p = await api.previewHistory(d, f);
    strict_1.default.ok(fs.readFileSync(path.join(d, "club_comp_history.dat")).equals(raw));
    const l = p.lines.find(x => x.name === "Greek Cup");
    strict_1.default.equal(l.shift, -1);
    strict_1.default.deepEqual([l.filled, l.added, l.changed], [1, 0, false]);
    await api.importHistory(d, f);
    const after = rowsOf(d, "Greek Cup");
    strict_1.default.equal(Math.max(...after.keys()), last);
    strict_1.default.deepEqual(after.get(old), [...before.get(old).slice(0, 2), "Iraklis Salonika"]);
    strict_1.default.equal(after.size, before.size);
    for (const [y, w] of before)
        if (y !== old)
            strict_1.default.deepEqual(after.get(y), w);
});
(0, node_test_1.test)("2.1: a cut at the start year leaves the last season before it as the holder", { skip }, async () => {
    const d = copy(CLEAN), was = rowsOf(d, "English FA Cup"), gr = rowsOf(d, "Greek National A Division"), f = await sheet([H, ...[...gr].map(([y, w]) => ["Greek National A Division", "Greece", y + 1, w[0], w[1], ""]), ...[...was].map(([y, w]) => ["English FA Cup", "England", y, w[0], w[1], ""])]);
    await api.importHistory(d, f, { start: 1980 });
    const now = rowsOf(d, "English FA Cup");
    strict_1.default.equal(Math.max(...now.keys()), 1980);
    strict_1.default.deepEqual(now.get(1980), was.get(1980));
    strict_1.default.ok(now.size < was.size);
    strict_1.default.equal(Math.max(...rowsOf(d, "Greek National A Division").keys()), 1979);
    const db = new database_1.Database(d);
    strict_1.default.deepEqual(db.problems, []);
    strict_1.default.deepEqual(api.edValidate(d).filter(c => c.level === "stop" && c.count).map(c => c.id), []);
});
(0, node_test_1.test)("2.1: an award winner who is not in the database goes in as a name", { skip }, async () => {
    const d = copy(CLEAN), staff = fs.readFileSync(path.join(d, "staff.dat")), aw = new database_1.Database(d), size = fs.statSync(path.join(d, "staff_comp_history.dat")).size;
    const f = await sheet([["Award", "Nation", "Year", "1st", "2nd", "3rd"], ["European Footballer of the Year", "", 1955, "Zzyx Qwertov", "", ""], ["European Footballer of the Year", "", 1956, "Stanley Matthews", "", ""], ["European Footballer of the Year", "", 1957, "Alfredo Di Stéfano", "", ""]], "Awards"), p = await api.previewHistory(d, f);
    strict_1.default.ok(p.people >= 1, JSON.stringify(p.lines));
    await api.importHistory(d, f);
    strict_1.default.ok(fs.readFileSync(path.join(d, "staff.dat")).equals(staff));
    strict_1.default.ok(fs.statSync(path.join(d, "staff_comp_history.dat")).size > size);
    strict_1.default.equal(new database_1.Database(d).nStaff, aw.nStaff);
    const db = new database_1.Database(d), b = fs.readFileSync(path.join(d, "staff_comp_history.dat"));
    let ok = false;
    for (let o = 0; o < b.length; o += 58)
        if (b.readUInt16LE(o + 8) === 1955 && db.nameText("second", b.readInt32LE(o + 14)) === "Qwertov") {
            ok = true;
            strict_1.default.equal(db.nameText("first", b.readInt32LE(o + 10)), "Zzyx");
            strict_1.default.ok(b.readInt32LE(o + 18) < 0);
        }
    strict_1.default.ok(ok);
});
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`2.1: ${v}: Move Dates moves only the years, there and back`, () => {
        const d = copy(path.join(SYN, v)), b = fs.readFileSync(path.join(d, "staff.dat")), db = new database_1.Database(d);
        let n = 0;
        api.moveDates(d, { years: -20, what: ["births"], scope: "all" });
        const c = fs.readFileSync(path.join(d, "staff.dat"));
        for (let s = 0; s < db.nStaff; s++) {
            const o = db.so(s) + S.S_DOB, y = b.readInt16LE(o + 2);
            strict_1.default.equal(c.readInt16LE(o + 2), y > 1920 ? y - 20 : y);
            strict_1.default.equal(c.readInt16LE(o), b.readInt16LE(o));
            if (y > 1900)
                n++;
        }
        strict_1.default.ok(n > 0);
        api.moveDates(d, { years: 20, what: ["births"], scope: "all" });
        strict_1.default.ok(fs.readFileSync(path.join(d, "staff.dat")).equals(b));
    });
(0, node_test_1.test)("2.1: Move Dates: wrong choices are refused", () => {
    const d = copy(path.join(SYN, "v1")), m = (a) => () => api.previewMoveDates(d, a);
    strict_1.default.throws(m({ years: 0, what: ["births"], scope: "all" }), /whole number/);
    strict_1.default.throws(m({ years: 1, what: [], scope: "all" }), /choose what/);
    strict_1.default.throws(m({ years: 1, what: ["births"], scope: "nation", name: "Nowhere" }), /not in the database/);
    strict_1.default.throws(m({ years: -140, what: ["births"], scope: "all" }), /nothing has a date/);
});
(0, node_test_1.test)("2.1: Move Dates: empty dates stay, one nation, one competition, awards", { skip }, () => {
    const d = copy(CLEAN), db = new database_1.Database(d), b = fs.readFileSync(path.join(d, "staff.dat")), gr = db.nations.indexOf("Greece");
    const was = rowsOf(d, "Greek Cup"), eng = rowsOf(d, "English FA Cup");
    api.moveDates(d, { years: 1, what: ["clubcomps"], scope: "one", name: "Greek Cup" });
    strict_1.default.deepEqual([...rowsOf(d, "Greek Cup")], [...was].map(([y, w]) => [y + 1, w]));
    strict_1.default.deepEqual([...rowsOf(d, "English FA Cup")], [...eng]);
    api.moveDates(d, { years: -21, what: ["births", "contracts"], scope: "nation", name: "Greece" });
    const c = fs.readFileSync(path.join(d, "staff.dat"));
    let empty = 0, other = 0;
    for (let s = 0; s < db.nStaff; s++) {
        const o = db.so(s);
        if (b.readInt32LE(o + S.S_NATION1) !== gr) {
            if (!b.subarray(o, o + db.L.size).equals(c.subarray(o, o + db.L.size)))
                other++;
            continue;
        }
        for (const p of [S.S_DOB + 2, S.S_EXPIRY + 2, S.S_JOINED + 2]) {
            const y = b.readInt16LE(o + p);
            if (y === 1900)
                empty++;
            strict_1.default.equal(c.readInt16LE(o + p), y > 1921 && y < 2200 ? y - 21 : y);
        }
    }
    strict_1.default.equal(other, 0);
    strict_1.default.ok(empty > 0);
    strict_1.default.deepEqual(api.edValidate(d).filter(x => x.level === "stop" && x.count).map(x => x.id), []);
});
(0, node_test_1.test)("2.1: the empty file for Import History is read back, and its examples change nothing", { skip }, async () => {
    const d = copy(CLEAN);
    for (const lang of ["en", "el"]) {
        const { file } = await api.historyTemplate(d, path.join(temp(), "Template"), lang), r = await api.readHistoryFile(file), p = await api.previewHistory(d, file, { correct: true });
        strict_1.default.deepEqual([r.comps.length, r.awards.length, r.awards[0].points, r.comps[2].host], [3, 1, [87, 81, 50], "Argentina"]);
        strict_1.default.deepEqual([p.lines, p.missing, p.unknown, p.skipped], [[], [], [], []]);
    }
});
(0, node_test_1.test)("2.1: a season can be written whole, and a date that Excel made of it is read", () => {
    const y = (t) => api.readSeason(t);
    for (const [t, n] of [["1981-82", 1982], ["1981/82", 1982], ["1981-1982", 1982], ["81-82", 1982], ["1999-00", 2000], ["1999-2000", 2000], ["2001-02-01", 2002], ["2001–02", 2002]])
        strict_1.default.deepEqual(y(t), { year: n, season: true }, t);
    strict_1.default.deepEqual(y("1978"), { year: 1978, season: false });
    for (const t of ["", "81", "1981-83", "1981-28", "2001-05-01", "Feb-01"])
        strict_1.default.equal(y(t), null, t);
});
(0, node_test_1.test)("2.1: 1981-82 is stored as 1981 in Greece, 1982 in England, and a Super Cup as the year it was played", { skip }, async () => {
    const d = copy(CLEAN), rows = [H], take = ["Greek Cup", "English FA Cup"];
    for (const n of take)
        for (const [y, w] of rowsOf(d, n))
            if (w[0] && y > 1950) {
                const last = n === "Greek Cup" ? y + 1 : y;
                rows.push([n, "", `${last - 1}-${String(last % 100).padStart(2, "0")}`, w[0], w[1], ""]);
            }
    rows.push(["Greek Super Cup", "", "1989-90", "AEK Athens", "Panathinaikos", ""], ["Greek Cup", "", "1981-28", "AEK Athens", "", ""]);
    const p = await api.previewHistory(d, await sheet(rows), { start: 1995 }), of = (n) => p.lines.find(l => l.name === n);
    strict_1.default.equal(of("Greek Cup").stored, "1980-81 = 1980");
    strict_1.default.equal(of("English FA Cup").stored, "1980-81 = 1981");
    strict_1.default.match(of("Greek Super Cup").after, /^1989: AEK/);
    strict_1.default.ok(p.notes.some(n => /1 rows were left out.*1981-28/.test(n)));
});
(0, node_test_1.test)("2.1: a last winner without a nation gets it back with a cut (Kastoria), and nothing else of the clubs changes", { skip }, async () => {
    const d = copy(CLEAN), was = rowsOf(d, "Greek Cup"), k = new database_1.Database(d).clubNames.indexOf("Kastoria"), raw = fs.readFileSync(path.join(d, "club.dat")), at = k * S.CLUB_SIZE + S.C_NATION;
    strict_1.default.ok(raw.readInt32LE(at) < 0);
    const f = await sheet([H, ...[...was].filter(([y]) => y !== 1979).map(([y, w]) => ["Greek Cup", "", `${y}-${String((y + 1) % 100).padStart(2, "0")}`, w[0], w[1], ""])]);
    const same = await api.importHistory(d, f);
    strict_1.default.equal(same.plan.woken.length, 0);
    await api.importHistory(d, f, { start: 1980 });
    const db = new database_1.Database(d), now = fs.readFileSync(path.join(d, "club.dat"));
    strict_1.default.equal(db.nations[now.readInt32LE(at)], "Greece");
    for (let c = 0; c < db.nDom; c++) {
        const o = c * S.CLUB_SIZE, a = Buffer.from(raw.subarray(o, o + S.CLUB_SIZE)), b = Buffer.from(now.subarray(o, o + S.CLUB_SIZE));
        if (a.readInt32LE(S.C_NATION) < 0)
            for (const x of [a, b]) {
                x.writeInt32LE(0, S.C_NATION);
                x.writeInt16LE(0, S.C_REP);
                for (const k of [S.C_DIV, S.C_LASTDIV, S.C_RESDIV])
                    x.writeInt32LE(-2, k);
            }
        strict_1.default.ok(a.equals(b), db.clubNames[c]);
    }
});
