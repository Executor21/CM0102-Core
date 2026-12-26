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
Object.defineProperty(exports, "__esModule", { value: true });
exports.clubsWithoutNation = clubsWithoutNation;
exports.wakeClub = wakeClub;
exports.wakeClubs = wakeClubs;
// Clubs without a nation. The database keeps old clubs (Kastoria, 1.FC Lok Leipzig in some releases ...) for the career histories and the lists of
// winners: they have a name and nothing else. With a nation such a club plays again: the nation is all that the game needs, it makes up the people.
// It gets no division, because most leagues need a fixed number of clubs.
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const binary_1 = require("./binary");
const database_1 = require("./database");
const S = __importStar(require("./schema"));
const CLUB = S.CLUB_SIZE, NATION = S.NATION_SIZE, COMP = S.COMP_SIZE, CH = 26;
const file = (dir, f) => { const p = path.join(dir, f); return fs.existsSync(p) ? fs.readFileSync(p) : Buffer.alloc(0); };
const NO_WORDS = new Set(["fc", "afc", "cf", "fk", "sc", "sv", "ac", "as", "sk", "nk", "ks", "club", "de", "the", "town", "city", "united", "football", "sport", "sporting", "athletic", "atletico", "deportivo", "real", "union", "racing", "olympique", "stade", "dinamo", "dynamo", "spartak", "lokomotiv"]);
const words = (s) => (0, binary_1.norm)(s).split(/[^a-z0-9à-ÿ]+/).filter(w => w.length > 3 && !NO_WORDS.has(w) && !/^\d+$/.test(w));
const lost = (db, c) => { const n = db.cbuf.readInt32LE(c * CLUB + S.C_NATION); return n < 0 || n >= db.nations.length; };
/** every club without a nation, with the nation that fits */
function clubsWithoutNation(dir) {
    const db = new database_1.Database(dir), ids = [];
    for (let c = 0; c < db.nDom; c++)
        if (lost(db, c) && db.clubNames[c].trim())
            ids.push(c);
    const set = new Set(ids), votes = new Map(), titles = new Map(), last = new Map(), men = new Map(), alive = (n) => n >= 0 && n < db.nations.length && db.nbuf.readInt32LE(n * NATION + 113) >= 0;
    const add = (m, c, n) => { const x = m.get(c) ?? m.set(c, new Map()).get(c); x.set(n, (x.get(n) ?? 0) + 1); }, top = (m) => [...(m ?? [])].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    const h = file(dir, "club_comp_history.dat"), cc = file(dir, "club_comp.dat");
    for (let i = 0; i + CH <= h.length; i += CH)
        for (const k of [10, 14, 18]) {
            const c = h.readInt32LE(i + k);
            if (!set.has(c))
                continue;
            const comp = h.readInt32LE(i + 4), y = h.readUInt16LE(i + 8), n = comp >= 0 && (comp + 1) * COMP <= cc.length ? cc.readInt32LE(comp * COMP + 93) : -1;
            titles.set(c, (titles.get(c) ?? 0) + 1);
            if (!last.has(c) || last.get(c)[1] <= y)
                last.set(c, [comp, y]);
            if (alive(n))
                add(votes, c, n);
        }
    const sh = file(dir, "staff_history.dat");
    for (let i = 0; i + 17 <= sh.length; i += 17) {
        const c = sh.readInt32LE(i + 10);
        if (!set.has(c))
            continue;
        const s = sh.readInt32LE(i + 4), n = s >= 0 && s < db.nStaff ? db.sbuf.readInt32LE(s * db.L.size + S.S_NATION1) : -1;
        if (alive(n))
            add(men, c, n);
    }
    const st = file(dir, "stadium.dat"), ci = file(dir, "city.dat"), similar = new Map();
    const same = (n, name) => {
        let m = similar.get(n);
        if (!m) {
            m = new Map();
            for (let c = 0; c < db.nDom; c++)
                if (db.cbuf.readInt32LE(c * CLUB + S.C_NATION) === n)
                    for (const w of words(db.clubNames[c])) {
                        const o = m.get(w);
                        if (o === undefined || db.cbuf.readInt16LE(c * CLUB + S.C_REP) > db.cbuf.readInt16LE(o * CLUB + S.C_REP))
                            m.set(w, c);
                    }
            similar.set(n, m);
        }
        for (const w of words(name).sort((a, b) => b.length - a.length))
            if (m.has(w))
                return db.clubNames[m.get(w)];
        return "";
    };
    return ids.map(c => {
        const s = db.cbuf.readInt32LE(c * CLUB + 105), k = s >= 0 && (s + 1) * 78 <= st.length ? st.readInt32LE(s * 78 + 56) : -1, town = k >= 0 && (k + 1) * 56 <= ci.length ? ci.readInt32LE(k * 56 + 31) : -1, v = top(votes.get(c)), p = top(men.get(c)), all = [...(men.get(c)?.values() ?? [])].reduce((a, b) => a + b, 0);
        const [n, why] = v ? [v[0], "titles"] : alive(town) ? [town, "stadium"] : p && p[1] * 2 > all ? [p[0], "people"] : [-1, ""], l = last.get(c);
        return { id: c, name: db.clubNames[c], nation: db.nationName(n), why, titles: titles.get(c) ?? 0, last: l ? `${db.compName(l[0])} ${l[1]}`.trim() : "", people: all, like: n >= 0 ? same(n, db.clubNames[c]) : "" };
    }).sort((a, b) => b.titles - a.titles || b.people - a.people || a.name.localeCompare(b.name));
}
/** A club without a nation gets one, in memory: the counter of the nation follows, a number that means nothing goes, and a club without reputation gets the lowest of its nation. */
function wakeClub(db, club, nation) {
    const o = club * CLUB, b = db.cbuf;
    if (b.readInt16LE(o + S.C_REP) <= 0) {
        let least = 0;
        for (let c = 0; c < db.nDom; c++)
            if (b.readInt32LE(c * CLUB + S.C_NATION) === nation) {
                const r = b.readInt16LE(c * CLUB + S.C_REP);
                if (r > 0 && (!least || r < least))
                    least = r;
            }
        b.writeInt16LE(least || 500, o + S.C_REP);
    }
    for (const k of [S.C_DIV, S.C_LASTDIV, S.C_RESDIV]) {
        const d = b.readInt32LE(o + k);
        if (d < 0 || d >= db.comps.length)
            b.writeInt32LE(-2, o + k);
    }
    const at = nation * NATION + S.N_CLUBS;
    b.writeInt32LE(nation, o + S.C_NATION);
    db.nbuf.writeInt16LE(db.nbuf.readInt16LE(at) + 1, at);
    db.dirty.add("club.dat");
    db.dirty.add("nation.dat");
}
/** gives clubs their nation, as one change */
function wakeClubs(dir, list) {
    const j = (0, database_1.readJournal)(dir);
    if (j)
        throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`);
    const db = new database_1.Database(dir);
    if (db.problems.length)
        throw new binary_1.CMError("the database is damaged: " + db.problems.join("; "));
    if (!list.length)
        throw new binary_1.CMError("choose at least one club");
    const want = new Map();
    for (const x of list) {
        const n = db.nationId.get((0, binary_1.norm)(x.nation));
        if (!Number.isInteger(x.club) || x.club < 0 || x.club >= db.nDom)
            throw new binary_1.CMError(`club ${x.club} does not exist`);
        if (!lost(db, x.club))
            throw new binary_1.CMError(`${db.clubNames[x.club]} has a nation already`);
        if (!x.nation.trim())
            throw new binary_1.CMError(`choose a nation for ${db.clubNames[x.club]}`);
        if (n === undefined)
            throw new binary_1.CMError(`nation "${x.nation}" is not in the database`);
        if (db.nbuf.readInt32LE(n * NATION + 113) < 0)
            throw new binary_1.CMError(`${db.nations[n]} is switched off in this database: choose a nation that plays`);
        want.set(x.club, n);
    }
    for (const [c, n] of want)
        wakeClub(db, c, n);
    const backup = db.save() ?? "", c = new database_1.Database(dir);
    for (const [k, n] of want)
        if (c.cbuf.readInt32LE(k * CLUB + S.C_NATION) !== n)
            throw new binary_1.CMError(`verification failed for ${c.clubNames[k]} - restore the backup ${backup}!`);
    return { clubs: want.size, notes: [`${want.size} club${want.size > 1 ? "s have" : " has"} a nation again.`], backup };
}
