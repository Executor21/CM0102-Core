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
// 3.0.19: Fixers (under-21 sides, reserve lists, clubs without a nation, a player twice in a squad), code names, Bosman folder
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const database_1 = require("../../src/db/database");
const S = __importStar(require("../../src/db/schema"));
const fixers_1 = require("../../src/db/fixers");
const validate_1 = require("../../src/db/validate");
const rules_1 = require("../../src/db/rules");
const SYN = path.join(path.resolve(__dirname, ".."), "testdata");
function tmpCopy(v) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmf-"));
    for (const f of fs.readdirSync(path.join(SYN, v)))
        fs.copyFileSync(path.join(SYN, v, f), path.join(d, f));
    return d;
}
const by = (r, id) => r.find(c => c.id === id);
(0, node_test_1.test)("3.0.19: a player twice in one squad list is found and the second place goes", () => {
    const d = tmpCopy("v2"), db = new database_1.Database(d);
    const s = db.rosterSlots(1), first = s[S.R_SQUAD];
    strict_1.default.ok(first >= 0);
    s[S.R_SQUAD + 3] = first; // the same person in a second place (after 3 others)
    db.writeRoster(1, s);
    db.save();
    strict_1.default.equal((0, fixers_1.squadTwice)(new database_1.Database(d)).length, 1);
    strict_1.default.equal(by((0, validate_1.edValidate)(d), "squad_twice").count, 1);
    const r = (0, validate_1.edValidateFix)(d, ["squad_twice"]);
    strict_1.default.equal(by(r.checks, "squad_twice").count, 0);
    const sq = new database_1.Database(d).rosterSlots(1).slice(S.R_SQUAD, S.R_SQUAD + S.SQUAD_SIZE).filter(x => x >= 0);
    strict_1.default.equal(new Set(sq).size, sq.length);
});
(0, node_test_1.test)("3.0.19: under-21 sides: a nation with too few players born 1980+ gets youths of its own nation (limit lowered for the small test database)", () => {
    const d = tmpCopy("v2"), db = new database_1.Database(d);
    const before = (0, fixers_1.u21Problems)(db, 0);
    strict_1.default.ok(before.length > 0, "the test nations all lack under-21 players");
    const oldStaff = db.nStaff;
    const r = (0, fixers_1.fixU21)(db, 0);
    strict_1.default.ok(r.added > 0);
    db.save();
    const db2 = new database_1.Database(d);
    strict_1.default.equal((0, fixers_1.u21Problems)(db2, 0).length, before.length - r.nations);
    // the new people are players of that nation born 1981-1985, with a club of the nation
    const n = before.find(x => !r.unfixed.includes(x.name));
    let k = 0;
    for (let sid = oldStaff; sid < db2.nStaff; sid++) {
        const o = db2.so(sid);
        strict_1.default.ok(db2.sbuf.readInt16LE(o + S.S_YOB) >= (0, fixers_1.u21FirstYear)() && db2.sbuf.readInt16LE(o + S.S_YOB) <= 1985);
        strict_1.default.equal(db2.sbuf.readInt8(o + S.S_JOB_CLUB), 11);
        if (db2.sbuf.readInt32LE(o + S.S_NATION1) === n.nation)
            k++;
    }
    strict_1.default.ok(k >= fixers_1.FILL_TO - n.u21 || r.unfixed.length > 0);
    strict_1.default.deepEqual(db2.problems, []);
    strict_1.default.equal(db2.derivedProblems().rosters, 0);
});
(0, node_test_1.test)("3.0.19: reserve sides with 1-10 players are filled up to 15", () => {
    const d = tmpCopy("v2"), db = new database_1.Database(d);
    const p = (0, fixers_1.reserveShortProblems)(db);
    strict_1.default.equal(p.length, 6);
    const r = (0, fixers_1.fixReserveShort)(db);
    db.save();
    strict_1.default.equal(r.clubs, 6);
    const db2 = new database_1.Database(d);
    strict_1.default.equal((0, fixers_1.reserveShortProblems)(db2).length, 0);
    for (let c = 0; c < db2.nDom; c++)
        strict_1.default.equal(db2.rosterSlots(c).slice(S.R_SQUAD, S.R_SQUAD + S.SQUAD_SIZE).filter(x => x >= 0).length, fixers_1.FILL_TO);
    strict_1.default.equal(db2.derivedProblems().rosters, 0);
});
(0, node_test_1.test)("3.0.19: a club in a division with no nation gets the nation of its division", () => {
    const d = tmpCopy("v2"), db = new database_1.Database(d);
    strict_1.default.equal((0, fixers_1.divNoNationProblems)(db, d).length, 0);
    db.cbuf.writeInt32LE(-1, 2 * S.CLUB_SIZE + S.C_NATION);
    db.dirty.add("club.dat");
    db.save();
    const db2 = new database_1.Database(d), p = (0, fixers_1.divNoNationProblems)(db2, d);
    strict_1.default.equal(p.length, 1);
    const r = (0, fixers_1.fixDivNoNation)(db2, d);
    strict_1.default.equal(r.fixed + r.left, 1);
});
(0, node_test_1.test)("3.0.19: the 17 code names", () => {
    const have = { nation: ["England"], comp: ["Northern Irish Group A", "Turkish Sports Writers' Association Cup"], club: ["Peterhead", "C.P. Mérida B"], award: [], colour: ["Red 4"], continent: [] };
    const p = (0, rules_1.codeNameProblems)(have);
    strict_1.default.ok(!p.some(x => /Peterhead|Northern Irish Group A|Red 4|Mérida B|writers/.test(x)));
    strict_1.default.ok(p.some(x => /Northern Irish Group B/.test(x)));
    strict_1.default.ok(p.some(x => /Elgin City/.test(x)));
    strict_1.default.ok(!p.some(x => /Belgian/.test(x)), "no awards at all in the file: nothing to say");
    strict_1.default.ok((0, rules_1.isCodeName)("club", "Godoy Cruz Antonio Tomba"));
    strict_1.default.ok((0, rules_1.renameProblem)("club", "Godoy Cruz Antonio Tomba", "Godoy Cruz FC"));
    strict_1.default.equal((0, rules_1.renameProblem)("club", "Somebody", "Somebody FC"), null);
});
(0, node_test_1.test)("3.0.19: a Bosman Edition game folder is recognised by its schema.json", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "cmb-")), db = path.join(root, "game", "Seasons", "October 2016");
    fs.mkdirSync(db, { recursive: true });
    strict_1.default.equal((0, validate_1.bosmanFolder)(db), null);
    fs.writeFileSync(path.join(root, "game", "schema.json"), '{"schema_version": 1}');
    strict_1.default.equal((0, validate_1.bosmanFolder)(db), path.join(root, "game"));
});
const tablemerge_1 = require("../../src/db/tablemerge");
(0, node_test_1.test)("3.0.19: compare and merge of the tables that are not people", () => {
    const a = tmpCopy("v2"), b = tmpCopy("v2");
    const same = (0, tablemerge_1.compareTable)(a, b, "clubs");
    strict_1.default.equal(same.changed, 0);
    strict_1.default.equal(same.onlyA, 0);
    strict_1.default.equal(same.onlyB, 0);
    // change a club's cash, a colour and a stadium in A
    const da = new database_1.Database(a);
    da.cbuf.writeInt32LE(777777, 1 * S.CLUB_SIZE + S.C_CASH);
    da.dirty.add("club.dat");
    const cc = fs.existsSync(path.join(a, "colour.dat")) ? fs.readFileSync(path.join(a, "colour.dat")) : null;
    if (cc && cc.length >= 58) {
        cc[55] = 201;
        da.extra.set("colour.dat", cc);
    }
    da.save();
    const c = (0, tablemerge_1.compareTable)(a, b, "clubs");
    strict_1.default.equal(c.changed, 1);
    strict_1.default.deepEqual(c.rows[0].diffs.map(d => d.field), ["cash"]);
    const m = (0, tablemerge_1.mergeTable)(a, b, "clubs", "all-changed");
    strict_1.default.equal(m.updated, 1);
    strict_1.default.equal(new database_1.Database(b).cbuf.readInt32LE(1 * S.CLUB_SIZE + S.C_CASH), 777777);
    strict_1.default.equal((0, tablemerge_1.compareTable)(a, b, "clubs").changed, 0);
    if (cc && cc.length >= 58) {
        strict_1.default.equal((0, tablemerge_1.compareTable)(a, b, "colours").changed, 1);
        (0, tablemerge_1.mergeTable)(a, b, "colours", "all-changed");
        strict_1.default.equal((0, tablemerge_1.compareTable)(a, b, "colours").changed, 0);
        strict_1.default.equal(fs.readFileSync(path.join(b, "colour.dat"))[55], 201);
    }
    strict_1.default.deepEqual(new database_1.Database(b).problems, []);
});
(0, node_test_1.test)("3.0.20: Check warns when the database folder has no euro.cfg", () => {
    const d = tmpCopy("v1");
    strict_1.default.equal(by((0, validate_1.edValidate)(d, "original"), "euro_cfg").count, 1);
    strict_1.default.equal(by((0, validate_1.edValidate)(d, "original"), "euro_cfg").level, "warn");
    fs.writeFileSync(path.join(d, "euro.cfg"), "x");
    strict_1.default.equal(by((0, validate_1.edValidate)(d, "original"), "euro_cfg").count, 0);
    fs.rmSync(path.join(d, "euro.cfg"));
    strict_1.default.equal(by((0, validate_1.edValidate)(d, "bosman"), "euro_cfg").count, 0);
});
