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
// Core 1.4: the bugs of the code review of 2026-12-24
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const api = __importStar(require("../../src/db/api"));
const database_1 = require("../../src/db/database");
const blank_1 = require("../../src/db/blank");
const tableio_1 = require("../../src/db/tableio");
const adapt_1 = require("../../src/db/adapt");
const text_1 = require("../../src/db/text");
const S = __importStar(require("../../src/db/schema"));
const SYN = path.resolve(__dirname, "..", "testdata");
const copy = (v) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cm14-")); for (const f of fs.readdirSync(path.join(SYN, v)))
    fs.copyFileSync(path.join(SYN, v, f), path.join(d, f)); return d; };
for (const v of ["v1", "v2"]) {
    (0, node_test_1.test)(`1.4: ${v}: after a delete, the people named in other people's records are still the same people`, () => {
        for (const how of ["edDelete", "deletePeople"]) {
            const d = copy(v), db = new database_1.Database(d), np = [...Array(db.nStaff).keys()].find(s => db.hasNp(s));
            const prefs = (x, sid) => v === "v1" ? x.so(sid) + S.V1_PREF_STAFF : x.pfOff + x.sbuf.readInt32LE(x.so(sid) + x.L.pf_ptr) * S.PREF_SIZE + S.PREF_STAFF;
            const who = 7, o = prefs(db, who), n = db.nOff(np) + S.NP_PREF0;
            [3, 9, 12].forEach((s, k) => db.sbuf.writeInt32LE(s, o + 4 * k));
            [9, 3, 2005459].forEach((s, k) => db.sbuf.writeInt32LE(s, n + 4 * k));
            const name9 = db.fullName(9), name12 = db.fullName(12);
            fs.writeFileSync(path.join(d, "staff.dat"), db.sbuf);
            if (how === "edDelete")
                api.edDelete(d, [3]);
            else
                (0, blank_1.deletePeople)(d, [3]);
            const c = new database_1.Database(d), o2 = prefs(c, who - 1), n2 = c.nOff(np > 3 ? np - 1 : np) + S.NP_PREF0, at = (p, k) => c.sbuf.readInt32LE(p + 4 * k);
            strict_1.default.equal(at(o2, 0), -1);
            strict_1.default.equal(c.fullName(at(o2, 1)), name9);
            strict_1.default.equal(c.fullName(at(o2, 2)), name12);
            strict_1.default.equal(c.fullName(at(n2, 0)), name9);
            strict_1.default.equal(at(n2, 1), -1);
            strict_1.default.equal(at(n2, 2), 2005459);
        }
    });
}
(0, node_test_1.test)("1.4: bulk raise and lower leave the random codes (PA -1, -2, CA and attributes 0) alone and never make one", async () => {
    const d = copy("v2"), ids = api.edListIds(d, "players", "").slice(0, 4), val = (s, f) => api.edGet(d, s).player[f];
    await api.edSave(d, { edits: ids.map((s, i) => ({ staff_id: s, kind: "players", fields: { ca: ["0", "50", "3", "50"][i], pa: ["-1", "-2", "4", "150"][i], finishing: ["0", "5", "2", "20"][i] } })) });
    const r = await api.edBulk(d, "players", ids, "pa", "add", "10");
    strict_1.default.deepEqual(r.errors, []);
    strict_1.default.deepEqual(ids.map(s => val(s, "pa")), [-1, -2, 14, 160]);
    await api.edBulk(d, "players", ids, "pa", "sub", "20");
    strict_1.default.deepEqual(ids.map(s => val(s, "pa")), [-1, -2, 1, 140]);
    await api.edBulk(d, "players", ids, "finishing", "sub", "5");
    strict_1.default.deepEqual(ids.map(s => val(s, "finishing")), [0, 1, 1, 15]);
    await api.edBulk(d, "players", ids, "pa", "set", "-2");
    strict_1.default.deepEqual(ids.map(s => val(s, "pa")), [-2, -2, -2, -2]);
});
(0, node_test_1.test)("1.4: merge of groups that share a person keeps exactly one", () => {
    const d = copy("v2"), db = new database_1.Database(d), n = db.nStaff, name = db.fullName(5);
    const r = api.edMergeMany(d, [[3, 4], [4, 5]], 1, false);
    strict_1.default.equal(r.removed, 2);
    const c = new database_1.Database(d);
    strict_1.default.equal(c.nStaff, n - 2);
    strict_1.default.equal(c.fullName(3), name);
    const e = copy("v2"), first = db.fullName(3);
    strict_1.default.equal(api.edMergeMany(e, [[3, 4], [4, 5]], 0, false).removed, 2);
    strict_1.default.equal(new database_1.Database(e).fullName(3), first);
});
(0, node_test_1.test)("1.4: the separator of a CSV file is not looked for inside quotes", () => {
    strict_1.default.deepEqual((0, tableio_1.parseCsv)('"a,b,c,d";name\n1;x\n'), [["a,b,c,d", "name"], ["1", "x"]]);
});
const CLEAN = process.env.CM_CLEAN_DATA, DBS = (process.env.CM_ADAPT_DBS ?? "").split(path.delimiter).filter(Boolean);
(0, node_test_1.test)("1.4: Adapt: everything that names a national team follows it to its new number, and Leinster has its 12 clubs", { skip: !CLEAN || !DBS.length }, () => {
    /** every reference to a national team as "place: team, senior or under-21" */
    const refs = (dir) => {
        const db = new database_1.Database(dir), rd = (f) => fs.readFileSync(path.join(dir, f)), out = [], half = db.nNat / 2, end = db.nDom + db.nNat;
        const add = (where, id) => { if (id >= db.nDom && id < end) {
            const t = id - db.nDom;
            out.push(`${where}: ${(0, text_1.decodeText)(db.nbuf, (t % half) * 290 + 4, 51)}${t >= half ? " U21" : ""}`);
        } };
        for (let s = 0; s < db.nStaff; s++) {
            const o = db.so(s);
            add("staff " + s, db.sbuf.readInt32LE(o + 36));
            add("club of " + s, db.sbuf.readInt32LE(o + 57));
        }
        const nc = rd("nat_club.dat");
        for (let i = 0; i < db.nNat; i++)
            for (const k of [179, 183, 187]) {
                const t = i % half;
                add(`rival of ${(0, text_1.decodeText)(db.nbuf, t * 290 + 4, 51)}${i >= half ? " U21" : ""}`, nc.readInt32LE(i * 581 + k));
            }
        const cc = rd("nation_comp.dat").readInt32LE(0), nh = rd("nation_comp_history.dat");
        for (let i = 0; i + 26 <= nh.length; i += 26)
            for (const k of [10, 14, 18, 22])
                add(`winner ${nh.readInt32LE(i + 4) - cc} ${nh.readInt16LE(i + 8)} ${k}`, nh.readInt32LE(i + k));
        return out;
    };
    for (const src of DBS) {
        const out = fs.mkdtempSync(path.join(os.tmpdir(), "cm14a-")), plan = (0, adapt_1.adaptPlan)(src, CLEAN), choices = {};
        for (const i of plan.items)
            choices[i.id] = i.on;
        const r = (0, adapt_1.adaptApply)(src, path.join(out, "o"), choices, { gameData: CLEAN, full: true, text: false }), a = refs(src), b = refs(path.join(out, "o", "Data"));
        // renamed nations ("Holland" ...) and the rivals copied to a new nation are the only differences
        const ren = new Map(r.report.map(l => /^RENAMED nation: "(.*)" -> "(.*)" \(/.exec(l)).filter(Boolean).map(m => [m[1], m[2]]));
        const same = (x) => [...ren].reduce((t, [o, n]) => t.split(o).join(n), x);
        const have = new Set(b);
        strict_1.default.deepEqual(a.map(same).filter(x => !have.has(x)), [], src);
        strict_1.default.ok(a.length > 200, src);
        const line = r.report.find(l => /play in Leinster/.test(l));
        if (line) {
            const D = path.join(out, "o", "Data"), db = new database_1.Database(D), st = fs.readFileSync(path.join(D, "stadium.dat")), ct = fs.readFileSync(path.join(D, "city.dat"));
            let n = 0;
            const div = ["Irish Premier Division", "Irish First Division"].map(x => db.comps.indexOf(x));
            strict_1.default.ok(div.every(x => x >= 0));
            for (let c = 0; c < db.nDom; c++) {
                if (!div.includes(db.cbuf.readInt32LE(c * 581 + 87)))
                    continue;
                const s = db.cbuf.readInt32LE(c * 581 + 105);
                if (s < 0)
                    continue;
                const ci = st.readInt32LE(s * 78 + 56);
                if (ci >= 0 && /^(Dubl.*|Bray|Longford|Dundalk|Drogheda|Athlone|Kilkenny)$/.test((0, text_1.decodeText)(ct, ci * 56 + 4, 51).trim()))
                    n++;
            }
            strict_1.default.equal(n, Number(/: (\d+) Premier/.exec(line)[1]));
            if (process.env.CM_SHOW)
                console.log(src, line);
        }
        fs.rmSync(out, { recursive: true, force: true });
    }
});
