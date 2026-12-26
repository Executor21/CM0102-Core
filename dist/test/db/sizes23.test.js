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
// Core 2.3: League Sizes. Needs env CM_CLEAN_DATA (clean 3.9.68 Data) for the database part, CM_CLEAN_EXE (the original cm0102.exe) for the bytes; else skipped.
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const crypto = __importStar(require("crypto"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const api = __importStar(require("../../src/db/api"));
const config_1 = require("../../src/db/config");
const database_1 = require("../../src/db/database");
const rules_1 = require("../../src/db/rules");
const DATA = __importStar(require("../../src/db/sizesdata.json"));
const S = __importStar(require("../../src/db/schema"));
const swap_1 = require("../../src/db/swap");
const CLEAN = process.env.CM_CLEAN_DATA, skip = !CLEAN, EXE = process.env.CM_CLEAN_EXE, PLACES = DATA.default ?? DATA;
const copy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cm23-")); fs.cpSync(CLEAN, d, { recursive: true }); return d; };
const counts = (d) => { const db = new database_1.Database(d), m = new Map(); for (let c = 0; c < db.nDom; c++) {
    const n = db.comps[db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_DIV)];
    if (n)
        m.set(n, (m.get(n) ?? 0) + 1);
} return m; };
const plain = config_1.CONFIG.divisionClubs;
(0, node_test_1.afterEach)(() => { config_1.CONFIG.divisionClubs = plain; });
const sized = (places) => { const m = api.changedSizes(places); config_1.CONFIG.divisionClubs = (n, k) => m.get(n.trim().toLowerCase()) ?? k; };
const all = Object.keys(PLACES).map(place => ({ place, on: true }));
(0, node_test_1.test)("2.3: every place gets exactly its clubs, and the way back gives the old numbers", { skip }, () => {
    const d = copy(), was = counts(d), r = api.writeSizes(d, all).reports, now = counts(d);
    strict_1.default.deepEqual(["English Premier Division", "English First Division", "English Second Division", "English Conference", "Greek National A Division", "Greek National B Division", "Italian Serie A", "Croatian First Division", "Russian Premier Division", "Russian First Division", "German First Division", "German Second Division"].map(n => now.get(n)), [22, 22, 24, 20, 18, 20, 16, 18, 18, 24, 18, 20]);
    strict_1.default.equal([...now.values()].reduce((a, b) => a + b, 0), [...was.values()].reduce((a, b) => a + b, 0));
    for (const x of r)
        for (const y of x.divisions)
            strict_1.default.equal(now.get(y.name), y.after, y.name);
    api.writeSizes(d, all.map(a => ({ ...a, on: false })));
    const back = counts(d);
    for (const p of Object.values(PLACES))
        for (const [n, normal] of p.tiers.flat())
            if (normal !== null)
                strict_1.default.equal(back.get(n), normal, n);
});
(0, node_test_1.test)("2.3: the best clubs go up, one step only, and a preview writes nothing", { skip }, () => {
    const d = copy(), f = fs.readFileSync(path.join(d, "club.dat")), [r] = api.previewSizes(d, [{ place: "England", on: true }]);
    strict_1.default.ok(f.equals(fs.readFileSync(path.join(d, "club.dat"))));
    strict_1.default.equal(r.moves.length, 4);
    strict_1.default.equal(r.moves.filter(m => m.from === "English First Division" && m.to === "English Premier Division").length, 2);
    strict_1.default.equal(r.moves.filter(m => m.from === "English Conference").length, 2);
    strict_1.default.throws(() => api.previewSizes(d, []), /at least one/);
    strict_1.default.throws(() => api.previewSizes(d, [{ place: "Wales", on: true }]), /cannot change/);
});
(0, node_test_1.test)("2.3: the checks and the swaps know the new sizes", { skip }, () => {
    strict_1.default.equal((0, rules_1.minClubs)("Russian First Division"), 18);
    sized(["Russia", "Croatia"]);
    strict_1.default.equal((0, rules_1.minClubs)("Russian First Division"), 24);
    strict_1.default.equal((0, rules_1.minClubs)("English Premier Division"), 20);
    const d = copy();
    fs.writeFileSync(path.join(d, "builder_names.json"), JSON.stringify({ renames: [], patches: [{ id: "league-size:Russia", bytes: [] }] }));
    api.writeSizes(d, [{ place: "Croatia", on: true }]);
    strict_1.default.throws(() => api.writeSizes(d, [{ place: "Russia", on: true }]), /already/);
    const r = (0, swap_1.swapNations)(d, { slot: "Croatia", nation: "Yugoslavia" }), to = r.renames.find(x => x.from === "Croatian First Division").to;
    strict_1.default.equal(counts(d).get(to), 18);
});
(0, node_test_1.test)("2.3: Italy swapped with other sizes keeps last season's divisions for the cups", { skip }, () => {
    const last = (d, nation) => { const db = new database_1.Database(d), n = db.nations.indexOf(nation), m = new Map(); for (let c = 0; c < db.nDom; c++)
        if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_NATION) === n) {
            const x = db.comps[db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_LASTDIV)];
            if (x)
                m.set(x, (m.get(x) ?? 0) + 1);
        } return m; };
    for (const [place, top, second] of [["Italy", "Italian Serie A", "Italian Serie B"]]) {
        const a = copy(), b = copy(), x = (0, swap_1.swapNations)(a, { slot: place, nation: "Holland" });
        sized([place]);
        const y = (0, swap_1.swapNations)(b, { slot: place, nation: "Holland" });
        const name = (r, n) => r.renames.find(q => q.from === n).to;
        for (const n of [top, second])
            strict_1.default.equal(last(b, "Holland").get(name(y, n)), last(a, "Holland").get(name(x, n)), n);
        const want = api.changedSizes([place]);
        for (const n of [top, second])
            strict_1.default.equal(counts(b).get(name(y, n)), want.get(n.toLowerCase()) ?? 20);
        config_1.CONFIG.divisionClubs = plain;
    }
});
(0, node_test_1.test)("2.3: the bytes fit the original exe, no two changes touch", { skip: !EXE }, () => {
    const b = fs.readFileSync(EXE), all = [];
    strict_1.default.match(crypto.createHash("sha256").update(b).digest("hex"), /^0c78e7da/);
    for (const [n, p] of Object.entries(PLACES))
        for (const x of p.bytes) {
            strict_1.default.equal(b.subarray(x.at, x.at + x.old.length / 2).toString("hex"), x.old, `${n} ${x.at}`);
            strict_1.default.equal(x.old.length, x.new.length);
            all.push([x.at, x.at + x.old.length / 2]);
        }
    all.sort((x, y) => x[0] - y[0]);
    for (let i = 1; i < all.length; i++)
        strict_1.default.ok(all[i][0] >= all[i - 1][1]);
});
