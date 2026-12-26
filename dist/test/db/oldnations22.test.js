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
// Core 2.2: old nations, clubs without a nation, places in the European cups. Needs env CM_CLEAN_DATA (clean 3.9.68 Data), else skipped.
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const api = __importStar(require("../../src/db/api"));
const database_1 = require("../../src/db/database");
const S = __importStar(require("../../src/db/schema"));
const CLEAN = process.env.CM_CLEAN_DATA, skip = !CLEAN, NATION = S.NATION_SIZE, CLUB = S.CLUB_SIZE;
const copy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cm22-")); fs.cpSync(CLEAN, d, { recursive: true }); return d; };
const nationOf = (db, club) => { const c = db.clubNames.indexOf(club); strict_1.default.ok(c >= 0, club); return db.nationName(db.cbuf.readInt32LE(c * CLUB + S.C_NATION)); };
/** clubs and people of a nation, counted apart from its counters */
const count = (db, nation) => { const n = db.nations.indexOf(nation); let clubs = 0, people = 0; for (let c = 0; c < db.nDom; c++)
    if (db.cbuf.readInt32LE(c * CLUB + S.C_NATION) === n)
        clubs++; for (let s = 0; s < db.nStaff; s++)
    if (db.sbuf.readInt32LE(s * db.L.size + S.S_NATION1) === n)
        people++; return { clubs, people, says: [db.nbuf.readInt16LE(n * NATION + S.N_CLUBS), db.nbuf.readInt32LE(n * NATION + S.N_STAFF)] }; };
/** winners of a competition of national teams: year -> nation */
const winners = (d, comp) => { const db = new database_1.Database(d), h = fs.readFileSync(path.join(d, "nation_comp_history.dat")), nc = fs.readFileSync(path.join(d, "nation_comp.dat")), out = new Map(); for (let o = 0; o < h.length; o += 26) {
    const c = h.readInt32LE(o + 4) - db.comps.length, name = c < 0 ? "" : nc.toString("latin1", c * 107 + 4, c * 107 + 55).split("\0")[0];
    if (!comp.test(name))
        continue;
    const t = h.readInt32LE(o + 10) - db.nDom;
    out.set(h.readUInt16LE(o + 8), db.nationName(t % db.nations.length));
} return out; };
(0, node_test_1.test)("2.2: the clean database can bring six old nations back", { skip }, () => {
    const l = api.oldNationChoices(CLEAN);
    strict_1.default.deepEqual(l.map(c => c.key + " " + c.state), ["soviet ready", "west ready", "east ready", "czechoslovakia ready", "yugoslavia ready", "zaire ready"]);
    strict_1.default.equal(l[0].parts.length, 14);
    strict_1.default.equal(l[2].place, "Finland");
    strict_1.default.equal(l[3].place, "South Korea");
    strict_1.default.equal(l[4].place, "Croatia");
});
(0, node_test_1.test)("2.2: Soviet Union with everybody, titles by year, counters right", { skip }, () => {
    const d = copy(), was = new database_1.Database(d), r0 = count(was, "Russia"), u0 = count(was, "Ukraine");
    let told = [], euro = "";
    const r = api.writeOldNation(d, { key: "soviet", merge: true, rename: true }, (x, e) => { told = x; euro = e; }), db = new database_1.Database(d), s = count(db, "Soviet Union");
    strict_1.default.ok(told.some(x => x.kind === "nation" && x.from === "Russia" && x.to === "Soviet Union"));
    strict_1.default.ok(told.some(x => x.from === "Soviet Union" && x.to === "Russia"));
    strict_1.default.ok(euro && /\*Soviet Union/.test(euro) && !/\*Ukraine/.test(euro));
    strict_1.default.equal(nationOf(db, "Dinamo Kiev"), "Soviet Union");
    strict_1.default.equal(s.clubs, r0.clubs + r.clubs);
    strict_1.default.ok(r.people >= u0.people && s.people >= r0.people + r.people);
    for (const n of ["Soviet Union", "Ukraine", "Russia"]) {
        const c = count(db, n);
        strict_1.default.deepEqual([c.clubs, c.people], c.says, n);
    }
    strict_1.default.deepEqual([count(db, "Ukraine").clubs, count(db, "Ukraine").people], [0, 0]);
    strict_1.default.ok(db.comps.includes("Soviet Top League") && !db.comps.includes("Russian Premier Division"));
    strict_1.default.throws(() => api.writeOldNation(d, { key: "soviet", merge: true }), /already/);
});
(0, node_test_1.test)("2.2: West Germany keeps the titles until 1990, Germany those after it, and East Germany has its clubs", { skip }, () => {
    const d = copy();
    api.writeOldNation(d, { key: "west", rename: true });
    const r = api.writeOldNation(d, { key: "east" }), db = new database_1.Database(d), w = winners(d, /^FIFA World Cup$/);
    for (const y of [1954, 1974, 1990])
        strict_1.default.equal(w.get(y), "West Germany", String(y));
    strict_1.default.equal(winners(d, /^European Football Championship$/).get(1996), "Germany");
    strict_1.default.equal(r.source, "West Germany");
    strict_1.default.equal(nationOf(db, "FC Hansa Rostock"), "East Germany");
    strict_1.default.equal(nationOf(db, "FC Bayern München"), "West Germany");
    strict_1.default.equal(db.nbuf.readInt32LE(db.nations.indexOf("East Germany") * NATION + 113), db.nbuf.readInt32LE(db.nations.indexOf("West Germany") * NATION + 113));
});
(0, node_test_1.test)("2.2: Kastoria is Greek again and only once", { skip }, () => {
    const d = copy(), l = api.clubsWithoutNation(d), k = l.find(c => c.name === "Kastoria"), n = count(new database_1.Database(d), "Greece");
    strict_1.default.deepEqual([k.nation, k.why], ["Greece", "titles"]);
    strict_1.default.ok(l.length > 1500);
    strict_1.default.throws(() => api.wakeClubs(d, [{ club: k.id, nation: "Atlantis" }]), /not in the database/);
    strict_1.default.throws(() => api.wakeClubs(d, [{ club: k.id, nation: "Soviet Union" }]), /switched off/);
    api.wakeClubs(d, [{ club: k.id, nation: "Greece" }]);
    const db = new database_1.Database(d), g = count(db, "Greece");
    strict_1.default.equal(nationOf(db, "Kastoria"), "Greece");
    strict_1.default.equal(g.clubs, n.clubs + 1);
    strict_1.default.equal(g.says[0], n.says[0] + 1);
    strict_1.default.ok(db.cbuf.readInt16LE(k.id * CLUB + S.C_REP) > 0);
    strict_1.default.equal(api.clubsWithoutNation(d).length, l.length - 1);
    strict_1.default.throws(() => api.wakeClubs(d, [{ club: k.id, nation: "Greece" }]), /has a nation already/);
});
(0, node_test_1.test)("2.2: the European cups fill up, with the numbers of the game or with new ones", { skip }, () => {
    strict_1.default.deepEqual(api.europeanPlaces(new Array(51).fill(20)).rounds, [16, 18, 19, 18]);
    strict_1.default.equal(api.euroPlacesPatch(new database_1.Database(CLEAN)).patch, null);
    const d = copy();
    for (const key of ["soviet", "yugoslavia"])
        api.writeOldNation(d, { key, merge: true });
    const e = api.euroPlacesPatch(new database_1.Database(d));
    strict_1.default.equal(e.short, false);
    strict_1.default.ok(e.patch && e.patch.bytes.length > 0);
});
