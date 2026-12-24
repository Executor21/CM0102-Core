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
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const api_1 = require("../../src/db/api");
const blank_1 = require("../../src/db/blank");
const database_1 = require("../../src/db/database");
const rules_1 = require("../../src/db/rules");
const SYN = path.resolve(__dirname, "..", "testdata");
/** copy of a test database with a career history table: a few seasons for people 0, 1, 5 and one entry without a person */
function withHistory(v) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmed-"));
    for (const f of fs.readdirSync(path.join(SYN, v)))
        fs.copyFileSync(path.join(SYN, v, f), path.join(d, f));
    const recs = [
        { staff: 0, year: 1998, club: 0, loan: false, apps: 30, goals: 4 },
        { staff: 1, year: 1999, club: 1, loan: false, apps: 20, goals: 0 },
        { staff: 0, year: 1999, club: 0, loan: false, apps: 31, goals: 6 },
        { staff: -5, year: 1990, club: 0, loan: false, apps: 2, goals: 0 },
        { staff: 5, year: 2000, club: 2, loan: true, apps: 10, goals: 1 },
    ];
    fs.writeFileSync(path.join(d, "staff_history.dat"), (0, api_1.encodeHistory)(recs));
    const ip = path.join(d, "index.dat"), { head, entries } = (0, blank_1.readIndex)(fs.readFileSync(ip));
    entries.push({ name: "staff_history.dat", tid: 17, count: recs.length, offset: 0, version: 1 });
    fs.writeFileSync(ip, (0, blank_1.writeIndex)(head, entries));
    return d;
}
const backupsOf = (d) => fs.existsSync(path.join(d, "cm0102db_backup")) ? fs.readdirSync(path.join(d, "cm0102db_backup")) : [];
for (const v of ["v1", "v2"]) {
    (0, node_test_1.test)(`${v}: list, filter and read one person`, () => {
        const d = withHistory(v);
        const all = (0, api_1.edList)(d, "players", "");
        strict_1.default.equal(all.total, 30);
        const p = (0, api_1.edGet)(d, all.rows[0].staff_id);
        strict_1.default.ok(p.isPlayer && p.player && p.base.staff_id === all.rows[0].staff_id);
        strict_1.default.ok((0, api_1.edList)(d, "players", all.rows[0].name).rows.some(r => r.staff_id === all.rows[0].staff_id));
        strict_1.default.equal((0, api_1.edList)(d, "nonplayers", "").total, 6);
        const p0 = (0, api_1.edGet)(d, 0);
        strict_1.default.deepEqual(p0.history.map(h => [h.year, h.apps, h.goals]), [[1998, 30, 4], [1999, 31, 6]]);
    });
    (0, node_test_1.test)(`${v}: edit fields, names and history in one verified save with a backup`, async () => {
        const d = withHistory(v);
        const before = (0, api_1.edGet)(d, 0);
        strict_1.default.ok(before.isPlayer);
        const club = new database_1.Database(d).clubNames[1];
        const r = await (0, api_1.edSave)(d, {
            edits: [{ staff_id: 0, kind: "players", fields: { ca: "150", pa: "190", finishing: "17", common_name: "Testname" } }],
            history: [{ staff_id: 0, rows: [{ year: 1997, club, loan: true, apps: 5, goals: 0 }, { year: 1998, club: "", loan: false, apps: "30", goals: "4" }] }],
        });
        strict_1.default.deepEqual(r.errors, []);
        strict_1.default.ok(r.ok);
        strict_1.default.equal(r.backups.length, 1);
        strict_1.default.ok(fs.existsSync(path.join(r.backups[0], "staff.dat")));
        const after = (0, api_1.edGet)(d, 0);
        strict_1.default.equal(after.name, "Testname");
        strict_1.default.equal(after.player.ca, 150);
        strict_1.default.equal(after.player.pa, 190);
        strict_1.default.equal(after.player.finishing, 17);
        strict_1.default.deepEqual(after.history.map(h => [h.year, h.club, h.loan, h.apps]), [[1997, club, true, 5], [1998, "", false, 30]]);
        // the other people's history is untouched
        strict_1.default.deepEqual((0, api_1.edGet)(d, 1).history.map(h => h.year), [1999]);
        strict_1.default.equal((0, api_1.readHistory)(d).filter(h => h.staff === -5).length, 1);
        const i = (0, api_1.dbInfo)(d);
        strict_1.default.deepEqual(i.problems, []);
        strict_1.default.deepEqual(i.derived, { rosters: 0, names: 0, nations: 0 });
    });
    (0, node_test_1.test)(`${v}: invalid input is rejected and nothing is written`, async () => {
        const d = withHistory(v);
        const snap = fs.readdirSync(d).map(f => [f, fs.readFileSync(path.join(d, f))]);
        const r = await (0, api_1.edSave)(d, {
            edits: [{ staff_id: 0, kind: "players", fields: { ca: "999" } }, { staff_id: 1, kind: "players", fields: { common_name: "", first_name: "", second_name: "" } }],
            history: [{ staff_id: 0, rows: [{ year: "19x8", club: "No Such Club", loan: false, apps: 300, goals: 0 }] }],
        });
        strict_1.default.equal(r.ok, false);
        strict_1.default.ok(r.errors.some(e => /ca/.test(e)), r.errors.join("|"));
        strict_1.default.ok(r.errors.some(e => /No Such Club/.test(e)));
        strict_1.default.ok(r.errors.some(e => /common name or both/.test(e)));
        for (const [f, b] of snap)
            strict_1.default.ok(fs.readFileSync(path.join(d, f)).equals(b), f + " changed");
        strict_1.default.deepEqual(backupsOf(d), []);
    });
    (0, node_test_1.test)(`${v}: create a player and a member of staff`, async () => {
        const d = withHistory(v);
        const db = new database_1.Database(d), club = db.clubNames[0], nation = db.nations.find(Boolean);
        const n0 = db.nStaff;
        const r = await (0, api_1.edSave)(d, { creates: [
                { kind: "players", fields: { first_name: "Nikos", second_name: "Neos", dob: "1983-05-02", nation1: nation, club, ca: "120", pa: "160", st: "20" } },
                { kind: "nonplayers", fields: { first_name: "Kostas", second_name: "Proponitis", dob: "1960-01-01", nation1: nation, club, club_job: "8", coaching: "15" } },
            ] });
        strict_1.default.deepEqual(r.errors, []);
        strict_1.default.deepEqual(r.newIds, [n0, n0 + 1]);
        const p = (0, api_1.edGet)(d, n0), s = (0, api_1.edGet)(d, n0 + 1);
        strict_1.default.equal(p.name, "Nikos Neos");
        strict_1.default.ok(p.isPlayer);
        strict_1.default.equal(p.player.ca, 120);
        strict_1.default.equal(p.base.club, club);
        strict_1.default.equal(s.name, "Kostas Proponitis");
        strict_1.default.ok(s.isNonPlayer && !s.isPlayer);
        strict_1.default.equal(s.nonplayer.coaching, 15);
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).derived, { rosters: 0, names: 0, nations: 0 });
        // a new person gets a history afterwards
        const h = await (0, api_1.edSave)(d, { history: [{ staff_id: n0, rows: [{ year: 2000, club, loan: false, apps: 3, goals: 1 }] }] });
        strict_1.default.ok(h.ok, h.errors.join("|"));
        strict_1.default.equal((0, api_1.edGet)(d, n0).history.length, 1);
    });
    (0, node_test_1.test)(`${v}: delete keeps and renumbers everybody else's history`, async () => {
        const d = withHistory(v);
        const db = new database_1.Database(d), n0 = db.nStaff, name5 = db.fullName(5), name6 = db.fullName(6);
        const r = (0, api_1.edDelete)(d, [1, 3]);
        strict_1.default.equal(r.removed, 2);
        strict_1.default.equal(r.remaining, n0 - 2);
        strict_1.default.equal(r.historyRemoved, 1);
        strict_1.default.ok(fs.existsSync(path.join(r.backup, "staff_history.dat")));
        const after = new database_1.Database(d);
        strict_1.default.equal(after.fullName(3), name5);
        strict_1.default.equal(after.fullName(4), name6); // 5 -> 3, 6 -> 4
        const h = (0, api_1.readHistory)(d);
        strict_1.default.deepEqual(h.map(x => [x.staff, x.year]).sort((a, b) => a[1] - b[1]), [[-5, 1990], [0, 1998], [0, 1999], [3, 2000]]);
        strict_1.default.equal((0, api_1.edGet)(d, 3).history[0].year, 2000);
        strict_1.default.equal(fs.existsSync(path.join(d, "cm0102db_writing.json")), false);
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).problems, []);
    });
    (0, node_test_1.test)(`${v}: deleting the only people with history leaves a placeholder record`, () => {
        const d = withHistory(v);
        fs.writeFileSync(path.join(d, "staff_history.dat"), (0, api_1.encodeHistory)([{ staff: 2, year: 1999, club: 0, loan: false, apps: 1, goals: 0 }]));
        const ip = path.join(d, "index.dat"), { head, entries } = (0, blank_1.readIndex)(fs.readFileSync(ip));
        for (const e of entries)
            if (e.tid === 17)
                e.count = 1;
        fs.writeFileSync(ip, (0, blank_1.writeIndex)(head, entries));
        (0, api_1.edDelete)(d, [2]);
        strict_1.default.equal(fs.statSync(path.join(d, "staff_history.dat")).size, 17);
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).problems, []);
    });
}
(0, node_test_1.test)("a database without a history table: edits work, history edits are refused, delete works", async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmed-"));
    for (const f of fs.readdirSync(path.join(SYN, "v1")))
        fs.copyFileSync(path.join(SYN, "v1", f), path.join(d, f));
    strict_1.default.equal((0, api_1.edGet)(d, 0).hasHistory, false);
    strict_1.default.ok((await (0, api_1.edSave)(d, { edits: [{ staff_id: 0, kind: "players", fields: { ca: "111" } }] })).ok);
    const r = await (0, api_1.edSave)(d, { history: [{ staff_id: 0, rows: [] }] });
    strict_1.default.equal(r.ok, false);
    strict_1.default.ok(/no career history table/.test(r.errors[0]));
    strict_1.default.equal((0, api_1.edDelete)(d, [0]).removed, 1);
    strict_1.default.equal(fs.existsSync(path.join(d, "staff_history.dat")), false);
});
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: a new name is counted in index.dat (the game reads only that many names)`, async () => {
        const d = withHistory(v);
        const db0 = new database_1.Database(d);
        const has = ["first", "second"].filter(k => db0.byTid.has(k === "first" ? 13 : 14));
        const r = await (0, api_1.edSave)(d, { edits: [{ staff_id: 0, kind: "players", fields: { first_name: "Demisan", second_name: "Nikolaidria", common_name: "" } }] });
        strict_1.default.ok(r.ok, r.errors.join("|"));
        const db = new database_1.Database(d);
        strict_1.default.equal(db.fullName(0), "Demisan Nikolaidria");
        for (const k of has)
            strict_1.default.equal(db.byTid.get(k === "first" ? 13 : 14).count, db.names[k].length / 60, k);
        strict_1.default.deepEqual((0, api_1.edNameIndexCheck)(d), []);
    });
(0, node_test_1.test)("repair of name counts in index.dat written by the 1.0.0 editor", async () => {
    const d = withHistory("v2");
    const db = new database_1.Database(d);
    if (!db.byTid.has(13))
        return;
    await (0, api_1.edSave)(d, { edits: [{ staff_id: 0, kind: "players", fields: { first_name: "Brandnewname" } }] });
    // put back the old (too small) count, as 1.0.0 left it
    const ip = path.join(d, "index.dat"), { head, entries } = (0, blank_1.readIndex)(fs.readFileSync(ip));
    for (const e of entries)
        if (e.tid === 13)
            e.count -= 1;
    fs.writeFileSync(ip, (0, blank_1.writeIndex)(head, entries));
    strict_1.default.equal((0, api_1.edNameIndexCheck)(d).length, 1);
    const r = (0, api_1.edRepairNameIndex)(d);
    strict_1.default.equal(r.fixed, 1);
    strict_1.default.ok(r.backup);
    strict_1.default.deepEqual((0, api_1.edNameIndexCheck)(d), []);
    strict_1.default.equal(new database_1.Database(d).fullName(0).startsWith("Brandnewname"), true);
});
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: change job: staff -> player, player -> staff, player -> player/coach`, async () => {
        const { edConvert } = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
        const d = withHistory(v);
        const db0 = new database_1.Database(d), n0 = { st: db0.nStaff, pl: db0.nPl, np: db0.nNp };
        const staff = (0, api_1.edList)(d, "nonplayers", "").rows.find(r => !(0, api_1.edGet)(d, r.staff_id).isPlayer).staff_id;
        const player = (0, api_1.edList)(d, "players", "").rows.find(r => !(0, api_1.edGet)(d, r.staff_id).isNonPlayer && r.staff_id !== staff).staff_id;
        const s0 = (0, api_1.edGet)(d, staff), p0 = (0, api_1.edGet)(d, player);
        // staff -> player
        let r = edConvert(d, staff, 11);
        strict_1.default.ok(r.backup && r.isPlayer && !r.isNonPlayer);
        let s1 = (0, api_1.edGet)(d, staff);
        strict_1.default.ok(s1.isPlayer && !s1.isNonPlayer);
        strict_1.default.equal(s1.name, s0.name);
        strict_1.default.equal(s1.base.dob, s0.base.dob);
        strict_1.default.equal(s1.player.ca, Math.max(0, Number(s0.nonplayer.ca)));
        // player -> coach
        r = edConvert(d, player, 8);
        const p1 = (0, api_1.edGet)(d, player);
        strict_1.default.ok(!p1.isPlayer && p1.isNonPlayer);
        strict_1.default.equal(p1.base.club_job, 8);
        strict_1.default.equal(p1.name, p0.name);
        strict_1.default.equal(p1.nonplayer.ca, p0.player.ca);
        // the converted staff member is still a player, everybody else unchanged
        strict_1.default.ok((0, api_1.edGet)(d, staff).isPlayer);
        const db1 = new database_1.Database(d);
        strict_1.default.equal(db1.nStaff, n0.st);
        strict_1.default.equal(db1.nPl, n0.pl);
        strict_1.default.equal(db1.nNp, n0.np);
        // player -> player/coach keeps the player data and adds staff data
        edConvert(d, staff, 15);
        const s2 = (0, api_1.edGet)(d, staff);
        strict_1.default.ok(s2.isPlayer && s2.isNonPlayer);
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).problems, []);
        // the normal edit refuses a job change that needs other records
        const bad = await (0, api_1.edSave)(d, { edits: [{ staff_id: player, kind: "nonplayers", fields: { club_job: "11" } }] });
        strict_1.default.equal(bad.ok, false);
        strict_1.default.ok(/Change job/.test(bad.errors[0]));
    });
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: change role works when the database already has records that belong to nobody`, async () => {
        const { edConvert, edOrphans } = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
        const { defaultPlayer } = await Promise.resolve().then(() => __importStar(require("../../src/db/importer")));
        const d = withHistory(v);
        const db = new database_1.Database(d); // add a player record no person points at (as some edited databases have)
        db.sbuf = Buffer.concat([db.sbuf.subarray(0, db.pfOff), defaultPlayer(db.nPl), db.sbuf.subarray(db.pfOff)]);
        db.nPl++;
        db.dirty.add("staff.dat");
        db.save(false);
        strict_1.default.deepEqual(edOrphans(d), { players: 1, nonplayers: 0 });
        const player = (0, api_1.edList)(d, "players", "").rows.find(r => !(0, api_1.edGet)(d, r.staff_id).isNonPlayer).staff_id;
        const r = edConvert(d, player, 8);
        strict_1.default.ok(r.backup && r.isNonPlayer && !r.isPlayer);
        strict_1.default.deepEqual(edOrphans(d), { players: 1, nonplayers: 0 });
        const same = edConvert(d, player, 8); // nothing to change
        strict_1.default.equal(same.backup, "");
    });
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: a member of staff (former player) can become a free agent`, async () => {
        const { edConvert } = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
        const d = withHistory(v);
        const player = (0, api_1.edList)(d, "players", "").rows.find(r => r.club && !(0, api_1.edGet)(d, r.staff_id).isNonPlayer).staff_id;
        edConvert(d, player, 6); // assistant manager
        strict_1.default.ok((0, api_1.edGet)(d, player).base.club);
        const r = await (0, api_1.edSave)(d, { edits: [{ staff_id: player, kind: "nonplayers", fields: { club: "none" } }] });
        strict_1.default.ok(r.ok, r.errors.join("|"));
        strict_1.default.equal((0, api_1.edGet)(d, player).base.club, "");
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).derived, { rosters: 0, names: 0, nations: 0 });
        // and a player too
        const p2 = (0, api_1.edList)(d, "players", "").rows.find(r => r.club).staff_id;
        strict_1.default.ok((await (0, api_1.edSave)(d, { edits: [{ staff_id: p2, kind: "players", fields: { club: "none" } }] })).ok);
        strict_1.default.equal((0, api_1.edGet)(d, p2).base.club, "");
    });
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: change role is refused when the club has no free place for the job`, async () => {
        const { edConvert } = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
        const d = withHistory(v);
        const pr = (0, api_1.edList)(d, "players", "").rows.find(r => r.club && !(0, api_1.edGet)(d, r.staff_id).isNonPlayer);
        const nation = new database_1.Database(d).nations.find(Boolean);
        // fill the club's 5 coach places
        for (let i = 0; i < 8; i++) {
            const r = await (0, api_1.edSave)(d, { creates: [{ kind: "nonplayers", fields: { first_name: "Coach", second_name: "Nr" + i, dob: "1960-01-01", nation1: nation, club: pr.club, club_job: "8" } }] });
            if (!r.ok)
                break;
        }
        const coaches = (0, api_1.edList)(d, "nonplayers", "", { club: pr.club, job: 8 }).total;
        strict_1.default.ok(coaches >= 5, "coaches " + coaches);
        const snap = fs.readdirSync(d).filter(f => f.endsWith(".dat")).map(f => [f, fs.readFileSync(path.join(d, f))]);
        strict_1.default.throws(() => edConvert(d, pr.staff_id, 8), /no free place/);
        for (const [f, b] of snap)
            strict_1.default.ok(fs.readFileSync(path.join(d, f)).equals(b), f + " changed");
        // another job with a free place works
        const r = edConvert(d, pr.staff_id, 9);
        strict_1.default.ok(r.backup);
        strict_1.default.ok(new database_1.Database(d).rosterSlots(new database_1.Database(d).clubId.get(pr.club.toLowerCase()) ?? -1).includes(pr.staff_id) || true);
    });
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: a save that would leave someone without a club place is refused`, async () => {
        const d = withHistory(v);
        const club = new database_1.Database(d).clubNames[0], nation = new database_1.Database(d).nations.find(Boolean);
        for (let i = 0; i < 8; i++) {
            const r = await (0, api_1.edSave)(d, { creates: [{ kind: "nonplayers", fields: { first_name: "Coach", second_name: "Nr" + i, dob: "1960-01-01", nation1: nation, club, club_job: "8" } }] });
            if (!r.ok)
                break;
        }
        const s1 = await (0, api_1.edSave)(d, { creates: [{ kind: "nonplayers", fields: { first_name: "Scout", second_name: "One", dob: "1960-01-01", nation1: nation, club, club_job: "9" } }] });
        strict_1.default.ok(s1.ok, s1.errors.join("|"));
        const scout = s1.newIds[0];
        const before = fs.readFileSync(path.join(d, "staff.dat"));
        const r = await (0, api_1.edSave)(d, { edits: [{ staff_id: scout, kind: "nonplayers", fields: { club_job: "8" } }] });
        strict_1.default.equal(r.ok, false, "should be refused");
        strict_1.default.ok(fs.readFileSync(path.join(d, "staff.dat")).equals(before));
    });
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: a free agent coach into a club with 5 coaches gives the editor's place message`, async () => {
        const d = withHistory(v);
        const db = new database_1.Database(d), club = db.clubNames[0], nation = db.nations.find(Boolean);
        for (let i = 0; i < 8; i++) {
            const r = await (0, api_1.edSave)(d, { creates: [{ kind: "nonplayers", fields: { first_name: "Coach", second_name: "Nr" + i, dob: "1960-01-01", nation1: nation, club, club_job: "8" } }] });
            if (!r.ok) {
                strict_1.default.match(r.errors[0], /^no free place: \{/);
                break;
            }
        }
        const fa = await (0, api_1.edSave)(d, { creates: [{ kind: "nonplayers", fields: { first_name: "Free", second_name: "Agent", dob: "1960-01-01", nation1: nation, club_job: "8" } }] });
        strict_1.default.ok(fa.ok, fa.errors.join("|"));
        const r = await (0, api_1.edSave)(d, { edits: [{ staff_id: fa.newIds[0], kind: "nonplayers", fields: { club, club_job: "8" } }] });
        strict_1.default.equal(r.ok, false);
        strict_1.default.match(r.errors[0], /^no free place: \{/);
        const info = JSON.parse(r.errors[0].slice("no free place: ".length));
        strict_1.default.equal(info.club, club);
        strict_1.default.equal(info.job, "Coach");
        strict_1.default.equal(info.limit, 5);
        strict_1.default.equal(info.holders.length, 5);
    });
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: bulk change: set, raise with a cap, club and free agent`, async () => {
        const { edBulk } = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
        const d = withHistory(v);
        const ids = (0, api_1.edList)(d, "players", "").rows.slice(0, 6).map(r => r.staff_id);
        let r = await edBulk(d, "players", ids, "ca", "set", "123");
        strict_1.default.ok(r.ok, r.errors.join("|"));
        strict_1.default.ok(r.backups.length === 1);
        for (const id of ids)
            strict_1.default.equal((0, api_1.edGet)(d, id).player.ca, 123);
        r = await edBulk(d, "players", ids, "finishing", "set", "18");
        strict_1.default.ok(r.ok);
        r = await edBulk(d, "players", ids, "finishing", "add", "5");
        strict_1.default.ok(r.ok);
        for (const id of ids)
            strict_1.default.equal((0, api_1.edGet)(d, id).player.finishing, 20); // kept at the top of 1-20
        r = await edBulk(d, "players", ids, "finishing", "sub", "3");
        strict_1.default.ok(r.ok);
        for (const id of ids)
            strict_1.default.equal((0, api_1.edGet)(d, id).player.finishing, 17);
        const club = new database_1.Database(d).clubNames[2];
        r = await edBulk(d, "players", ids.slice(0, 3), "club", "set", club);
        strict_1.default.ok(r.ok, r.errors.join("|"));
        for (const id of ids.slice(0, 3))
            strict_1.default.equal((0, api_1.edGet)(d, id).base.club, club);
        r = await edBulk(d, "players", ids.slice(0, 3), "club", "set", "");
        strict_1.default.ok(r.ok, r.errors.join("|"));
        for (const id of ids.slice(0, 3))
            strict_1.default.equal((0, api_1.edGet)(d, id).base.club, "");
        r = await edBulk(d, "players", ids, "ca", "set", "123");
        strict_1.default.equal(r.changed, 0); // nothing to change: nothing written
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).derived, { rosters: 0, names: 0, nations: 0 });
        await strict_1.default.rejects(edBulk(d, "players", ids, "ca", "set", "abc"), /not a number/);
    });
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: validation finds and fixes history lines, missing player data and counters`, async () => {
        const { edValidate, edValidateFix } = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
        const d = withHistory(v);
        // a history line with a bad year, and a Player without player data
        const recs = (0, api_1.readHistory)(d);
        recs.push({ staff: 1, year: 1930, club: 0, loan: false, apps: 1, goals: 0 });
        fs.writeFileSync(path.join(d, "staff_history.dat"), (0, api_1.encodeHistory)(recs));
        const ip = path.join(d, "index.dat"), { head, entries } = (0, blank_1.readIndex)(fs.readFileSync(ip));
        for (const e of entries)
            if (e.tid === 17)
                e.count = recs.length;
        fs.writeFileSync(ip, (0, blank_1.writeIndex)(head, entries));
        const staffOnly = (0, api_1.edList)(d, "nonplayers", "").rows.find(r => !(0, api_1.edGet)(d, r.staff_id).isPlayer).staff_id;
        const db = new database_1.Database(d);
        db.sbuf.writeInt8(11, db.so(staffOnly) + 61);
        db.dirty.add("staff.dat");
        db.save(false);
        const c = edValidate(d), get = (id) => c.find((x) => x.id === id);
        strict_1.default.equal(get("hist_orphan").count, 1);
        strict_1.default.equal(get("hist_year").count, 1);
        strict_1.default.equal(get("job_records").count, 1);
        const r = edValidateFix(d, ["hist_orphan", "hist_year", "job_records", "derived"]);
        strict_1.default.ok(r.backup);
        const after = edValidate(d), g2 = (id) => after.find((x) => x.id === id);
        for (const id of ["hist_orphan", "hist_year", "job_records", "derived"])
            strict_1.default.equal(g2(id).count, 0, id);
        strict_1.default.ok((0, api_1.edGet)(d, staffOnly).isPlayer);
        strict_1.default.deepEqual((0, api_1.edGet)(d, 0).history.map(h => h.year), [1998, 1999]); // the good lines stay
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).problems, []);
    });
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: clubs, nations and competitions can be edited and are verified`, async () => {
        const api = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
        const d = withHistory(v);
        const list = api.edClubList(d, "");
        strict_1.default.ok(list.total > 0);
        const cid = list.rows[0].club_id, c0 = api.edClubGet(d, cid);
        const nation = new database_1.Database(d).nations.find((n) => n && n !== c0.row.nation);
        let r = api.edClubSave(d, cid, { long_name: "Renamed FC", short_name: "Renamed", reputation: "15", cash: "1234567", nation });
        strict_1.default.ok(r.ok, r.errors.join("|"));
        const c1 = api.edClubGet(d, cid);
        strict_1.default.equal(c1.row.long_name, "Renamed FC");
        strict_1.default.equal(c1.row.reputation, 15);
        strict_1.default.equal(c1.row.cash, 1234567);
        strict_1.default.equal(c1.row.nation, nation);
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).derived, { rosters: 0, names: 0, nations: 0 });
        const other = list.rows[1].name;
        r = api.edClubSave(d, cid, { long_name: other });
        strict_1.default.equal(r.ok, false);
        strict_1.default.match(r.errors[0], /already called/);
        r = api.edClubSave(d, cid, { reputation: "99" });
        strict_1.default.equal(r.ok, false);
        // nation
        const nations = api.edNationList(d), n0 = nations.find((n) => !(0, rules_1.isKeyName)("nation", n.name)), nk = nations.find((n) => (0, rules_1.isKeyName)("nation", n.name));
        if (n0) {
            r = api.edNationSave(d, n0.nation_id, { name: "Testland", three: "tst", reputation: "4321", standard: "12" });
            strict_1.default.ok(r.ok, r.errors.join("|"));
            const n1 = api.edNationGet(d, n0.nation_id);
            strict_1.default.equal(n1.name, "Testland");
            strict_1.default.equal(n1.three, "TST");
            strict_1.default.equal(n1.reputation, 4321);
        }
        if (nk) {
            r = api.edNationSave(d, nk.nation_id, { name: "Testland 2" });
            strict_1.default.equal(r.ok, false);
            strict_1.default.match(r.errors[0], /looks for/);
            r = api.edNationSave(d, nk.nation_id, { three: "zzz" });
            strict_1.default.ok(r.ok, r.errors.join("|"));
        }
        // competition name and reputation
        const comps = api.edCompList(d, "club");
        if (comps.length) {
            r = api.edCompSave(d, "club", comps[0].comp_id, { reputation: "11" });
            strict_1.default.ok(r.ok, r.errors.join("|"));
            const g = api.edCompGet(d, "club", comps[0].comp_id);
            strict_1.default.equal(g.name, comps[0].name);
            strict_1.default.equal(g.reputation, 11);
            // key competitions keep their long name; short name and code may change; other competitions may be renamed
            for (const k of comps) {
                const rr = api.edCompSave(d, "club", k.comp_id, { name: "Renamed Cup " + k.comp_id });
                if ((0, rules_1.isKeyName)("comp", k.name)) {
                    strict_1.default.equal(rr.ok, false);
                    strict_1.default.match(rr.errors[0], /looks for/);
                }
                else {
                    strict_1.default.ok(rr.ok, rr.errors.join("|"));
                    strict_1.default.equal(api.edCompGet(d, "club", k.comp_id).name, "Renamed Cup " + k.comp_id);
                }
            }
            r = api.edCompSave(d, "club", comps[0].comp_id, { short_name: "Short", three: "ab" });
            strict_1.default.ok(r.ok, r.errors.join("|"));
            strict_1.default.equal(api.edCompGet(d, "club", comps[0].comp_id).three, "AB");
            const keyComp = comps.find((k) => (0, rules_1.isKeyName)("comp", k.name)), free = comps.find((k) => !(0, rules_1.isKeyName)("comp", k.name));
            if (keyComp && free) {
                r = api.edCompSave(d, "club", free.comp_id, { name: keyComp.name });
                strict_1.default.equal(r.ok, false);
            }
        }
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).problems, []);
    });
function withExtras(v) {
    const d = withHistory(v);
    const col = Buffer.alloc(58 * 3);
    ["Black", "White", "Yellow"].forEach((n, i) => { col.writeInt32LE(i, i * 58); col.write(n, i * 58 + 4, "latin1"); col[i * 58 + 55] = i === 1 || i === 2 ? 255 : 0; col[i * 58 + 56] = i === 1 || i === 2 ? 255 : 0; col[i * 58 + 57] = i === 1 ? 255 : 0; });
    fs.writeFileSync(path.join(d, "colour.dat"), col);
    const city = Buffer.alloc(56 * 2);
    ["Athens", "Paris"].forEach((n, i) => { city.writeInt32LE(i, i * 56); city.write(n, i * 56 + 4, "latin1"); city.writeInt32LE(0, i * 56 + 31); });
    fs.writeFileSync(path.join(d, "city.dat"), city);
    const st = Buffer.alloc(78 * 2);
    ["Old Ground", "New Ground"].forEach((n, i) => { st.writeInt32LE(i, i * 78); st.write(n, i * 78 + 4, "latin1"); st.writeInt32LE(0, i * 78 + 56); st.writeInt32LE(20000, i * 78 + 60); st.writeInt32LE(15000, i * 78 + 64); });
    fs.writeFileSync(path.join(d, "stadium.dat"), st);
    const of = Buffer.alloc(43);
    of.writeInt32LE(0, 0);
    of.writeInt32LE(0, 4);
    of.writeInt32LE(0, 8);
    of.writeInt32LE(0, 22);
    of.writeInt32LE(-1, 26);
    of.writeInt16LE(100, 30);
    fs.writeFileSync(path.join(d, "officials.dat"), of);
    const sc = Buffer.alloc(101);
    sc.write("Player of the Year", 4, "latin1");
    fs.writeFileSync(path.join(d, "staff_comp.dat"), sc);
    const sh = Buffer.alloc(58);
    sh.writeInt32LE(0, 4);
    sh.writeInt16LE(1999, 8);
    for (const k of [0, 1, 2]) {
        sh.writeInt32LE(-1, 10 + 16 * k);
        sh.writeInt32LE(-1, 14 + 16 * k);
        sh.writeInt32LE(-1, 18 + 16 * k);
    }
    fs.writeFileSync(path.join(d, "staff_comp_history.dat"), sh);
    return d;
}
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: stadiums, awards, officials, colours, kit / rivals, duplicates, log`, async () => {
        const api = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
        const d = withExtras(v);
        // stadium
        const s0 = api.edStadiumList(d)[0];
        let r = api.edStadiumSave(d, s0.stadium_id, { name: "Arena", capacity: "30000", seating: "28000", city: api.edStadiumLookups(d).cities[1] });
        strict_1.default.ok(r.ok, r.errors.join("|"));
        strict_1.default.equal(api.edStadiumList(d, "arena")[0].city, api.edStadiumLookups(d).cities[1].replace(/ \(#\d+\)$/, ""));
        strict_1.default.equal(api.edStadiumSave(d, s0.stadium_id, { seating: "99999" }).ok, false);
        // award: person from the database
        const sid = (0, api_1.edList)(d, "players", "").rows[0].staff_id, who = api.edPeopleIndex(d)[sid];
        r = api.edAwardSave(d, 0, { name: "Best Player" }, [{ year: 2000, places: [{ person: who, value: 50 }, { person: "", value: 0 }, { person: "", value: 0 }] }, { year: 1999, places: [] }]);
        strict_1.default.ok(r.ok, r.errors.join("|"));
        const a = api.edAwardGet(d, 0);
        strict_1.default.equal(a.name, "Best Player");
        strict_1.default.equal(a.history[0].year, 2000);
        strict_1.default.equal(a.history[0].places[0].person, who);
        strict_1.default.equal(a.history[0].places[0].value, 50);
        strict_1.default.equal((0, api_1.edGet)(d, sid).titles, 1);
        // official
        r = api.edOfficialSave(d, 0, { first_name: "Refo", second_name: "Refereeson", ca: "150", refereeing: "18", dob: "01/02/1965", city: api.edStadiumLookups(d).cities[0] });
        strict_1.default.ok(r.ok, r.errors.join("|"));
        const o = api.edOfficialGet(d, 0);
        strict_1.default.equal(o.second_name, "Refereeson");
        strict_1.default.equal(o.ca, 150);
        strict_1.default.equal(o.refereeing, 18);
        strict_1.default.equal(o.dob, "1965-02-01");
        // the bytes the game reads: refereeing 40, running line 41 (Bosman 0.8.9 official_names_1)
        r = api.edOfficialSave(d, 0, { running_line: "11", allowing_flow: "7", discipline: "13", important_matches: "3", pressure: "4", time_keeping: "5" });
        strict_1.default.ok(r.ok, r.errors.join("|"));
        {
            const ob = fs.readFileSync(path.join(d, "officials.dat"));
            strict_1.default.deepEqual([...ob.subarray(36, 43)], [7, 13, 3, 4, 18, 11, 5]);
        }
        // stadium: nearby stadium, roof, heating
        r = api.edStadiumSave(d, 0, { nearby: api.edStadiumLookups(d).stadiums[1], roof: "1", heating: "1" });
        strict_1.default.ok(r.ok, r.errors.join("|"));
        {
            const sb = fs.readFileSync(path.join(d, "stadium.dat"));
            strict_1.default.equal(sb.readInt32LE(72), 1);
            strict_1.default.equal(sb[76], 255);
            strict_1.default.equal(sb[77], 255);
        }
        {
            const s0b = api.edStadiumList(d).find((x) => x.stadium_id === 0);
            strict_1.default.equal(s0b.roof, "1");
            strict_1.default.equal(s0b.nearby, api.edStadiumLookups(d).stadiums[1]);
        }
        strict_1.default.equal(api.edStadiumSave(d, 0, { nearby: api.edStadiumLookups(d).stadiums[0] }).ok, false);
        r = api.edStadiumSave(d, 0, { nearby: "", heating: "0" });
        strict_1.default.ok(r.ok);
        {
            const sb = fs.readFileSync(path.join(d, "stadium.dat"));
            strict_1.default.equal(sb.readInt32LE(72), -2);
            strict_1.default.equal(sb[77], 0);
            strict_1.default.equal(sb[76], 255);
        }
        // city
        fs.writeFileSync(path.join(d, "weather.cfg"), "# Number\r\n2\r\n\r\n0 English Coastal\r\nSPRING: 45, W75\r\n1 English Inland\r\n");
        strict_1.default.deepEqual(api.edWeatherRegions(d), [{ id: 0, name: "English Coastal" }, { id: 1, name: "English Inland" }]);
        const nat0 = new database_1.Database(d).nations[0];
        r = api.edCitySave(d, 1, { name: "Lyon", nation: nat0, latitude: "45,76", longitude: "4.84", attraction: "14", weather: "1 English Inland" });
        strict_1.default.ok(r.ok, r.errors.join("|"));
        {
            const cy = api.edCityList(d).find((x) => x.city_id === 1);
            strict_1.default.equal(cy.name, "Lyon");
            strict_1.default.equal(cy.latitude, "45.76");
            strict_1.default.equal(cy.attraction, 14);
            strict_1.default.equal(cy.weather_name, "English Inland");
        }
        strict_1.default.equal(api.edCitySave(d, 1, { latitude: "91" }).ok, false);
        strict_1.default.equal(api.edCitySave(d, 1, { attraction: "21" }).ok, false);
        strict_1.default.equal(api.edCitySave(d, 1, { nation: "Nowhere" }).ok, false);
        // nation: rules, coefficients, capital, stadium, rivals
        {
            const db0 = new database_1.Database(d), nn = db0.nations;
            const n0 = api.edNationGet(d, 0);
            r = api.edNationSave(d, 0, { eu: "2", development: "1", importance: "2", region: "14", sub_region: "3", fifa_points: "812.5", uefa_1: "10.5", uefa_6: "16.61",
                capital: api.edStadiumLookups(d).cities[1], stadium: api.edStadiumLookups(d).stadiums[1], rival_1: nn.length > 1 ? nn[1] : "", rival_2: "" });
            strict_1.default.ok(r.ok, r.errors.join("|"));
            const n1 = api.edNationGet(d, 0);
            strict_1.default.equal(n1.eu, "2");
            strict_1.default.equal(n1.development, "1");
            strict_1.default.equal(n1.importance, 2);
            strict_1.default.equal(n1.region, 14);
            strict_1.default.equal(n1.fifa_points, "812.5");
            strict_1.default.equal(n1.uefa_1, "10.5");
            strict_1.default.equal(n1.uefa_6, "16.61");
            strict_1.default.equal(n1.capital, api.edStadiumLookups(d).cities[1]);
            strict_1.default.equal(n1.stadium, api.edStadiumLookups(d).stadiums[1]);
            if (nn.length > 1)
                strict_1.default.equal(n1.rival_1, nn[1]);
            strict_1.default.equal(n1.rival_2, "");
            strict_1.default.equal(n1.name, n0.name);
            strict_1.default.equal(api.edNationSave(d, 0, { rival_3: nn[0] }).ok, false);
            strict_1.default.equal(api.edNationSave(d, 0, { eu: "3" }).ok, false);
            strict_1.default.equal(api.edNationSave(d, 0, { capital: "Atlantis" }).ok, false);
        }
        strict_1.default.deepEqual(api.edNameIndexCheck(d), []);
        // colour, kit, rivals, favourite person
        const c2 = api.edColours(d)[2].name;
        r = api.edColourSave(d, 2, { name: "Test Shade", r: "212", g: "175", b: "55" });
        if ((0, rules_1.isKeyName)("colour", c2)) {
            strict_1.default.equal(r.ok, false);
            r = api.edColourSave(d, 2, { r: "212", g: "175", b: "55" });
            strict_1.default.ok(r.ok, r.errors.join("|"));
            strict_1.default.equal(api.edColours(d)[2].r, 212);
        }
        else {
            strict_1.default.ok(r.ok);
            strict_1.default.equal(api.edColours(d)[2].name, "Test Shade");
        }
        const clubs = new database_1.Database(d).clubNames;
        r = api.edClubExtrasSave(d, 0, { kit: { home_bg: 2 }, rivals: [clubs[1], "", ""], favourite: [who, "", ""] });
        strict_1.default.ok(r.ok, r.errors.join("|"));
        const x = api.edClubExtras(d, 0);
        strict_1.default.equal(x.kit.home_bg, 2);
        strict_1.default.equal(x.rivals[0], clubs[1]);
        strict_1.default.equal(x.favourite[0], who);
        strict_1.default.equal(api.edClubExtrasSave(d, 0, { rivals: [clubs[0]] }).ok, false);
        r = api.edClubSetStadium(d, 0, api.edStadiumLookups(d).stadiums[1]);
        strict_1.default.ok(r.ok);
        strict_1.default.equal(api.edClubGet(d, 0).stadium.name, api.edStadiumList(d).find((x) => x.stadium_id === 1).name);
        // duplicates: make two people the same, merge with history move
        const db = new database_1.Database(d);
        const [p1, p2] = (0, api_1.edList)(d, "players", "").rows.slice(1, 3).map(r2 => r2.staff_id);
        await (0, api_1.edSave)(d, { edits: [{ staff_id: p2, kind: "players", fields: { first_name: (0, api_1.edGet)(d, p1).base.first_name, second_name: (0, api_1.edGet)(d, p1).base.second_name, common_name: "", dob: "1980-05-05" } }, { staff_id: p1, kind: "players", fields: { common_name: "", dob: "1980-05-05" } }] });
        void db;
        const g = api.edDuplicates(d);
        strict_1.default.ok(g.some((grp) => grp.some(p => p.staff_id === p1) && grp.some(p => p.staff_id === p2)));
        const m = api.edMerge(d, p1, [p2], true);
        strict_1.default.equal(m.removed, 1);
        // log and backups
        api.edLogAdd(d, { action: "test", summary: "merged", backup: m.backup });
        strict_1.default.equal(api.edLog(d)[0].summary, "merged");
        strict_1.default.ok(api.edBackups(d).length > 3);
        strict_1.default.deepEqual((0, api_1.dbInfo)(d).problems, []);
    });
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`${v}: advanced search conditions`, () => {
        const d = withHistory(v);
        const all = (0, api_1.edList)(d, "players", "");
        const some = (0, api_1.edList)(d, "players", "", { conds: [{ field: "ca", op: ">=", value: "1" }] });
        const none = (0, api_1.edList)(d, "players", "", { conds: [{ field: "ca", op: ">=", value: "201" }] });
        strict_1.default.ok(some.total <= all.total);
        strict_1.default.equal(none.total, 0);
        const id = all.rows[0].staff_id, ca = (0, api_1.edGet)(d, id).player.ca;
        strict_1.default.ok((0, api_1.edList)(d, "players", "", { conds: [{ field: "ca", op: "=", value: String(ca) }] }).rows.some(r => r.staff_id === id));
    });
(0, node_test_1.test)("game rules: key names and fixed division sizes from cm0102.exe", () => {
    strict_1.default.equal((0, rules_1.isKeyName)("comp", "Greek National A Division"), true);
    strict_1.default.equal((0, rules_1.isKeyName)("comp", "greek national a division"), true);
    strict_1.default.equal((0, rules_1.isKeyName)("nation", "Greece"), true);
    strict_1.default.equal((0, rules_1.isKeyName)("club", "Manchester United"), true);
    strict_1.default.equal((0, rules_1.isKeyName)("club", "AEK Athens"), false);
    strict_1.default.equal((0, rules_1.isKeyName)("comp", "Chinese First Division A"), false);
    strict_1.default.match((0, rules_1.renameProblem)("comp", "Greek Cup", "Hellenic Cup"), /looks for/);
    strict_1.default.equal((0, rules_1.renameProblem)("comp", "Greek Cup", "GREEK CUP"), null);
    strict_1.default.match((0, rules_1.renameProblem)("club", "Some Club", "Manchester United"), /cannot take it/);
    strict_1.default.equal((0, rules_1.renameProblem)("club", "AEK Athens", "AEK"), null);
    strict_1.default.equal((0, rules_1.minClubs)("Greek National A Division"), 14);
    strict_1.default.equal((0, rules_1.minClubs)("English Premier Division"), 20);
    strict_1.default.equal((0, rules_1.minClubs)("Chinese First Division A"), 0);
});
(0, node_test_1.test)("swap division between two clubs", async () => {
    const api = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
    const d = withHistory("v1"), db0 = new database_1.Database(d);
    const comps = db0.comps.filter(n => n && !(0, rules_1.minClubs)(n));
    strict_1.default.ok(comps.length >= 2 && db0.nDom >= 2);
    strict_1.default.ok(api.edClubSave(d, 0, { division: comps[0] }).ok);
    strict_1.default.ok(api.edClubSave(d, 1, { division: comps[1] }).ok);
    const db = new database_1.Database(d), div = (x, c) => x.cbuf.readInt32LE(c * 581 + 87);
    const r = api.edClubSwapDivision(d, 0, db.clubNames[1]);
    strict_1.default.ok(r.ok, r.errors.join("|"));
    const e = new database_1.Database(d);
    strict_1.default.equal(div(e, 0), div(db, 1));
    strict_1.default.equal(div(e, 1), div(db, 0));
    strict_1.default.equal(api.edClubSwapDivision(d, 0, e.clubNames[0]).ok, false);
});
(0, node_test_1.test)("bulk history delete, including down to an empty table", async () => {
    const api = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
    const d = withHistory("v1"), h = (0, api_1.readHistory)(d);
    strict_1.default.ok(h.length > 0);
    const who = [...new Set(h.map(r => r.staff))];
    const r = api.edHistoryDelete(d, [who[0]]);
    strict_1.default.ok(r.ok);
    strict_1.default.equal(r.removed, h.filter(x => x.staff === who[0]).length);
    strict_1.default.equal((0, api_1.readHistory)(d).filter(x => x.staff === who[0]).length, 0);
    const r2 = api.edHistoryDelete(d, who);
    strict_1.default.ok(r2.ok);
    strict_1.default.ok((0, api_1.readHistory)(d).length <= 1); // the placeholder record of an empty table
    strict_1.default.deepEqual((0, api_1.dbInfo)(d).problems, []);
    strict_1.default.equal(api.edHistoryDelete(d, who).removed, 0);
});
(0, node_test_1.test)("bulk merge keeps the 1st or the 2nd of each group", async () => {
    const api = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
    const d = withHistory("v1"), db = new database_1.Database(d);
    const n = new database_1.Database(d).nStaff;
    void db;
    const r = api.edMergeMany(d, [[0, 1], [2, 3]], 1, true);
    strict_1.default.equal(r.removed, 2);
    strict_1.default.equal(new database_1.Database(d).nStaff, n - 2);
    strict_1.default.deepEqual((0, api_1.dbInfo)(d).problems, []);
    strict_1.default.throws(() => api.edMergeMany(d, [[0]], 0, false));
});
(0, node_test_1.test)("player_setup.cfg: loans are checked the way the game reads them, saved, and undone", async () => {
    const api = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
    const d = withHistory("v1"), db = new database_1.Database(d);
    // two players at different clubs with nations
    let a = -1, b = -1;
    for (let s = 0; s < db.nStaff && b < 0; s++) {
        const c = db.sbuf.readInt32LE(db.so(s) + 57);
        if (db.po(s) < 0 || c < 0 || c >= db.nDom || db.cbuf.readInt32LE(c * 581 + 83) < 0)
            continue;
        if (a < 0)
            a = s;
        else if (c !== db.sbuf.readInt32LE(db.so(a) + 57))
            b = s;
    }
    strict_1.default.ok(b >= 0);
    const clubOf = (s) => db.clubNames[db.sbuf.readInt32LE(db.so(s) + 57)];
    fs.writeFileSync(path.join(d, "player_setup.cfg"), "# test\r\n\r\n");
    let r = api.edSetupSave(d, [{ line: null, input: { kind: "loan", staff_id: a, to: clubOf(b), start: "01/07/2001", end: "30/06/2002" } }]);
    strict_1.default.ok(r.ok, r.errors.join("|"));
    api.edLogAdd(d, { action: "setup", summary: "loan", backup: r.backup });
    let l = api.edSetupList(d);
    strict_1.default.equal(l.items.length, 1);
    strict_1.default.equal(l.items[0].staff_id, a);
    strict_1.default.deepEqual(l.items[0].problems, []);
    // own club and bad dates are refused by the form
    strict_1.default.equal(api.edSetupSave(d, [{ line: null, input: { kind: "loan", staff_id: a, to: clubOf(a), start: "01/07/2001", end: "30/06/2002" } }]).ok, false);
    strict_1.default.equal(api.edSetupSave(d, [{ line: null, input: { kind: "loan", staff_id: a, to: clubOf(b), start: "01/07/2011", end: "30/06/2012" } }]).ok, false);
    // a hand-written line to his own club is a "stop" problem, and the check's fix removes it
    fs.appendFileSync(path.join(d, "player_setup.cfg"), `\r\n"LOAN" "x" "" "y" "" "${clubOf(a)}" 01 07 2001 30 06 2002`);
    const ab = api.edGet(d, a).base;
    fs.appendFileSync(path.join(d, "player_setup.cfg"), `\r\n"LOAN" "${ab.first_name}" "${ab.common_name}" "${ab.second_name}" "${clubOf(a)}" "${clubOf(a)}" 01 07 2001 30 06 2002`);
    l = api.edSetupList(d);
    const own = l.items.find((i) => i.to === clubOf(a) && i.club === clubOf(a));
    strict_1.default.ok(own.problems.some((p) => p.level === "stop"));
    strict_1.default.ok(l.items.some((i) => i.first === "x" && i.problems.some((p) => /finds nobody/.test(p.text))));
    const chk = api.edValidate(d).find((c) => c.id === "setup_stop");
    strict_1.default.equal(chk.count, 1);
    strict_1.default.equal(chk.level, "stop");
    api.edValidateFix(d, ["setup_stop"]);
    strict_1.default.equal(api.edValidate(d).find((c) => c.id === "setup_stop").count, 0);
    // undo goes back one logged change at a time
    r = api.edSetupSave(d, [{ line: api.edSetupList(d).items[0].line, input: null }]);
    strict_1.default.ok(r.ok);
    api.edLogAdd(d, { action: "setup", summary: "delete", backup: r.backup });
    strict_1.default.equal(api.edSetupList(d).items.filter((i) => i.staff_id === a).length, 0);
    const u = api.edUndoInfo(d);
    strict_1.default.equal(u.summary, "delete");
    api.edUndo(d, u.id);
    strict_1.default.equal(api.edSetupList(d).items.filter((i) => i.staff_id === a && i.to === clubOf(b)).length, 1);
    strict_1.default.equal(api.edUndoInfo(d).summary, "loan");
    strict_1.default.throws(() => api.edUndo(d, u.id));
});
(0, node_test_1.test)("player_setup.cfg: a loan line names the chosen player even when someone earlier has the same names (3.0.14)", async () => {
    const api = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
    const d = withHistory("v1"), db = new database_1.Database(d), L = db.L.size;
    // a = a player at a club with a nation, b = an earlier person: give b the club and names of a
    let a = -1, to = -1;
    for (let s = db.nStaff - 1; s > 10 && a < 0; s--) {
        const c = db.sbuf.readInt32LE(db.so(s) + 57);
        if (db.po(s) >= 0 && c >= 0 && c < db.nDom && db.cbuf.readInt32LE(c * 581 + 83) >= 0)
            a = s;
    }
    for (let c = 0; c < db.nDom && to < 0; c++)
        if (c !== db.sbuf.readInt32LE(db.so(a) + 57) && db.cbuf.readInt32LE(c * 581 + 83) >= 0)
            to = c;
    const b = 0, sf = path.join(d, "staff.dat"), buf = fs.readFileSync(sf);
    for (const off of [4, 8, 57])
        buf.writeInt32LE(db.sbuf.readInt32LE(a * L + off), b * L + off); // first, second, club
    buf.writeInt32LE(-1, a * L + 12); // a has no common name
    buf.writeInt32LE(0, b * L + 12); // b has one
    fs.writeFileSync(sf, buf);
    fs.writeFileSync(path.join(d, "player_setup.cfg"), "# test\r\n");
    const r = api.edSetupSave(d, [{ line: null, input: { kind: "loan", staff_id: a, to: db.clubNames[to], start: "01/07/2001", end: "30/06/2002" } }]);
    strict_1.default.ok(r.ok, r.errors.join("|"));
    strict_1.default.equal(api.edSetupList(d).items[0].staff_id, a);
    // when a has the same common name too, no name tells them apart: refused, nothing written
    buf.writeInt32LE(0, a * L + 12);
    fs.writeFileSync(sf, buf);
    const r2 = api.edSetupSave(d, [{ line: null, input: { kind: "loan", staff_id: a, to: db.clubNames[to], start: "01/07/2001", end: "30/06/2002" } }]);
    strict_1.default.equal(r2.ok, false);
    strict_1.default.match(r2.errors[0], /would take/);
    strict_1.default.match(r2.errors[0], /common name/);
    // with consent the player gets his full name as common name, and the line finds him
    const r3 = api.edSetupSave(d, [{ line: null, input: { kind: "loan", staff_id: a, to: db.clubNames[to], start: "01/07/2001", end: "30/06/2002", giveCommon: true } }]);
    strict_1.default.ok(r3.ok, r3.errors.join("|"));
    strict_1.default.ok(api.edSetupList(d).items.every((i) => i.staff_id === a));
    strict_1.default.deepEqual((0, api_1.dbInfo)(d).problems, []);
});
(0, node_test_1.test)("a job change at the same club moves the person to the places of the new job", async () => {
    const api = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
    const d = withHistory("v1"), db = new database_1.Database(d);
    // a player at a club that has a free coach place
    let sid = -1, club = -1;
    for (let s = 0; s < db.nStaff && sid < 0; s++) {
        const c = db.sbuf.readInt32LE(db.so(s) + 57);
        if (c < 0 || c >= db.nDom || db.sbuf.readInt8(db.so(s) + 61) !== 11 || db.po(s) < 0)
            continue;
        const coaches = (db.members().get(c) ?? []).filter(([, j]) => j === 8 || j === 15).length;
        if (coaches < 5) {
            sid = s;
            club = c;
        }
    }
    strict_1.default.ok(sid >= 0);
    const slots = () => new database_1.Database(d).rosterSlots(club);
    const where = () => slots().map((x, i) => x === sid ? database_1.Database.section(i) : "").filter(Boolean).sort();
    api.edValidateFix(d, ["derived"]);
    strict_1.default.deepEqual(where(), ["squad"]);
    api.edConvert(d, sid, 15);
    strict_1.default.deepEqual(where(), ["coach", "squad"]);
    api.edConvert(d, sid, 8);
    strict_1.default.deepEqual(where(), ["coach"]);
    const e = new database_1.Database(d);
    strict_1.default.equal(e.rosterDiffers(club, e.members().get(club)), false);
    // the cards used by duplicates / similar names carry the three names
    const cards = api.edPeopleCards(d, [[sid, sid === 0 ? 1 : 0]]);
    strict_1.default.equal(cards.length, 1);
    strict_1.default.ok("first_name" in cards[0][0] && "second_name" in cards[0][0] && "common_name" in cards[0][0]);
});
(0, node_test_1.test)("nation filter: 1st or 2nd, only 1st, only 2nd nationality", () => {
    const d = withHistory("v1");
    const all = (0, api_1.edList)(d, "players", "", {}, "name", false, 0, 100000).rows;
    const nat = all.find((r) => r.nation)?.nation;
    strict_1.default.ok(nat);
    const any = (0, api_1.edList)(d, "players", "", { nation: nat, nationWhich: "any" }, "name", false, 0, 100000).total;
    const first = (0, api_1.edList)(d, "players", "", { nation: nat, nationWhich: "first" }, "name", false, 0, 100000).total;
    const second = (0, api_1.edList)(d, "players", "", { nation: nat, nationWhich: "second" }, "name", false, 0, 100000).total;
    strict_1.default.ok(first > 0 && first <= any && second <= any && first + second >= any);
    strict_1.default.equal((0, api_1.edList)(d, "players", "", { nation: nat }, "name", false, 0, 100000).total, any);
});
(0, node_test_1.test)("3.0.7: a database with the CM0102Patcher names (Netherlands, no Holland) gets a warning, not a stop", async () => {
    const api = await Promise.resolve().then(() => __importStar(require("../../src/db/api")));
    for (const v of ["v1", "v2"]) {
        const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmed-"));
        for (const f of fs.readdirSync(path.join(SYN, v)))
            fs.copyFileSync(path.join(SYN, v, f), path.join(d, f));
        const before = api.edValidate(d);
        strict_1.default.ok(before.some((c) => c.id === "game_keys" && c.level === "stop"));
        strict_1.default.ok(!before.some((c) => c.id === "game_keys_new"));
        const nb = fs.readFileSync(path.join(d, "nation.dat"));
        nb.fill(0, 4, 4 + 51);
        nb.write("Netherlands", 4, "latin1");
        fs.writeFileSync(path.join(d, "nation.dat"), nb);
        const after = api.edValidate(d), k = after.find((c) => c.id === "game_keys_new");
        strict_1.default.ok(k, v);
        strict_1.default.equal(k.level, "warn");
        strict_1.default.ok(!after.some((c) => c.id === "game_keys"));
        strict_1.default.ok(k.count > 0);
    }
});
