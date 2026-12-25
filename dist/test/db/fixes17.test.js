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
// Core 1.7: the names of a nation stay together in the name tables (the game keeps one run of rows per nation, the last one: 0x539750)
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const api = __importStar(require("../../src/db/api"));
const database_1 = require("../../src/db/database");
const validate_1 = require("../../src/db/validate");
const S = __importStar(require("../../src/db/schema"));
const SYN = path.resolve(__dirname, "..", "testdata");
const copy = (v) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cm17-")); for (const f of fs.readdirSync(path.join(SYN, v)))
    fs.copyFileSync(path.join(SYN, v, f), path.join(d, f)); return d; };
const FILE = S.NAME_FILE;
/** a table where every nation has `per` names in one block, the last block belongs to the last nation; the old rows stay in front without a nation */
function blocks(d, per, nations) {
    const db = new database_1.Database(d);
    for (const k of ["first", "second", "common"]) {
        const old = Buffer.from(db.names[k]);
        for (let o = 55; o < old.length; o += S.NAME_SIZE)
            old.writeInt32LE(-1, o);
        const add = [];
        let id = old.length / S.NAME_SIZE;
        for (const n of nations)
            for (let i = 0; i < per; i++) {
                const r = Buffer.alloc(S.NAME_SIZE);
                r.write(`N${n}${k}${i}`, 0, "latin1");
                r.writeInt32LE(id++, 51);
                r.writeInt32LE(n, 55);
                r.writeInt8(5, 59);
                add.push(r);
            }
        db.names[k] = Buffer.concat([old, ...add]);
        db.dirty.add(FILE[k]);
    }
    db.save(false);
    return new database_1.Database(d);
}
/** what the game would use, written apart from the library: [first row, count] of the last run of a nation */
function used(d, k, nation) {
    const b = fs.readFileSync(path.join(d, FILE[k])), nn = fs.statSync(path.join(d, "nation.dat")).size / S.NATION_SIZE;
    let cur = -1, l = [], r = [];
    for (let o = 0; o < b.length; o += S.NAME_SIZE) {
        const n = b.readInt32LE(o + 55);
        if (n < 0 || n >= nn)
            continue;
        if (n !== cur) {
            l = [];
            cur = n;
            if (n === nation)
                r = l;
        }
        l.push(b.toString("latin1", o, b.indexOf(0, o)));
    }
    return r;
}
for (const v of ["v1", "v2"])
    (0, node_test_1.test)(`1.7: ${v}: a new name leaves the names of the nation together (editor, rename, import)`, async () => {
        const d = copy(v), db = blocks(d, 120, [0, 1, 2]), nat = db.nations;
        const ids = api.edListIds(d, "players", "").slice(0, 2), before = ids.map(s => db.fullName(s));
        const r = await api.edSave(d, { edits: [], creates: [0, 1, 0, 2].map((n, i) => ({ kind: "players", fields: { first_name: "Newfirst" + i, second_name: "Newsecond" + i, common_name: i ? "" : "Newcommon", nation1: nat[n], dob: "1980-01-01", ca: "80", pa: "90", gk: "20" } })) });
        strict_1.default.deepEqual(r.errors ?? [], []);
        for (const k of ["first", "second"])
            for (const n of [0, 1])
                strict_1.default.equal(used(d, k, n).length, 120, `${k} ${n}`);
        strict_1.default.equal(used(d, "second", 2).length, 120);
        const c = new database_1.Database(d);
        for (let i = 0; i < 4; i++)
            strict_1.default.ok([...Array(c.nStaff).keys()].some(s => c.nameText("first", c.sbuf.readInt32LE(c.so(s) + S.S_FIRST)) === "Newfirst" + i));
        strict_1.default.deepEqual(ids.map(s => c.fullName(s)), before);
        strict_1.default.equal(c.getName("second", "Newsecond1", 1), c.nameIndex("second", "Newsecond1", -1)); // the same name again: the same row
        strict_1.default.equal((0, validate_1.edValidate)(d).find(x => x.id === "name_runs").count, 0);
    });
(0, node_test_1.test)("1.7: a nation without names gets them in one run when many people come at once", () => {
    const d = copy("v2"), db = blocks(d, 120, [0]);
    const want = [...Array(30).keys()].flatMap(i => [3, 4].map(nation => ({ kind: "second", text: `X${nation}_${i}`, nation })));
    db.reserveNames(want);
    for (const w of want)
        db.getName(w.kind, w.text, w.nation);
    db.save(false);
    strict_1.default.equal(used(d, "second", 3).length, 30);
    strict_1.default.equal(used(d, "second", 4).length, 30);
    strict_1.default.equal(used(d, "second", 0).length, 120);
    // a bigger batch takes the small run along, a smaller one leaves it
    const e = new database_1.Database(d);
    e.reserveNames([...Array(50).keys()].map(i => ({ kind: "second", text: "Y" + i, nation: 3 })));
    e.reserveNames([{ kind: "second", text: "Z", nation: 0 }]);
    e.save(false);
    strict_1.default.equal(used(d, "second", 3).length, 80);
    strict_1.default.equal(used(d, "second", 0).length, 120);
});
(0, node_test_1.test)("1.7: Check finds the nations with lost names and the fix brings them back, nobody's name changes", () => {
    const d = copy("v2"), db = blocks(d, 120, [0, 1, 2]), names = [...Array(db.nStaff).keys()].map(s => db.fullName(s));
    const row = (n, t) => { const r = Buffer.alloc(S.NAME_SIZE); r.write(t, 0, "latin1"); r.writeInt32LE(n, 55); r.writeInt8(1, 59); return r; };
    db.names.second = Buffer.concat([db.names.second, row(0, "Lone"), row(1, "Two"), ...[...Array(20).keys()].flatMap(i => [row(3, "A" + i), row(4, "B" + i)])]);
    db.dirty.add(FILE.second);
    db.save(false);
    strict_1.default.equal(used(d, "second", 0).length, 1);
    const c = (0, validate_1.edValidate)(d).find(x => x.id === "name_runs");
    strict_1.default.equal(c.count, 4);
    strict_1.default.equal(c.level, "warn");
    strict_1.default.match(c.examples.join("|"), /121 second names, the game uses only 1/);
    const r = (0, validate_1.edValidateFix)(d, ["name_runs"]);
    strict_1.default.equal(r.done.name_runs, 4);
    strict_1.default.deepEqual([0, 1, 2, 3, 4].map(n => used(d, "second", n).length), [120, 120, 120, 20, 20]);
    const e = new database_1.Database(d);
    strict_1.default.deepEqual([...Array(e.nStaff).keys()].map(s => e.fullName(s)), names);
    strict_1.default.equal((0, validate_1.edValidateFix)(d, ["name_runs"]).done.name_runs, 0);
});
(0, node_test_1.test)("1.7: another nation for a name row never splits the names of a nation", () => {
    const d = copy("v2"), db = blocks(d, 10, [0, 1]), n0 = db.names.second.length / S.NAME_SIZE - 20;
    strict_1.default.equal(db.setNameNation("second", n0 + 5, 1), -1); // from the middle of one block to a nation that has its own
    strict_1.default.equal(db.setNameNation("second", n0 + 9, 1), 1); // the last row of a block, next to the other one
    strict_1.default.equal(db.setNameNation("second", n0 + 3, 4), -1); // a nation without names in the middle of a block
    strict_1.default.equal(db.nameRuns("second").get(0).length, 1);
    strict_1.default.equal(db.nameRuns("second").get(1).length, 1);
});
