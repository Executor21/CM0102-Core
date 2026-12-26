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
// 2.4: links past the end of a table, links to the wrong record, and their fix (db/linkcheck.ts).
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const database_1 = require("../../src/db/database");
const S = __importStar(require("../../src/db/schema"));
const linkcheck_1 = require("../../src/db/linkcheck");
const validate_1 = require("../../src/db/validate");
const checkreport_1 = require("../../src/db/checkreport");
const tableio_1 = require("../../src/db/tableio");
const CLEAN = process.env.CM_CLEAN_DATA || "", skip = !(CLEAN && fs.existsSync(path.join(CLEAN, "index.dat")));
function copy(src) { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmlk-")); for (const f of fs.readdirSync(src))
    if (/\.(dat|cfg)$/i.test(f))
        fs.copyFileSync(path.join(src, f), path.join(d, f)); return d; }
const edit = (d, f, fn) => { const p = path.join(d, f), b = fs.readFileSync(p); fs.writeFileSync(p, fn(b) ?? b); };
const of = (d, id) => (0, linkcheck_1.linkChecks)(new database_1.Database(d)).find(c => c.id === id);
(0, node_test_1.test)("2.4: the list of links is the one of the schema, for every table", () => {
    const s = JSON.parse(fs.readFileSync(path.join(process.cwd(), "schema/schema.json"), "utf8"));
    const name = { club_comp: "comp" };
    const want = (rec) => s.records[rec].fields.filter((f) => f.target).flatMap((f) => Array.from({ length: f.count }, (_, k) => `${f.offset + 4 * k} ${name[f.target] ?? f.target}`)).sort();
    const have = (pl) => pl.map(p => `${p.at} ${p.target}`).sort();
    const seen = new Set();
    for (const t of Object.values(s.tables))
        for (const id of t.database?.table_ids ?? []) {
            const p = linkcheck_1.FILE_PLACES.find(x => x.tid === id), w = want(t.database.record);
            if (!p) {
                if (![6, 9, 22].includes(id))
                    strict_1.default.equal(w.length, 0, `table ${id} has links and is not checked`);
                continue;
            }
            seen.add(id);
            strict_1.default.equal(p.size, s.records[t.database.record].size);
            strict_1.default.deepEqual(have(p.places), w, p.file);
        }
    strict_1.default.equal(seen.size, linkcheck_1.FILE_PLACES.length);
    strict_1.default.deepEqual(have((0, linkcheck_1.staffPlaces)("v1")), want("staff_file"));
    strict_1.default.deepEqual(have(linkcheck_1.PREFS_PLACES), want("preferences"));
    strict_1.default.deepEqual(have(linkcheck_1.NP_PLACES), want("non_player"));
});
for (const lay of ["v1", "v2"])
    (0, node_test_1.test)(`2.4: links past the end are found at their exact place and cleared (${lay})`, () => {
        const d = copy(path.join(process.cwd(), "testdata", lay)), db0 = new database_1.Database(d), sz = db0.L.size, n = db0.nStaff;
        const before = new Map((0, linkcheck_1.linkChecks)(db0).map(c => [c.id, c.findings.length]));
        edit(d, "club.dat", b => { b.writeInt32LE(n + 90, S.C_FAVSTAFF); }); // the game ignores it
        edit(d, "staff.dat", b => { b.writeInt32LE(99999, sz + S.S_NATION2); b.writeInt32LE(99999, 2 * sz + S.S_NATION1); }); // the game follows them
        const none = of(d, "links_none"), kept = of(d, "links_kept");
        strict_1.default.equal(none.findings.length, before.get("links_none") + 1);
        const f = none.findings.find(x => x.field === "club.favourite_staff");
        strict_1.default.deepEqual([f.file, f.row, f.offset, f.value, f.limit, f.effect], ["club.dat", 0, S.C_FAVSTAFF, n + 90, n, "none"]);
        strict_1.default.deepEqual(kept.findings.filter(x => x.value === 99999).map(x => [x.field, x.offset, x.fixable]), [["person.nation", 2 * sz + S.S_NATION1, false], ["person.second_nation", sz + S.S_NATION2, true]]);
        const r = (0, validate_1.edValidateFix)(d, ["links_none", "links_kept"]);
        strict_1.default.ok(r.backup);
        strict_1.default.equal(of(d, "links_none").findings.length, 0);
        strict_1.default.deepEqual(of(d, "links_kept").findings.map(x => x.field), ["person.nation"], "a person keeps the nation to be chosen by hand");
        strict_1.default.equal(fs.readFileSync(path.join(d, "club.dat")).readInt32LE(S.C_FAVSTAFF), -1);
        // nothing else in the file changed
        const was = fs.readFileSync(path.join(r.backup, "club.dat")), now = fs.readFileSync(path.join(d, "club.dat"));
        let diff = 0;
        for (let i = 0; i < was.length; i++)
            if (was[i] !== now[i] && (i < S.C_FAVSTAFF || i > S.C_FAVSTAFF + 3))
                diff++;
        if (!before.get("links_none"))
            strict_1.default.equal(diff, 0);
    });
(0, node_test_1.test)("2.4: a person whose player data does not exist does not break the check, and the fix clears it", () => {
    const d = copy(path.join(process.cwd(), "testdata", "v2")), db = new database_1.Database(d);
    edit(d, "staff.dat", b => { b.writeInt32LE(db.nPl + 5, db.L.pl_ptr); });
    const c = (0, validate_1.edValidate)(d);
    strict_1.default.equal(c.find(x => x.id === "links_box").count, 1);
    strict_1.default.equal(c.find(x => x.id === "links_box").level, "stop");
    strict_1.default.ok(!c.some(x => x.id === "derived"));
    const r = (0, validate_1.edValidateFix)(d, ["links_box"]);
    strict_1.default.equal(r.checks.find(x => x.id === "links_box").count, 0);
    strict_1.default.ok(r.checks.some(x => x.id === "derived"));
});
(0, node_test_1.test)("2.4: links that moved together are recognised, scattered wrong ones and small tables are not", () => {
    // 400 cities, each nation has every 7th one; two referees in each city; city 100 and city 250 were deleted without moving the links
    const nation = (c) => c % 7, right = Array.from({ length: 800 }, (_, i) => i >> 1);
    const after = right.map(c => c), cities = right.length / 2, table = Array.from({ length: cities }, (_, c) => nation(c)).filter((_, c) => c !== 100 && c !== 250);
    const fits = (i, id) => id < table.length ? table[id] === nation(right[i]) : null;
    const s = (0, linkcheck_1.findShift)(after, fits);
    strict_1.default.equal(s.steps, 2);
    strict_1.default.ok(s.from >= 100 && s.from <= 102);
    strict_1.default.ok(s.fitBack / s.compared > 0.97 && s.fitNow < 20);
    strict_1.default.equal((0, linkcheck_1.findShift)(right, (i, id) => nation(id) === nation(right[i])), null);
    strict_1.default.equal((0, linkcheck_1.findShift)(right, (i, id) => i % 5 !== 0 && nation(id) === nation(right[i])), null);
    strict_1.default.equal((0, linkcheck_1.findShift)(right.slice(0, 6), (i, id) => id === right[i] - 1), null);
});
(0, node_test_1.test)("2.4: the original database has only the left-overs that we know", { skip }, () => {
    const c = (0, linkcheck_1.linkChecks)(new database_1.Database(CLEAN));
    strict_1.default.deepEqual(c.filter(x => x.findings.length || x.shifts?.length).map(x => [x.id, x.findings.length]), [["links_np", 329]]);
});
(0, node_test_1.test)("2.4: a city deleted without its referees (Builder 2.9) is recognised, one that moved them is not", { skip }, () => {
    const CI = 56, OF = 43, id = 1500, run = (moveReferees) => {
        const d = copy(CLEAN), db = new database_1.Database(d), e = db.byTid.get(21);
        const m = (v) => v > id ? v - 1 : v;
        edit(d, "city.dat", b => Buffer.concat([b.subarray(0, id * CI), b.subarray((id + 1) * CI)]));
        edit(d, "stadium.dat", b => { for (let i = 56; i < b.length; i += 78)
            b.writeInt32LE(m(b.readInt32LE(i)), i); });
        edit(d, "index.dat", b => { b.writeInt32LE(e.count - 1, 8 + e.pos * 67 + 55); });
        if (moveReferees)
            edit(d, "officials.dat", b => { for (let i = 26; i < b.length; i += OF)
                b.writeInt32LE(m(b.readInt32LE(i)), i); });
        return of(d, "links_shifted").shifts;
    };
    const s = run(false);
    strict_1.default.equal(s.length, 1);
    strict_1.default.equal(s[0].field, "official.city");
    strict_1.default.equal(s[0].steps, 1);
    strict_1.default.ok(Math.abs(s[0].from - id) < 300, String(s[0].from));
    strict_1.default.deepEqual(run(true), []);
});
(0, node_test_1.test)("2.4: award lines written over the end of the line before are found, and only their third place is cleared", { skip }, () => {
    const d = copy(CLEAN);
    edit(d, "staff_comp_history.dat", b => { b.writeInt32LE(b.readInt16LE(10 * 58 + 38), 10 * 58 + 38); b.copy(b, 10 * 58 + 40, 11 * 58, 11 * 58 + 18); });
    const f = of(d, "links_awards_third").findings;
    strict_1.default.deepEqual(f.map(x => x.row), [10]);
    const b0 = fs.readFileSync(path.join(d, "staff_comp_history.dat"));
    (0, validate_1.edValidateFix)(d, ["links_awards_third"]);
    const b1 = fs.readFileSync(path.join(d, "staff_comp_history.dat"));
    strict_1.default.equal(b1.readInt32LE(10 * 58 + 38), b0.readInt16LE(10 * 58 + 38));
    strict_1.default.deepEqual([0, 4, 8, 12].map(k => b1.readInt32LE(10 * 58 + 42 + k)), [-1, -1, -1, 0]);
    strict_1.default.ok(b1.subarray(0, 10 * 58 + 38).equals(b0.subarray(0, 10 * 58 + 38)) && b1.subarray(11 * 58).equals(b0.subarray(11 * 58)));
});
(0, node_test_1.test)("2.4: the report has one line for each finding, with its place", async () => {
    const d = copy(path.join(process.cwd(), "testdata", "v2"));
    edit(d, "club.dat", b => { b.writeInt32LE(77777, S.C_FAVSTAFF); });
    const c = (0, validate_1.edValidate)(d), f = path.join(d, "report.csv"), n = await (0, checkreport_1.edCheckReport)(c, f, { columns: { finding: "Εύρημα" }, checks: { links_none: { title: "Τίτλος" } } });
    strict_1.default.equal(n, c.reduce((a, x) => a + x.items.filter(Boolean).length, 0));
    const { rows } = await (0, tableio_1.readTable)(f);
    strict_1.default.equal(rows.length, n);
    const r = rows.find((x) => x.value === "77777");
    strict_1.default.equal(r.check, "Τίτλος");
    strict_1.default.equal(r.file, "club.dat");
    strict_1.default.equal(r.file_offset, String(S.C_FAVSTAFF));
    strict_1.default.equal(r.confidence, "STRONGLY SUPPORTED");
    strict_1.default.match(r["Εύρημα"] ?? r["εύρημα"], /favourite staff: 77777/);
});
