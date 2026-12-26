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
exports.isSwapPatch = void 0;
exports.swapChoices = swapChoices;
exports.previewNationSwap = previewNationSwap;
exports.swapNations = swapNations;
exports.checkSwap = checkSwap;
exports.placeOfNation = placeOfNation;
exports.orderWith = orderWith;
exports.redealLeague = redealLeague;
exports.previewLeagueSwap = previewLeagueSwap;
exports.swapLeagues = swapLeagues;
// Swap League / Nation: a nation takes the place of another one that the game can play, or two divisions of a nation change their clubs.
//
// How it works (one database write, no exe is written here):
//  - the clubs of the new nation are dealt into divisions of exactly the sizes that the league code of the old one needs;
//  - the competitions and awards the league code looks for by name get rows of the new nation (its own row where there is one, a new row otherwise):
//    they come back as `renames` (from = the name the original exe looks for, to = the name in the database);
//  - the league code asks "is this club of nation X?" at a few fixed places: they come back as `patches` (file offsets, old and new bytes).
//    Only the places of the league itself, its awards, its discipline and transfer rules and the list of playable nations change. National teams,
//    qualifiers, foreigners, new players and money stay with the real nation.
//  - a place can change hands again and again (Israel takes the place of Holland, then Holland the place of Denmark ...): who holds each place is read
//    from the exe changes that wait in builder_names.json, and every swap returns the changes of ALL places, always against the original exe.
//
// Credits: the idea of changing only these places is Saturn's (champman0102 forum, "Offsets" topic; his 11 places for Northern Ireland are the same as ours),
// hodgy and Alan_v2 ("Other League Patches" topic: Northern Ireland to Switzerland / Austria and Poland to Czech Republic use the same places),
// Footballer's offset lists, John Locke's JL Collection and Flex 2 (idea of the nation and competition swappers, no code used), Lucas Pacheco and
// contributors' CM0102 Rust (MIT) and maxevans60's function map (CC BY 4.0) for what the league code reads.
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const binary_1 = require("./binary");
const database_1 = require("./database");
const text_1 = require("./text");
const S = __importStar(require("./schema"));
const editor_1 = require("./editor");
const config_1 = require("./config");
const DATA = __importStar(require("./swapdata.json"));
/** The list of leagues has no national cup for these places (their own nations never play in Europe). UefaSeeding::assign_uefa_cup_places (0x904580) looks for the
 *  winner of that cup and, without one, shows an error box again and again: here it goes on to the next club of the league, as it does for a nation without a league. */
const NO_CUP = ["Japan", "Australia"], UEFA_NO_CUP = { at: 0x504819, old: "8d4c24588d", new: "e90a030000" };
const RAW = DATA.default ?? DATA;
const SLOTS = RAW.slots, NATION_KEYS = RAW.nationKeys;
/** the divisions of a place with the clubs they need now (League Sizes can have changed them): the difference goes to the last rows of the division */
function shapeOf(slot) {
    const out = slot.shape.map(x => [...x]), rows = new Map();
    for (const x of out)
        rows.set(x[0], [...rows.get(x[0]) ?? [], x]);
    for (const [d, l] of rows) {
        const n = l.reduce((t, x) => t + x[2], 0);
        let more = config_1.CONFIG.divisionClubs(d, n) - n;
        for (let i = l.length - 1; more && i >= 0; i--) {
            const k = Math.max(more, -l[i][2]);
            l[i][2] += k;
            more -= k;
        }
    }
    return out;
}
/** the club cups of Asia and Oceania ask for the league and the cup of these nations: file offsets of the operands */
const CONTINENTAL = RAW.continental;
/** other spellings the exe takes for an award */
const AWARD_SPELLINGS = RAW.awardSpellings;
/** playable nations whose league code needs things that another nation cannot have */
const NOT_SAFE = {
    Argentina: "its relegation counts the points of three seasons of its own clubs",
    Brazil: "its state leagues need clubs of 13 Brazilian regions",
    England: "its cups and the FA Trophy choose their clubs with rules made for English clubs",
    "Republic of Ireland": "its Leinster Senior Cup needs an exact number of clubs from fixed cities",
    "United States": "the clubs of its league are fixed by name in the exe",
    Wales: "its Premier Cup always takes Cardiff, Swansea, Wrexham and Merthyr",
};
/** nations whose clubs cannot change divisions with each other */
const FIXED_DIVISIONS = ["brazil", "united states", "republic of ireland"];
// ---------------------------------------------------------------- small helpers
const CLUB = S.CLUB_SIZE, NATION = S.NATION_SIZE, CO = 107, SC = 101, CH = 26, CITY = 56;
const T_CLUB = 0, T_STAFFCOMP = 11, T_CLUBCOMP = 12, NONE = -2, SHARED_LOWER = "A Lower Division";
/** places of the club record for people and other lists, empty in a new club (same as build.ts) */
const CLUB_EMPTY = [[155, 6], [191, 1], [195, 3], [207, 1], [211, 1], [215, 50], [415, 5], [435, 7], [463, 3], [480, 20]];
const low = (s) => String(s ?? "").trim().toLowerCase();
const hex4 = (v) => { const b = Buffer.alloc(4); b.writeUInt32LE(v, 0); return b.toString("hex"); };
const has2 = (s) => s.includes("2");
/** reserve sides ("Ajax B", "Club II", "Club 2", "Club Reserves", "Club U21") */
const isReserveSide = (s) => /(\s(b|ii|iii|2|3|c)|reserves?|\su-?\d\d|amateure?)$/i.test(s.trim());
const readFile = (dir, f) => { const p = path.join(dir, f); if (!fs.existsSync(p))
    throw new binary_1.CMError(`${f} is not in the database folder`); return Buffer.from(fs.readFileSync(p)); };
/** true for the exe changes that belong to swaps (version 2.4 wrote "swap-nation:Holland>Israel", one for each swap) */
const isSwapPatch = (id) => /^swap-(nation|place|cups):/.test(id);
exports.isSwapPatch = isSwapPatch;
function readLog(dir, given) {
    let j = given ?? {};
    if (!given)
        try {
            j = JSON.parse(fs.readFileSync(path.join(dir, "builder_names.json"), "utf8"));
        }
        catch { /* no name was changed yet */ }
    const ren = Array.isArray(j.renames) ? j.renames : [];
    const now = new Map();
    for (const p of Array.isArray(j.patches) ? j.patches : [])
        if ((0, exports.isSwapPatch)(String(p?.id)))
            for (const b of p.bytes ?? [])
                now.set(b.at, String(b.new).toLowerCase());
    const byKey = new Map(Object.entries(NATION_KEYS).map(([n, v]) => [hex4(v), n]));
    return {
        current: (k, o) => ren.find(r => r.kind === k && low(r.from) === low(o))?.to ?? o,
        original: (k, n) => ren.find(r => r.kind === k && low(r.to) === low(n))?.from ?? n,
        holders: new Map(Object.entries(SLOTS).map(([k, s]) => [k, byKey.get(now.get(s.sites[0]) ?? "") ?? low(k)])),
    };
}
/** the files of a swap, read once; nothing is written before Database.save() */
class Work {
    constructor(dir, given) {
        this.dir = dir;
        this.newComps = [];
        this.newAwards = [];
        this.newClubs = [];
        this.newHistory = [];
        this.compNames = new Set();
        this.awardNames = new Set();
        this.clubNames = new Set();
        this.warnings = [];
        const j = (0, database_1.readJournal)(dir);
        if (j)
            throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`);
        this.db = new database_1.Database(dir);
        if (this.db.problems.length)
            throw new binary_1.CMError("the database is damaged: " + this.db.problems.join("; "));
        this.cc = readFile(dir, "club_comp.dat");
        this.nc = readFile(dir, "nation_comp.dat");
        this.sc = readFile(dir, "staff_comp.dat");
        this.ch = readFile(dir, "club_comp_history.dat");
        this.city = readFile(dir, "city.dat");
        this.log = readLog(dir, given);
        for (const b of [this.cc, this.nc])
            for (let o = 0; o + CO <= b.length; o += CO)
                this.compNames.add((0, binary_1.norm)((0, text_1.decodeText)(b, o + 4, 51)));
        for (let o = 0; o + SC <= this.sc.length; o += SC)
            this.awardNames.add((0, binary_1.norm)((0, text_1.decodeText)(this.sc, o + 4, 51)));
        for (let i = 0; i < this.db.nDom; i++) {
            this.clubNames.add((0, binary_1.norm)(this.db.clubNames[i]));
            this.clubNames.add((0, binary_1.norm)(this.db.clubShort[i]));
        }
    }
    get nComp() { return this.cc.length / CO; }
    comp(id) { return id < this.nComp ? this.cc.subarray(id * CO, id * CO + CO) : this.newComps[id - this.nComp]; }
    compName(id) { return (0, text_1.decodeText)(this.comp(id), 4, 51); }
    findComp(names) {
        for (const n of names)
            for (let i = 0; i < this.nComp; i++)
                if ((0, binary_1.norm)(this.compName(i)) === (0, binary_1.norm)(n))
                    return i;
        return -1;
    }
    findAward(name) { for (let i = 0; i * SC < this.sc.length; i++)
        if ((0, binary_1.norm)((0, text_1.decodeText)(this.sc, i * SC + 4, 51)) === (0, binary_1.norm)(name))
            return i; return -1; }
    /** the award the exe finds when it looks for `key` */
    awardOf(key) { for (const n of [this.log.current("award", key), key, ...AWARD_SPELLINGS[key] ?? []]) {
        const i = this.findAward(n);
        if (i >= 0)
            return i;
    } return -1; }
    clubsOf(nation) { const r = []; for (let i = 0; i < this.db.nDom; i++)
        if (this.c32(i, S.C_NATION) === nation)
            r.push(i); return r; }
    c32(club, o) { return this.db.cbuf.readInt32LE(club * CLUB + o); }
    rep(club) { return this.db.cbuf.readInt16LE(club * CLUB + S.C_REP); }
    nationId(name) { const n = this.db.nationId.get((0, binary_1.norm)(name)); if (n === undefined)
        throw new binary_1.CMError(`nation "${name}" is not in the database`); return n; }
    n32(nation, o) { return this.db.nbuf.readInt32LE(nation * NATION + o); }
}
// ---------------------------------------------------------------- what can be swapped
/** Why the places cannot be shared like this, "" = they can. European cups take only clubs of European nations and the Asian ones ask for the nation too,
 *  but the Oceania Club Championship always takes the champion of the league in Australia's place. */
function conflict(w, holders) {
    const key = holders.get("Australia"), n = rowOf(w, key);
    if (key === "australia" || n < 0 || w.n32(n, 113) === w.n32(homeOf(w, "Australia"), 113) || [...holders.values()].includes("australia"))
        return "";
    return `${w.db.nations[n]} cannot have the place of Australia while Australia has no league: the Oceania Club Championship would take the champion of ${w.db.nations[n]}. Let the two change places, or give Australia another place first`;
}
/** the row of the nation that the exe calls `key` (any spelling of capitals), -1 = not in the database */
const rowOf = (w, key) => w.db.nationId.get((0, binary_1.norm)(w.log.current("nation", key))) ?? -1;
function homeOf(w, slot) { const n = rowOf(w, slot); if (n < 0)
    throw new binary_1.CMError(`nation "${w.log.current("nation", slot)}" is not in the database`); return n; }
/** what the database lacks for the league system of a place, "" = nothing */
function missing(w, slotKey, holder) {
    const s = SLOTS[slotKey];
    for (const [n, alt] of s.comps) {
        const row = w.findComp([w.log.current("comp", n), n, ...alt]);
        if (row < 0 || w.comp(row).readInt32LE(93) !== holder)
            return `the database does not have the competition "${n}" of ${w.db.nations[holder]}`;
    }
    for (const [d, r] of shapeOf(s))
        for (const n of [d, r])
            if (n && !s.comps.some(c => c[0] === n) && w.findComp([w.log.current("comp", n), n]) < 0)
                return `the database does not have the competition "${n}"`;
    for (const n of s.awards)
        if (w.awardOf(n) < 0)
            return `the database does not have the award "${n}"`;
    return "";
}
/** everything that can really be chosen in the window: nations with the nations they can change with, and divisions that can change clubs */
function swapChoices(dir) {
    const w = new Work(dir), { db, log } = w, others = [], places = new Map();
    for (const [k, why] of Object.entries(NOT_SAFE))
        others.push({ nation: log.current("nation", k), why });
    for (const [k, key] of log.holders) {
        const n = rowOf(w, key), why = n < 0 ? "it is not in the database" : missing(w, k, n);
        if (why)
            others.push({ nation: n < 0 ? log.current("nation", k) : db.nations[n], why });
        else
            places.set(n, k);
    }
    const lost = new Set(others.map(x => low(x.nation))), known = [];
    for (const key of Object.keys(NATION_KEYS)) {
        const n = rowOf(w, key);
        if (n >= 0 && w.n32(n, 113) >= 0 && !lost.has(low(db.nations[n])) && !known.includes(n))
            known.push(n);
    }
    const count = new Map();
    for (let i = 0; i < db.nDom; i++) {
        const n = w.c32(i, S.C_NATION);
        count.set(n, (count.get(n) ?? 0) + 1);
    }
    const id = (n) => low(log.original("nation", db.nations[n])), oceania = (n) => places.get(n) === "Australia" || id(n) === "australia";
    const can = (a, b) => {
        if (a === b || !(places.has(a) || places.has(b)))
            return false;
        if (!oceania(a) && !oceania(b) && log.holders.get("Australia") === "australia")
            return true;
        const after = new Map(log.holders);
        if (places.has(a))
            after.set(places.get(a), id(b));
        if (places.has(b))
            after.set(places.get(b), id(a));
        return !conflict(w, after);
    };
    const sorted = (l) => l.sort((a, b) => a.localeCompare(b));
    const nations = known.map(n => ({ nation: db.nations[n], place: places.has(n) ? log.current("nation", places.get(n)) : "", clubs: count.get(n) ?? 0, partners: sorted(known.filter(m => can(n, m)).map(m => db.nations[m])) }))
        .filter(x => x.partners.length).sort((a, b) => a.nation.localeCompare(b.nation));
    // divisions: only those with a club that can move, of a nation that has two or more of them
    const movable = new Map();
    for (let i = 0; i < db.nDom; i++) {
        const d = w.c32(i, S.C_DIV);
        if (d >= 0 && d < w.nComp && w.c32(i, S.C_NATION) === w.comp(d).readInt32LE(93) && !isReserveSide(db.clubNames[i]))
            movable.set(d, (movable.get(d) ?? 0) + 1);
    }
    const divs = [...movable].map(([d, clubs]) => ({ name: w.compName(d), nat: w.comp(d).readInt32LE(93), clubs })).filter(x => x.nat >= 0 && !FIXED_DIVISIONS.includes(low(log.original("nation", db.nations[x.nat]))));
    const divisions = divs.filter(x => divs.some(y => y !== x && y.nat === x.nat)).map(x => ({ name: x.name, nation: db.nations[x.nat], clubs: x.clubs })).sort((a, b) => a.nation.localeCompare(b.nation) || a.name.localeCompare(b.name));
    return { nations, others: others.sort((a, b) => a.nation.localeCompare(b.nation)), divisions };
}
function resolve(w, a) {
    const { log } = w, from = w.nationId(a.slot), to = w.nationId(a.nation), key = (n) => low(log.original("nation", w.db.nations[n]));
    const placeOf = (n) => [...log.holders].find(([, k]) => k === key(n))?.[0], unsafe = (n) => Object.keys(NOT_SAFE).find(k => low(k) === key(n));
    const slotKey = placeOf(from), name = w.db.nations[to], fromName = w.db.nations[from];
    if (from === to)
        throw new binary_1.CMError("choose two different nations");
    if (!slotKey) {
        const u = unsafe(from);
        throw new binary_1.CMError(u ? `${fromName} cannot give its place: ${NOT_SAFE[u]}` : `${fromName} has no league in the game, so it has no place to give`);
    }
    const u = unsafe(to);
    if (u)
        throw new binary_1.CMError(`${name} cannot change places: ${NOT_SAFE[u]}`);
    if (NATION_KEYS[key(to)] === undefined)
        throw new binary_1.CMError(`the exe does not know the nation "${name}". Rename a nation of the game that you do not need to "${name}" instead, and swap that one`);
    if (w.n32(to, 113) < 0)
        throw new binary_1.CMError(`${name} has no continent in the database: give it one first`);
    const side = (slot, oldNation, newNation) => ({ slotKey: slot, slot: SLOTS[slot], oldNation, newNation, newKey: key(newNation), home: low(slot) === key(newNation) });
    const other = placeOf(to), sides = other ? [side(slotKey, from, to), side(other, to, from)] : [side(slotKey, from, to)], after = new Map(log.holders);
    for (const s of sides)
        after.set(s.slotKey, s.newKey);
    const bad = conflict(w, after);
    if (bad)
        throw new binary_1.CMError(bad);
    return sides;
}
// ---------------------------------------------------------------- competitions and awards
function fit(name, n) {
    let t = name;
    for (const [a, b] of [["Division", "Div."], ["Player of the Year", "Player of Year"], ["Manager of the", "Manager of"], ["Goalscorer", "Scorer"], ["League", "Lge"]])
        if (t.length > n - 1)
            t = t.replace(a, b);
    return t.slice(0, n - 1).trim();
}
const adjective = (w, nation) => (0, text_1.decodeText)(w.db.nbuf, nation * NATION + 87, 26).trim() || w.db.nations[nation];
/** names of regions of the old nation in the names of its groups */
const REGIONS = [["Second Division South Gotaland", "Second Division Group 1"], ["Second Division North", "Second Division Group 2"], ["Second Division East Svealand", "Second Division Group 3"], ["Second Division East Gotaland", "Second Division Group 4"],
    ["Second Division West Svealand", "Second Division Group 5"], ["Second Division West Gotaland", "Second Division Group 6"], ["Second Division - Central", "Second Division Group 1"], ["Second Division - East", "Second Division Group 2"], ["Second Division - South", "Second Division Group 3"],
    ["Second Division - Ural", "Second Division Group 4"], ["Second Division - Volga", "Second Division Group 5"], ["Second Division - West", "Second Division Group 6"]];
/** names that only the old nation would use, by place */
const PLAIN = {
    Italy: [["Serie C1/A", "Second Division A"], ["Serie C1/B", "Second Division B"], ["Serie C2/A", "Third Division A"], ["Serie C2/B", "Third Division B"], ["Serie C2/C", "Third Division C"], ["Serie C Cup", "Second Division Cup"], ["C1 Super Cup", "Second Division Super Cup"],
        ["Serie A", "Premier Division"], ["Serie B", "First Division"], ["Serie D", "Lower Division"]],
    Japan: [["J-League 1", "Premier Division"], ["J-League 2", "First Division"], ["Football League", "Second Division"], ["University League", "Third Division"], ["Administrative Division", "Lower Division"], ["Emperor's Cup", "National Cup"], ["J Cup", "League Cup"]],
    France: [["National", "Third Division"], ["CFA", "Fourth Division"]],
    Germany: [["West/Southwest", "West"], ["German Regional", "German Regional Division"]],
};
/** the letters of a division next to its clubs: D1, D2A, LD */
const code = (name) => { const m = /(Premier|First|Second|Third|Fourth|Lower) Division(?: ([A-D]))?$/.exec(name); return m ? { Premier: "PRM", First: "D1", Second: "D2", Third: "D3", Fourth: "D4", Lower: "LD" }[m[1]] + (m[2] ?? "") : ""; };
/** the name of a competition or award of a place, for the nation that takes the place */
function translate(s, name, to) {
    if (s.home)
        return name;
    name = name.replace(/Kvalifikationsr\S+/, "Qualifying Division");
    if (/^[a-z]/.test(name))
        name = name.replace(/\b[a-z]/g, (c, i) => /^(of|the)\b/.test(name.slice(i)) ? c : c.toUpperCase()); // the exe has a few names in small letters
    if (/^(Swedish|Russian) /.test(name))
        for (const [a, b] of REGIONS)
            if (name.includes(a)) {
                name = name.replace(a, b);
                break;
            }
    for (const [a, b] of PLAIN[s.slotKey] ?? [])
        if (name.includes(a) && !name.includes(b)) {
            name = name.replace(a, b);
            break;
        }
    for (const f of s.slot.adj)
        if (name.includes(f))
            return name.split(f).join(to);
    return `${to} ${name}`;
}
/** the competitions a nation has: its main divisions (best first), lower division and cup */
function ownCompetitions(w, nation) {
    const mine = [];
    for (let i = 0; i < w.nComp; i++)
        if (w.comp(i).readInt32LE(93) === nation)
            mine.push(i);
    const clubs = new Map();
    for (const c of w.clubsOf(nation)) {
        const d = w.c32(c, S.C_DIV);
        if (!clubs.has(d))
            clubs.set(d, []);
        clubs.get(d).push(w.rep(c));
    }
    const isCup = (n) => /\b(cup|shield|trophy|supercup|super|play-?offs?|qualif\w*|copa|coupe|pokal|taça)\b/i.test(n), isLower = (n) => /\blower\b/i.test(n);
    const avg = (c) => { const l = clubs.get(c) ?? []; return l.length ? l.reduce((a, b) => a + b, 0) / l.length : -1; };
    const leagues = mine.filter(i => !isCup(w.compName(i)) && !isLower(w.compName(i)) && (clubs.get(i)?.length ?? 0) >= 6).sort((a, b) => avg(b) - avg(a));
    return { leagues, lower: mine.find(i => isLower(w.compName(i))) ?? -1, cup: mine.find(i => /\bcup\b/i.test(w.compName(i)) && !/super|league|charity/i.test(w.compName(i))) ?? -1 };
}
/** how the names of the place may call the nation that had it */
const oldNames = (w, s) => { const l = [adjective(w, s.oldNation), w.db.nations[s.oldNation], ...s.slot.adj]; return l.filter((x, i) => x && l.indexOf(x) === i); };
/** gives every competition the league code looks for a row of the new nation; returns original exe name -> row id */
function planComps(w, s, names, out, ren, adapt) {
    const map = new Map(), taken = new Set(), own = ownCompetitions(w, s.newNation), adj = adjective(w, s.newNation), auto = new Map();
    const tiers = new Map();
    for (const [d, , , t] of shapeOf(s.slot)) {
        if (!tiers.has(t))
            tiers.set(t, []);
        if (!tiers.get(t).includes(d))
            tiers.get(t).push(d);
    }
    // the nation's own first (second, ...) division takes the place of the first (second, ...) division, as long as both are one division
    // (after Adapt the divisions of its clubs mean nothing, so the names decide)
    if (!adapt) {
        for (let t = 0; t < own.leagues.length && tiers.get(t)?.length === 1; t++)
            auto.set(tiers.get(t)[0], own.leagues[t]);
        if (own.lower >= 0 && s.slot.lower !== SHARED_LOWER)
            auto.set(s.slot.lower, own.lower);
        const cup = s.slot.comps.map(c => c[0]).filter(n => /\bcup\b/i.test(n) && !/super|league|gold|charity/i.test(n))[0];
        if (own.cup >= 0 && cup)
            auto.set(cup, own.cup);
    }
    // a nation that comes back to its own place finds its competitions by their names
    if (s.home)
        for (const [n, alt] of s.slot.comps) {
            const id = w.findComp([n, ...alt]);
            if (id >= 0 && w.comp(id).readInt32LE(93) === s.newNation) {
                for (const [k, v] of [...auto])
                    if (v === id)
                        auto.delete(k);
                auto.set(n, id);
            }
        }
    const src = [], refRow = (l) => {
        const b = adapt.refComps;
        for (const n of l)
            for (let o = 0; o + CO <= b.length; o += CO)
                if ((0, binary_1.norm)((0, text_1.decodeText)(b, o + 4, 51)) === (0, binary_1.norm)(n))
                    return Buffer.from(b.subarray(o, o + CO));
        throw new binary_1.CMError(`the CM0102 database does not have the competition "${l[0]}"`);
    };
    const models = new Map();
    for (const [n, alt] of s.slot.comps) {
        if (adapt) {
            models.set(n, refRow([n, ...alt]));
            src.push([n, -1, Object.entries(names).find(([k]) => low(k) === low(n))?.[1]?.trim()]);
            continue;
        }
        const row = w.findComp([w.log.current("comp", n), n, ...alt]);
        if (row < 0 || w.comp(row).readInt32LE(93) !== s.oldNation)
            throw new binary_1.CMError(`the database does not have the competition "${n}" of ${w.db.nations[s.oldNation]}: make the database fit the game first (Adapt To CM0102 in CM Database Tool)`);
        src.push([n, row, Object.entries(names).find(([k]) => low(k) === low(n))?.[1]?.trim()]);
    }
    // names chosen by the person first, then the nation's own competitions, then new ones
    const use = (n, id, isNew) => { map.set(n, id); taken.add(id); out.push({ from: n, to: w.compName(id), isNew }); ren.push({ kind: "comp", from: n, to: w.compName(id) }); };
    for (const [n, , wish] of src)
        if (wish) {
            const id = w.findComp([wish]);
            if (id < 0)
                continue;
            if (adapt && (w.comp(id).readInt32LE(93) !== s.newNation || taken.has(id)))
                continue;
            if (w.comp(id).readInt32LE(93) !== s.newNation)
                throw new binary_1.CMError(`"${wish}" is a competition of another nation: choose another name for "${n}"`);
            if (taken.has(id))
                throw new binary_1.CMError(`"${wish}" is chosen for two competitions`);
            use(n, id, false);
        }
    for (const [n, row, wish] of src) {
        if (map.has(n))
            continue;
        if (!wish) {
            const same = w.findComp([translate(s, n, adj)]), id = auto.has(n) && !taken.has(auto.get(n)) ? auto.get(n) : same;
            const kept = [...auto.entries()].some(([k, v]) => v === id && k !== n && !map.has(k)); // this row waits for another competition
            if (id >= 0 && !taken.has(id) && !kept && w.comp(id).readInt32LE(93) === s.newNation) {
                use(n, id, false);
                continue;
            }
        }
        let to = wish || translate(s, n, adj);
        if (wish && wish.length > 50)
            throw new binary_1.CMError(`"${wish}" is longer than 50 letters`);
        if (/[^\x20-\x7e\u00a0-\u00ff]/.test(to))
            throw new binary_1.CMError(`"${to}": only letters of the Western alphabet fit (the exe's text is 8-bit)`);
        to = fit(to, 51);
        if (w.compNames.has((0, binary_1.norm)(to))) {
            if (wish)
                throw new binary_1.CMError(`a competition called "${to}" exists already`);
            to = fit(`${to} (${w.db.nations[s.newNation]})`, 51);
            if (w.compNames.has((0, binary_1.norm)(to)))
                throw new binary_1.CMError(`give another name for "${n}": "${to}" exists already`);
        }
        w.compNames.add((0, binary_1.norm)(to));
        const mine = adapt?.own.get(low(to)), r = Buffer.from(mine?.row ?? models.get(n) ?? w.comp(row)), id = w.nComp + w.newComps.length, short = (0, text_1.decodeText)(r, 56, 26);
        r.writeInt32LE(id, 0);
        (0, text_1.encodeText)(to, 51).copy(r, 4);
        if (!mine) {
            let sh = short;
            for (const f of oldNames(w, s))
                sh = sh.replace(f, adj);
            (0, text_1.encodeText)(fit(sh.replace(/Kvalifikationsr\S+|Kval\S*/, "Qualifying Div."), 26), 26).copy(r, 56);
            if (PLAIN[s.slotKey]?.some(([a]) => n.includes(a)) && !s.home) {
                (0, text_1.encodeText)(fit(to.split(adj).join("").trim(), 26), 26).copy(r, 56);
                (0, text_1.encodeText)(code(to), 4).copy(r, 83);
            }
            if (adapt && !s.home) {
                (0, text_1.encodeText)(fit(to.split(adj).join("").trim() || to, 26), 26).copy(r, 56);
                (0, text_1.encodeText)(code(to), 4).copy(r, 83);
            }
        }
        else
            for (const h of mine.history) {
                const x = Buffer.from(h);
                x.writeInt32LE(w.ch.length / CH + w.newHistory.length, 0);
                x.writeInt32LE(id, 4);
                w.newHistory.push(x);
            }
        r.writeInt32LE(s.newNation, 93);
        r.writeInt32LE(w.n32(s.newNation, 113), 89);
        w.newComps.push(r);
        use(n, id, true);
    }
    // a row the game did not play has reputation 0: it gets the one of the competition whose place it takes
    for (const [n, row] of src) {
        const t = w.comp(map.get(n));
        if (t.readInt16LE(105) <= 0)
            t.writeInt16LE((models.get(n) ?? w.comp(row)).readInt16LE(105), 105);
    }
    out.sort((a, b) => src.findIndex(x => x[0] === a.from) - src.findIndex(x => x[0] === b.from));
    return map;
}
function planAwards(w, s, names, out, ren) {
    const adj = adjective(w, s.newNation), taken = new Set();
    for (const n of s.slot.awards) {
        const row = w.awardOf(n);
        if (row < 0)
            throw new binary_1.CMError(`the database does not have the award "${n}": make the database fit the game first (Adapt To CM0102 in CM Database Tool)`);
        const wish = Object.entries(names).find(([k]) => low(k) === low(n))?.[1]?.trim();
        if (wish && wish.length > 50)
            throw new binary_1.CMError(`"${wish}" is longer than 50 letters`);
        let to = wish || fit(translate(s, n, adj), 51);
        if (/[^\x20-\x7e\u00a0-\u00ff]/.test(to))
            throw new binary_1.CMError(`"${to}": only letters of the Western alphabet fit (the exe's text is 8-bit)`);
        const same = s.home && !wish ? [n, ...AWARD_SPELLINGS[n] ?? []].map(x => w.findAward(x)).find(i => i >= 0) ?? -1 : w.findAward(to);
        if (same >= 0 && s.home && !wish)
            to = (0, text_1.decodeText)(w.sc, same * SC + 4, 51);
        if (same >= 0 && w.sc.readInt32LE(same * SC + 87) === s.newNation && !taken.has((0, binary_1.norm)(to)))
            to = (0, text_1.decodeText)(w.sc, same * SC + 4, 51);
        else {
            if (w.awardNames.has((0, binary_1.norm)(to)) && !wish)
                to = fit(`${to} (${w.db.nations[s.newNation]})`, 51);
            if (w.awardNames.has((0, binary_1.norm)(to)))
                throw new binary_1.CMError(`give another name for the award "${n}": "${to}" exists already`);
            const r = Buffer.from(w.sc.subarray(row * SC, row * SC + SC));
            r.writeInt32LE(w.sc.length / SC + w.newAwards.length, 0);
            (0, text_1.encodeText)(to, 51).copy(r, 4);
            let sh = (0, text_1.decodeText)(r, 56, 26);
            for (const [a, b] of s.home ? [] : PLAIN[s.slotKey] ?? [])
                if (sh.includes(a)) {
                    sh = sh.replace(a, b);
                    break;
                }
            for (const f of oldNames(w, s))
                sh = sh.replace(f, adj);
            (0, text_1.encodeText)(fit(sh, 26), 26).copy(r, 56);
            r.writeInt32LE(w.n32(s.newNation, 113), 83);
            r.writeInt32LE(s.newNation, 87);
            w.newAwards.push(r);
        }
        taken.add((0, binary_1.norm)(to));
        w.awardNames.add((0, binary_1.norm)(to));
        out.push({ from: n, to, isNew: same < 0 });
        ren.push({ kind: "award", from: n, to });
    }
}
// ---------------------------------------------------------------- clubs
/** names for new clubs: the biggest cities of the nation without a club of that name first */
function* clubNameSource(w, nation) {
    const cities = [];
    for (let o = 0; o + CITY <= w.city.length; o += CITY)
        if (w.city.readInt32LE(o + 31) === nation) {
            const t = (0, text_1.decodeText)(w.city, o + 4, 26).trim();
            if (t && t.length <= 18 && !has2(t))
                cities.push(t);
        }
    if (!cities.length)
        cities.push(w.db.nations[nation].slice(0, 14));
    for (const f of ["", " FC", " Town", " City", " United", " Athletic", " Sports", " Rovers", " Wanderers", " North", " South", " East", " West", " Stars", " Union"])
        for (const c of cities)
            if ((c + f).length <= 25)
                yield c + f;
    for (let i = 3;; i++)
        if (!has2(String(i)))
            for (const c of cities)
                yield `${c} ${i}`;
}
function planClubs(w, s, map, side, adapt, order) {
    const { db } = w, own = ownCompetitions(w, s.newNation), slot = s.slot;
    // best clubs first: by their division now, then by reputation; reserve sides last
    const level = (c) => { const d = w.c32(c, S.C_DIV), i = own.leagues.indexOf(d); return i >= 0 ? i : own.leagues.length; };
    const rank = new Map((adapt?.order ?? order ?? []).map((c, i) => [c, i])), at0 = (c) => rank.get(c) ?? rank.size;
    const clubs = w.clubsOf(s.newNation).sort((a, b) => at0(a) - at0(b) || Number(isReserveSide(db.clubNames[a])) - Number(isReserveSide(db.clubNames[b])) || level(a) - level(b) || w.rep(b) - w.rep(a) || a - b);
    const old = clubs.map(c => w.rep(c)), names = clubNameSource(w, s.newNation), tpl = clubs.length ? clubs[clubs.length - 1] : w.clubsOf(s.oldNation).sort((a, b) => w.rep(a) - w.rep(b))[0];
    const worst = Math.max(1, Math.min(...old.filter(r => r > 0), 1000));
    const make = () => {
        let n = "";
        for (;;) {
            n = names.next().value;
            if (!w.clubNames.has((0, binary_1.norm)(n)))
                break;
        }
        w.clubNames.add((0, binary_1.norm)(n));
        const t = Buffer.from(db.cbuf.subarray(tpl * CLUB, tpl * CLUB + CLUB)), id = db.nDom + w.newClubs.length;
        t.writeInt32LE(id, 0);
        (0, text_1.encodeText)(n, 51).copy(t, S.C_NAME);
        (0, text_1.encodeText)(n, 26).copy(t, S.C_SHORT);
        for (const [o, k] of CLUB_EMPTY)
            for (let i = 0; i < k; i++)
                t.writeInt32LE(-1, o + 4 * i);
        t.writeInt32LE(s.newNation, S.C_NATION);
        t.writeInt16LE(worst, S.C_REP);
        w.newClubs.push(t);
        side.newClubs.push(n);
        return id;
    };
    let at = 0;
    const next = () => at < clubs.length ? clubs[at++] : make();
    const comp = (n) => map.get(n) ?? w.findComp([w.log.current("comp", n), n]);
    // tier by tier, one club to each group in turn (the best clubs of a tier are spread over its groups)
    const placed = [], tiers = [...new Set(shapeOf(slot).map(x => x[3]))].sort((a, b) => a - b);
    for (const t of tiers) {
        const groups = shapeOf(slot).filter(x => x[3] === t).map(([d, r, n]) => ({ div: comp(d), res: r ? comp(r) : NONE, left: n }));
        const lost = shapeOf(slot).find(([d, r]) => comp(d) < 0 || (r && comp(r) < 0));
        if (lost)
            throw new binary_1.CMError(`the database does not have the competition "${comp(lost[0]) < 0 ? lost[0] : lost[1]}": make the database fit the game first (Adapt To CM0102 in CM Database Tool)`);
        while (groups.some(g => g.left > 0))
            for (const g of groups)
                if (g.left > 0) {
                    g.left--;
                    placed.push({ club: next(), div: g.div, res: g.res < 0 ? NONE : g.res });
                }
    }
    // where the original database says more (last division, last position), its places are dealt as they are, best clubs first
    const lower = slot.lower === SHARED_LOWER ? comp(SHARED_LOWER) : map.get(slot.lower), same = slot.shape.every((x, i) => x[2] === shapeOf(slot)[i][2]);
    if (slot.places && same)
        placed.splice(0, placed.length, ...slot.places.map(([d, r, l, p], i) => ({ club: placed[i].club, div: comp(d), res: r ? comp(r) : NONE, last: l ? comp(l) : NONE, pos: p })));
    // with other sizes the clubs keep the divisions of these sizes; last season was played with the old ones, and the cups choose their clubs by it
    else if (slot.places)
        slot.places.forEach(([, , l, p], i) => { const x = placed[i] ?? (placed[i] = { club: next(), div: lower, res: NONE }); x.last = l ? comp(l) : NONE; x.pos = p; });
    if (lower < 0 && slot.lowerMin > 0)
        throw new binary_1.CMError(`the database does not have the competition "${SHARED_LOWER}"`);
    const rest = lower < 0 ? 0 : Math.max(slot.lowerMin, Math.min(slot.lowerMax, clubs.length - at));
    for (let i = 0; i < rest; i++)
        placed.push({ club: next(), div: lower, res: NONE });
    side.without = clubs.length - at;
    // write: division, last division (the cups read it) and last position 1, 2, 3 ... in it
    const pos = new Map(), nameOf = (c) => c < db.nDom ? db.clubNames[c] : (0, text_1.decodeText)(w.newClubs[c - db.nDom], S.C_NAME, 51);
    const set = (c, div, res, p, last = div) => {
        const b = c < db.nDom ? db.cbuf : w.newClubs[c - db.nDom], o = c < db.nDom ? c * CLUB : 0;
        b.writeInt32LE(div, o + S.C_DIV);
        b.writeInt32LE(last, o + S.C_LASTDIV);
        b.writeInt32LE(res, o + S.C_RESDIV);
        b.writeInt8(Math.min(p, 127), o + S.C_LASTPOS);
    };
    const lists = new Map();
    for (const p of placed) {
        const n = (pos.get(p.div) ?? 0) + 1;
        pos.set(p.div, n);
        set(p.club, p.div, p.res, p.pos ?? n, p.last);
        if (!lists.has(p.div))
            lists.set(p.div, []);
        lists.get(p.div).push(nameOf(p.club));
    }
    for (; at < clubs.length; at++)
        set(clubs[at], NONE, NONE, 0);
    side.divisions = [...lists].map(([d, clubs]) => ({ name: w.compName(d), clubs }));
    const nc = s.newNation * NATION + S.N_CLUBS;
    db.nbuf.writeUInt16LE(db.nbuf.readUInt16LE(nc) + side.newClubs.length, nc);
    // a competition the league code reads the last winner of needs one
    const best = placed.map(p => p.club), first = new Map(), last = new Map(), years = new Map();
    for (let o = 0; o + CH <= w.ch.length; o += CH) {
        const c = w.ch.readInt32LE(o + 4), y = w.ch.readUInt16LE(o + 8);
        if (w.ch.readInt32LE(o + 10) >= 0)
            first.set(c, Math.min(first.get(c) ?? y, y));
        last.set(c, Math.max(last.get(c) ?? 0, y));
    }
    for (const h of w.newHistory) {
        const c = h.readInt32LE(4), y = h.readUInt16LE(8);
        if (h.readInt32LE(10) >= 0)
            first.set(c, Math.min(first.get(c) ?? y, y));
    }
    // the last season that most competitions have (some have the next one too, which the Bosman Edition leaves out)
    for (const y of last.values())
        years.set(y, (years.get(y) ?? 0) + 1);
    const year = [...years].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 2000;
    for (const [n, , hist] of slot.comps) {
        const id = map.get(n);
        if (!hist || ((id < w.nComp || adapt) && (first.get(id) ?? 9999) <= year))
            continue; // (the ids of new rows belong to national competitions until the write)
        const y = Math.min(year, last.get(w.findComp([w.log.current("comp", n), n])) || year);
        const inDiv = placed.filter(p => p.div === id).map(p => p.club), l = inDiv.length > 1 ? inDiv : best;
        const r = Buffer.alloc(CH, 0);
        r.writeInt32LE(w.ch.length / CH + w.newHistory.length, 0);
        r.writeInt32LE(id, 4);
        r.writeUInt16LE(y, 8);
        r.writeInt32LE(l[0], 10);
        r.writeInt32LE(l[1], 14);
        r.writeInt32LE(l[2] ?? NONE, 18);
        r.writeInt32LE(NONE, 22);
        w.newHistory.push(r);
    }
}
// ---------------------------------------------------------------- the plan and the write
function plan(dir, a) {
    const w = new Work(dir, a.adapt), sides = resolve(w, a), names = a.names ?? {}, p = { sides: [], renames: [], patches: [], warnings: w.warnings };
    const known = new Set(sides.flatMap(s => [...s.slot.comps.map(c => low(c[0])), ...s.slot.awards.map(low)]));
    for (const k of Object.keys(names))
        if (!known.has(low(k)))
            throw new binary_1.CMError(`"${k}" is not a competition or award of this swap`);
    // the clubs of both sides are chosen from the database as it is now, so all competitions are planned first
    const maps = [];
    for (const s of sides) {
        const side = { slot: w.db.nations[s.oldNation], nation: w.db.nations[s.newNation], place: w.log.current("nation", s.slotKey), competitions: [], awards: [], divisions: [], newClubs: [], without: 0 };
        p.sides.push(side);
        maps.push(planComps(w, s, names, side.competitions, p.renames, a.adapt));
        planAwards(w, s, names, side.awards, p.renames);
    }
    sides.forEach((s, i) => planClubs(w, s, maps[i], p.sides[i], a.adapt, i === 0 ? a.order : undefined));
    // the exe changes of all places, as they are after this swap
    const holders = new Map(w.log.holders), shown = (key) => { const n = rowOf(w, key); return n < 0 ? key : w.db.nations[n]; };
    for (const s of sides)
        holders.set(s.slotKey, s.newKey);
    for (const [slot, key] of holders)
        if (key !== low(slot))
            p.patches.push({
                id: `swap-place:${slot}`, note: `${shown(key)} plays in the place of ${shown(slot)} (its league, cups, awards, discipline and transfer rules)`,
                bytes: SLOTS[slot].sites.map(at => ({ at, old: hex4(NATION_KEYS[low(slot)]), new: hex4(NATION_KEYS[key]) })).sort((x, y) => x.at - y.at),
            });
    // Japan, South Korea and Australia send the winners of the place they have to the cups of their continent
    for (const [nation, at] of Object.entries(CONTINENTAL)) {
        const place = [...holders].find(([, key]) => key === low(nation))?.[0];
        if (!place || place === nation)
            continue;
        const bytes = [...at.top.map(o => [o, SLOTS[nation].top, SLOTS[place].top]), ...at.cup.map(o => [o, SLOTS[nation].cup, SLOTS[place].cup])];
        p.patches.push({ id: `swap-cups:${nation}`, note: `the club cups of the continent take the winners of ${shown(low(nation))} from the place of ${shown(low(place))}`, bytes: bytes.map(([o, a, b]) => ({ at: o, old: hex4(a), new: hex4(b) })).sort((x, y) => x.at - y.at) });
    }
    if (NO_CUP.some(k => holders.get(k) !== low(k)))
        p.patches.push({ id: "swap-cups:Europe", note: "a nation without a national cup in the list of leagues gets all its UEFA Cup places from its league", bytes: [UEFA_NO_CUP] });
    for (const x of p.sides) {
        if (x.newClubs.length)
            w.warnings.push(`${x.nation} has too few clubs: ${x.newClubs.length} new clubs are made. They have no players of their own, so the game makes them up.`);
        if (x.without)
            w.warnings.push(`${x.without} club${x.without > 1 ? "s" : ""} of ${x.nation} stay without a division.`);
        w.warnings.push(`${x.nation} plays with the calendar, the number of clubs and the rules of ${x.place}.`);
    }
    if (sides.length === 1)
        w.warnings.push(`${p.sides[0].slot} is no longer playable, until it takes another place with a new swap. Its clubs, players and national team stay in the game.`);
    if (sides.some(s => s.slotKey === "Northern Ireland"))
        w.warnings.push("The groups of the first phase keep the names Northern Irish Group A to D.");
    return { w, p };
}
/** what a nation swap would change (nothing is written) */
function previewNationSwap(dir, a) { return plan(dir, a).p; }
/** moves ids that follow new rows: every value from `from` on goes up by `by` */
function shiftIn(b, size, offs, from, by) {
    let any = false;
    for (let i = 0; i + size <= b.length; i += size)
        for (const o of offs) {
            const v = b.readInt32LE(i + o);
            if (v >= from) {
                b.writeInt32LE(v + by, i + o);
                any = true;
            }
        }
    return any;
}
/** a nation takes the place of another (or both change places) in the database; the caller keeps `renames` and `patches` for the exe */
function swapNations(dir, a) {
    const { w, p } = plan(dir, a), { db } = w, nDom0 = db.nDom, M0 = w.nComp, kC = w.newComps.length, kT = w.newClubs.length, NC = w.nc.length / CO;
    const nch = readFile(dir, "nation_comp_history.dat");
    if (kC && db.index.readInt32LE(0) > 0)
        throw new binary_1.CMError("index.dat has reserve national competitions (header field above 0): this database cannot get new competitions");
    if (kC) {
        // competitions of national teams follow those of clubs in one id range
        const isNat = (v) => v >= M0 && v < M0 + NC, up = (b, size, offs) => { for (let i = 0; i + size <= b.length; i += size)
            for (const o of offs) {
                const v = b.readInt32LE(i + o);
                if (isNat(v))
                    b.writeInt32LE(v + kC, i + o);
            } };
        up(w.nc, CO, [0]);
        up(w.ch, CH, [4]);
        up(nch, CH, [4]);
        up(db.ncbuf, CLUB, [S.C_DIV, S.C_LASTDIV, S.C_RESDIV]);
        db.extra.set("nation_comp.dat", w.nc);
        db.setIndex(T_CLUBCOMP, M0 + kC);
    }
    if (kT) {
        // national teams follow the clubs in one id range
        for (let i = 0; i < db.nNat; i++)
            db.ncbuf.writeInt32LE(nDom0 + kT + i, i * CLUB);
        shiftIn(db.sbuf.subarray(0, db.nStaff * db.L.size), db.L.size, [S.S_CLUB, S.S_NATION_CONTRACTED], nDom0, kT);
        shiftIn(nch, CH, [10, 14, 18, 22], nDom0, kT);
        if (fs.existsSync(path.join(dir, editor_1.HIST_FILE))) {
            const h = readFile(dir, editor_1.HIST_FILE);
            if (shiftIn(h, editor_1.HIST_SIZE, [10], nDom0, kT))
                db.extra.set(editor_1.HIST_FILE, h);
        }
        // rows after the last counted club (a few databases have some) are not clubs: the new clubs take their place
        db.cbuf = Buffer.concat([db.cbuf.subarray(0, nDom0 * CLUB), ...w.newClubs]);
        db.nDom = nDom0 + kT;
        db.setIndex(T_CLUB, db.nDom);
    }
    db.extra.set("club_comp.dat", Buffer.concat([w.cc, ...w.newComps]));
    db.extra.set("nation_comp_history.dat", nch);
    if (w.newAwards.length) {
        db.extra.set("staff_comp.dat", Buffer.concat([w.sc, ...w.newAwards]));
        db.setIndex(T_STAFFCOMP, w.sc.length / SC + w.newAwards.length);
    }
    // the ids of the national history carry on after the club history
    if (w.newHistory.length && nch.length && nch.readInt32LE(0) === w.ch.length / CH)
        for (let i = 0; i + CH <= nch.length; i += CH)
            nch.writeInt32LE(nch.readInt32LE(i) + w.newHistory.length, i);
    db.extra.set("club_comp_history.dat", Buffer.concat([w.ch, ...w.newHistory]));
    if (w.newHistory.length) {
        const t = db.tables.find(x => x.name === "club_comp_history.dat");
        if (!t)
            throw new binary_1.CMError("index.dat has no club_comp_history.dat");
        db.setIndex(t.tid, w.ch.length / CH + w.newHistory.length);
    }
    for (const f of ["club.dat", "nat_club.dat", "nation.dat"])
        db.dirty.add(f);
    const backup = db.save() ?? "", bad = checkSwap(dir, p, a.adapt);
    if (bad.length)
        throw new binary_1.CMError(`verification failed (${bad[0]}) - restore the backup ${backup}!`);
    const notes = p.sides.map(s => `${s.nation} plays in the place of ${s.slot}: ${s.competitions.length} competitions (${s.competitions.filter(c => c.isNew).length} new), ${s.awards.length} awards, ${s.divisions.reduce((t, d) => t + d.clubs.length, 0)} clubs.`);
    return { notes: [...notes, ...p.warnings], backup, renames: p.renames, patches: p.patches };
}
/** reads the database again and looks for everything the league code needs; returns what is wrong */
function checkSwap(dir, p, adapt) {
    const out = [], w = new Work(dir, adapt), { db } = w;
    const count = (div, res) => { let n = 0; for (let i = 0; i < db.nDom; i++)
        if (w.c32(i, S.C_DIV) === div && (res < 0 || w.c32(i, S.C_RESDIV) === res))
            n++; return n; };
    for (const s of p.sides) {
        const slot = SLOTS[Object.keys(SLOTS).find(k => low(k) === low(w.log.original("nation", s.place)))], to = (n) => p.renames.find(r => r.kind === "comp" && r.from === n && s.competitions.some(c => c.from === n))?.to, nat = w.nationId(s.nation);
        const rows = new Map();
        for (const [n] of slot.comps) {
            const id = w.findComp([to(n) ?? "?"]);
            if (id < 0 || w.comp(id).readInt32LE(93) !== nat)
                out.push(`"${to(n)}" is not a competition of ${s.nation}`);
            if ([...rows.values()].includes(id))
                out.push(`"${to(n)}" is used twice`);
            rows.set(n, id);
        }
        for (const x of s.awards)
            if (w.findAward(x.to) < 0)
                out.push(`the award "${x.to}" is missing`);
        for (const [d, r, n] of shapeOf(slot)) {
            const id = rows.get(d), res = r ? rows.get(r) ?? w.findComp([w.log.current("comp", r), r]) : -1, c = count(id, res);
            if (c !== n)
                out.push(`${w.compName(id)} has ${c} clubs instead of ${n}`);
        }
        const lo = slot.lower === SHARED_LOWER ? w.findComp([w.log.current("comp", SHARED_LOWER), SHARED_LOWER]) : rows.get(slot.lower);
        const nl = w.clubsOf(nat).filter(c => w.c32(c, S.C_DIV) === lo).length;
        if (nl < slot.lowerMin)
            out.push(`the lower division of ${s.nation} has ${nl} clubs instead of ${slot.lowerMin} or more`);
        const hist = new Set();
        for (let o = 0; o + CH <= w.ch.length; o += CH)
            if (w.ch.readInt32LE(o + 10) >= 0)
                hist.add(w.ch.readInt32LE(o + 4));
        for (const [n, , h] of slot.comps)
            if (h && !hist.has(rows.get(n)))
                out.push(`${w.compName(rows.get(n))} has no last winner`);
    }
    for (let i = 0; i < w.nc.length / CO; i++)
        if (w.nc.readInt32LE(i * CO) !== w.nComp + i) {
            out.push("the competitions of national teams have wrong ids");
            break;
        }
    for (let i = 0; i < db.nNat; i++)
        if (db.ncbuf.readInt32LE(i * CLUB) !== db.nDom + i) {
            out.push("the national teams have wrong ids");
            break;
        }
    return out;
}
// ---------------------------------------------------------------- the league of a nation is dealt again (Old Nations: clubs came or went)
/** whose place a nation has: the nation of the original game, "" = it has no league that the program knows */
function placeOfNation(dir, nation) { const w = new Work(dir), k = low(w.log.original("nation", nation)); return [...w.log.holders].find(([, x]) => x === k)?.[0] ?? ""; }
/** All clubs of a nation, best first, when `joined` have just come to it. The others keep the order of their divisions; a new one goes in front of the first
 *  club that is weaker than it and has only weaker ones behind it. */
function orderWith(dir, nation, joined) {
    const w = new Work(dir), nat = w.nationId(nation), own = ownCompetitions(w, nat).leagues, fresh = new Set(joined), rs = (c) => Number(isReserveSide(w.db.clubNames[c]) || (fresh.has(c) && /-[23]\b/.test(w.db.clubNames[c]))); // "Shakhtar-2 Donetsk"
    const level = (c) => { const i = own.indexOf(w.c32(c, S.C_DIV)); return i < 0 ? own.length : i; }, all = w.clubsOf(nat);
    const old = all.filter(c => !fresh.has(c)).sort((a, b) => rs(a) - rs(b) || level(a) - level(b) || w.rep(b) - w.rep(a) || a - b), nw = all.filter(c => fresh.has(c)).sort((a, b) => rs(a) - rs(b) || w.rep(b) - w.rep(a) || a - b);
    const best = [];
    let m = -1;
    for (let i = old.length - 1; i >= 0; i--) {
        if (!rs(old[i]))
            m = Math.max(m, w.rep(old[i]));
        best[i] = m;
    }
    const out = [];
    let k = 0;
    old.forEach((c, i) => { while (k < nw.length && !rs(nw[k]) && (rs(c) || w.rep(nw[k]) > best[i]))
        out.push(nw[k++]); out.push(c); });
    return [...out, ...nw.slice(k)];
}
/** Deals the clubs of a nation into the divisions of its league again, with the sizes that the league code needs. Competitions, awards and the exe stay as they are. */
function redealLeague(dir, nation, order) {
    const w = new Work(dir), nat = w.nationId(nation), key = low(w.log.original("nation", nation)), slotKey = [...w.log.holders].find(([, k]) => k === key)?.[0];
    if (!slotKey)
        throw new binary_1.CMError(`${nation} has no league in the game, so it has no place to give`);
    const bad = missing(w, slotKey, nat);
    if (bad)
        throw new binary_1.CMError(`${bad}: make the database fit the game first (Adapt To CM0102 in CM Database Tool)`);
    const slot = SLOTS[slotKey], map = new Map(slot.comps.map(([n, alt]) => [n, w.findComp([w.log.current("comp", n), n, ...alt])]));
    const s = { slotKey, slot, oldNation: nat, newNation: nat, newKey: key, home: low(slotKey) === key }, side = { slot: nation, nation, place: slotKey, competitions: [], awards: [], divisions: [], newClubs: [], without: 0 };
    planClubs(w, s, map, side, undefined, order);
    if (side.newClubs.length)
        throw new binary_1.CMError(`${nation} has too few clubs for its league: ${side.newClubs.length} are missing`);
    w.db.dirty.add("club.dat");
    const backup = w.db.save() ?? "", c = new Work(dir), short = [];
    for (const [d, r, n] of shapeOf(slot)) {
        const id = map.get(d), res = r ? map.get(r) ?? w.findComp([w.log.current("comp", r), r]) : -1;
        let k = 0;
        for (let i = 0; i < c.db.nDom; i++)
            if (c.c32(i, S.C_DIV) === id && (res < 0 || c.c32(i, S.C_RESDIV) === res))
                k++;
        if (k !== n)
            short.push(`${w.compName(id)} has ${k} clubs instead of ${n}`);
    }
    if (short.length)
        throw new binary_1.CMError(`verification failed (${short[0]}) - restore the backup ${backup}!`);
    return { divisions: side.divisions, without: side.without, backup };
}
// ---------------------------------------------------------------- two divisions of one nation
function leaguePlan(dir, a, b) {
    const w = new Work(dir), A = w.findComp([a]), B = w.findComp([b]);
    if (A < 0 || B < 0)
        throw new binary_1.CMError(`"${A < 0 ? a : b}" is not a club competition of the database`);
    if (A === B)
        throw new binary_1.CMError("choose two different divisions");
    const nat = w.comp(A).readInt32LE(93), nb = w.comp(B).readInt32LE(93), name = w.db.nationName(nat);
    if (nat < 0 || nat !== nb)
        throw new binary_1.CMError("these divisions are not of the same nation. To put the league of one nation in the place of another use Swap Nation: the league code also needs the cups, the awards and the exe to change");
    if (FIXED_DIVISIONS.includes(low(w.log.original("nation", name))))
        throw new binary_1.CMError(`the clubs of ${name} cannot change divisions this way: ${NOT_SAFE[Object.keys(NOT_SAFE).find(k => low(k) === low(w.log.original("nation", name)))]}`);
    const warnings = [];
    const list = (d) => {
        const l = [];
        let skipped = 0;
        for (let i = 0; i < w.db.nDom; i++)
            if (w.c32(i, S.C_DIV) === d) {
                if (isReserveSide(w.db.clubNames[i]) || w.c32(i, S.C_NATION) !== nat)
                    skipped++;
                else
                    l.push(i);
            }
        if (skipped)
            warnings.push(`${skipped} club${skipped > 1 ? "s" : ""} of ${w.compName(d)} stay (reserve sides and clubs of other nations cannot move).`);
        return l.sort((x, y) => w.rep(y) - w.rep(x) || x - y);
    };
    const la = list(A), lb = list(B), k = Math.min(la.length, lb.length);
    if (!k)
        throw new binary_1.CMError(`"${w.compName(la.length ? B : A)}" has no clubs that can move`);
    if (la.length !== lb.length)
        warnings.push(`The divisions keep their sizes, so ${k} clubs change places and the ${Math.max(la.length, lb.length) - k} weakest of the bigger one stay.`);
    const ma = la.slice(0, k), mb = lb.slice(0, k);
    return { w, p: { a: w.compName(A), b: w.compName(B), toB: ma.map(c => w.db.clubNames[c]), toA: mb.map(c => w.db.clubNames[c]), warnings }, moves: ma.map((c, i) => [c, mb[i]]) };
}
/** which clubs would change places between two divisions of a nation */
function previewLeagueSwap(dir, a, b) { return leaguePlan(dir, a, b).p; }
/** the clubs of two divisions of a nation change places; the divisions keep their sizes, so the exe does not change */
function swapLeagues(dir, a, b) {
    const { w, p, moves } = leaguePlan(dir, a, b), c = w.db.cbuf;
    // each pair changes its place completely: division, last division, last position and group
    for (const [x, y] of moves) {
        const ox = x * CLUB + S.C_DIV, oy = y * CLUB + S.C_DIV, n = S.C_RESDIV + 4 - S.C_DIV, t = Buffer.from(c.subarray(ox, ox + n));
        c.copy(c, ox, oy, oy + n);
        t.copy(c, oy);
    }
    w.db.dirty.add("club.dat");
    const backup = w.db.save() ?? "";
    return { notes: [`${moves.length} clubs of ${p.a} and ${p.b} changed places.`, ...p.warnings], backup };
}
