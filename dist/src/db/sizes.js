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
exports.sizedPlaces = exports.isSizePatch = void 0;
exports.changedSizes = changedSizes;
exports.sizeChoices = sizeChoices;
exports.previewSizes = previewSizes;
exports.writeSizes = writeSizes;
// League Sizes: the leagues of a nation with the numbers of clubs of 1980-81 (Germany: 1981-82, the first season with one Second Division, of 20 clubs).
//
// The league code of the exe holds the number of clubs, the number of rounds and the date of every round of a division. The changes of the exe are in
// sizesdata.json (file offsets of the original 3.9.68 exe, old and new bytes): the counts, the memory for them, the dates of the rounds, and the cups that
// take all the clubs of a division. Where a division gets more rounds, its long list of date calls is replaced, in its own place, by a short loop that reads
// the rounds from a table: no section is added and no empty space is used. Here the clubs are moved so that every division has exactly the clubs that the
// league code asks for: the best clubs of a division go up and the weakest go down, no more than needed.
//
// Every size here was checked for the seasons 1950 to 2060 (no two rounds on one day, no write past a memory block) and played for several seasons in the
// Game Test Harness. The tables, the loop and the dates are our own work. Credits: Cam F, bruebous and Saturn (champman0102 forum) showed that league sizes
// can be changed; maxevans60's function map (CC BY 4.0) and the Bosman Edition source for what the league code reads; Lucas Pacheco and contributors' CM0102 Rust (MIT).
const binary_1 = require("./binary");
const database_1 = require("./database");
const config_1 = require("./config");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const text_1 = require("./text");
const S = __importStar(require("./schema"));
const DATA = __importStar(require("./sizesdata.json"));
const PLACES = (DATA.default ?? DATA);
const CO = 107, CLUB = S.CLUB_SIZE, ID = "league-size:";
const reserveSide = (s) => /(\s(b|ii|iii|2|3|c)|reserves?|\su-?\d\d|amateure?)$/i.test(s.trim());
/** true for the exe changes that belong to league sizes */
const isSizePatch = (id) => id.startsWith(ID);
exports.isSizePatch = isSizePatch;
/** the places whose sizes are changed, from the ids of the exe changes that wait */
const sizedPlaces = (ids) => ids.filter(exports.isSizePatch).map(i => i.slice(ID.length)).filter(p => PLACES[p]);
exports.sizedPlaces = sizedPlaces;
/** how many clubs the league code needs in each changed division, by the name the original exe looks for (for CONFIG.divisionClubs) */
function changedSizes(places) {
    const m = new Map();
    for (const p of places)
        for (const t of PLACES[p]?.tiers ?? [])
            for (const [d, n, s] of t)
                if (s !== null && s !== n)
                    m.set((0, binary_1.norm)(d), s);
    return m;
}
function names(dir) { try {
    const j = JSON.parse(fs.readFileSync(path.join(dir, "builder_names.json"), "utf8"));
    return { patches: (Array.isArray(j.patches) ? j.patches : []).map((p) => String(p?.id ?? "")) };
}
catch {
    return { patches: [] };
} }
class Work {
    constructor(dir) {
        this.comps = new Map();
        this.count = new Map();
        const j = (0, database_1.readJournal)(dir);
        if (j)
            throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`);
        this.db = new database_1.Database(dir);
        if (this.db.problems.length)
            throw new binary_1.CMError("the database is damaged: " + this.db.problems.join("; "));
        const f = path.join(dir, "club_comp.dat");
        if (!fs.existsSync(f))
            throw new binary_1.CMError("club_comp.dat is not in the database folder");
        this.cc = fs.readFileSync(f);
        for (let i = 0; (i + 1) * CO <= this.cc.length; i++) {
            const n = (0, binary_1.norm)(config_1.CONFIG.originalName("comp", (0, text_1.decodeText)(this.cc, i * CO + 4, 51)));
            if (!this.comps.has(n))
                this.comps.set(n, i);
        }
        for (let c = 0; c < this.db.nDom; c++)
            this.count.set(this.div(c), (this.count.get(this.div(c)) ?? 0) + 1);
        this.on = new Set((0, exports.sizedPlaces)(names(dir).patches));
    }
    div(c) { return this.db.cbuf.readInt32LE(c * CLUB + S.C_DIV); }
    nat(c) { return this.db.cbuf.readInt32LE(c * CLUB + S.C_NATION); }
    rep(c) { return this.db.cbuf.readInt16LE(c * CLUB + S.C_REP); }
    id(name) { return this.comps.get((0, binary_1.norm)(name)) ?? -1; }
    name(id) { return id < 0 ? "" : (0, text_1.decodeText)(this.cc, id * CO + 4, 51); }
    /** the nation that plays in this place, -1 = the database lacks a division */
    holder(p) { const ids = p.tiers.flat().map(([d]) => this.id(d)); if (ids.some(i => i < 0))
        return -1; const n = this.cc.readInt32LE(ids[0] * CO + 93); return ids.every(i => this.cc.readInt32LE(i * CO + 93) === n) ? n : -1; }
}
/** the nations whose league sizes can change */
function sizeChoices(dir) {
    const w = new Work(dir);
    return Object.entries(PLACES).map(([place, p]) => {
        const n = w.holder(p), lost = p.tiers.flat().find(([d]) => w.id(d) < 0);
        const divisions = p.tiers.flat().filter(([, a]) => a !== null).map(([d, normal, size, game]) => ({ name: w.name(w.id(d)) || d, clubs: w.count.get(w.id(d)) ?? 0, normal, size, game: game ?? normal }));
        return { place, nation: n < 0 ? place : w.db.nationName(n), season: p.season ?? "1980-81", divisions, on: w.on.has(place), why: n >= 0 ? "" : lost ? `the database does not have the competition "${lost[0]}"` : "its divisions belong to different nations" };
    });
}
/** moves the clubs of one place, in memory */
function deal(w, place, on) {
    const p = PLACES[place];
    if (!p)
        throw new binary_1.CMError(`the league sizes of "${place}" cannot change`);
    const nat = w.holder(p);
    if (nat < 0)
        throw new binary_1.CMError(`the database lacks a division of the league of ${place}: make the database fit the game first (Adapt To CM0102 in CM Database Tool)`);
    const nation = w.db.nationName(nat), all = Array.from({ length: w.db.nDom }, (_, c) => c), from = new Map(), before = new Map(w.count), known = new Set(p.tiers.flat().map(([d]) => w.id(d)));
    const side = (c) => reserveSide(w.db.clubNames[c]), at = (d) => w.count.get(d) ?? 0;
    const best = (l) => l.filter(c => !side(c)).sort((a, b) => w.rep(b) - w.rep(a) || a - b), inDiv = (d) => all.filter(c => w.div(c) === d);
    const move = (c, to) => { const f = w.div(c); if (!from.has(c))
        from.set(c, f); w.count.set(f, at(f) - 1); w.count.set(to, at(to) + 1); w.db.cbuf.writeInt32LE(to, c * CLUB + S.C_DIV); };
    const tiers = p.tiers.map(t => t.map(([d, normal, size]) => ({ id: w.id(d), want: on ? size : normal })));
    let lower = p.lower.map(d => w.id(d)).filter(d => d >= 0);
    if (!lower.length)
        lower = [w.id("A Lower Division")].filter(d => d >= 0);
    const below = (t) => tiers[t + 1] ?? lower.map(id => ({ id, want: null }));
    tiers.forEach((tier, t) => {
        for (const d of tier) {
            if (d.want === null)
                continue;
            while (at(d.id) > d.want) { // the weakest club goes to the division below that has most room
                const l = best(inDiv(d.id)), all0 = inDiv(d.id).filter(side), c = all0[all0.length - 1] ?? l[l.length - 1], to = below(t).slice().sort((a, b) => (at(a.id) - (a.want ?? 0)) - (at(b.id) - (b.want ?? 0)))[0];
                if (!to)
                    throw new binary_1.CMError(`there is no division below ${w.name(d.id)} for the clubs that leave it`);
                move(c, to.id);
            }
            while (at(d.id) < d.want) { // the best club of the division below comes up, from the one that has most clubs
                let l = [];
                for (const b of below(t).slice().sort((a, b) => (at(b.id) - (b.want ?? 0)) - (at(a.id) - (a.want ?? 0)))) {
                    l = best(inDiv(b.id));
                    if (l.length)
                        break;
                }
                if (!tiers[t + 1]) {
                    l = best(all.filter(c => w.nat(c) === nat && !known.has(w.div(c))));
                } // below the last tier: any other club of the nation
                for (let u = t + 2; !l.length && u <= tiers.length; u++)
                    l = tiers[u] ? best(tiers[u].flatMap(x => inDiv(x.id))) : best(all.filter(c => w.nat(c) === nat && !known.has(w.div(c))));
                if (!l.length)
                    throw new binary_1.CMError(`${nation} has too few clubs: ${w.name(d.id)} needs ${d.want} and has ${at(d.id)}`);
                move(l[0], d.id);
            }
        }
    });
    const divisions = tiers.flat().map(d => ({ name: w.name(d.id), before: before.get(d.id) ?? 0, after: at(d.id) })), fixed = p.tiers.flat().filter(([, a, b]) => a !== b);
    const moves = [...from].filter(([c, f]) => w.div(c) !== f).map(([c, f]) => ({ club: w.db.clubNames[c], from: w.name(f), to: w.name(w.div(c)) }));
    return { place, nation, on, divisions, moves, id: ID + place, patch: { id: ID + place, note: `${nation}: ${fixed.map(([d, , s]) => `${w.name(w.id(d))} ${s}`).join(", ")} clubs`, bytes: p.bytes } };
}
function check(w, list) {
    if (!list.length)
        throw new binary_1.CMError("choose at least one nation");
    const seen = new Set();
    for (const a of list) {
        if (seen.has(a.place))
            throw new binary_1.CMError(`${a.place} is there twice`);
        seen.add(a.place);
        if (w.on.has(a.place) === a.on && a.on)
            throw new binary_1.CMError(`${a.place} has these league sizes already`);
    }
}
/** what would change; nothing is written */
function previewSizes(dir, list) { const w = new Work(dir); check(w, list); return list.map(a => deal(w, a.place, a.on)); }
/** Moves the clubs, in one write. The caller puts the changes of the exe (`patch`) with the others, or takes them out when `on` is false. */
function writeSizes(dir, list) {
    const w = new Work(dir);
    check(w, list);
    const reports = list.map(a => deal(w, a.place, a.on));
    let backup = "";
    if (reports.some(r => r.moves.length)) {
        w.db.dirty.add("club.dat");
        backup = w.db.save() ?? "";
    }
    const c = new Work(dir);
    for (const a of list)
        for (const [d, normal, size] of PLACES[a.place].tiers.flat()) {
            const want = a.on ? size : normal, n = c.count.get(c.id(d)) ?? 0;
            if (want !== null && n !== want)
                throw new binary_1.CMError(`verification failed (${c.name(c.id(d))} has ${n} clubs instead of ${want}) - restore the backup ${backup}!`);
        }
    return { reports, backup };
}
