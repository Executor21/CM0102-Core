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
exports.shiftText = exports.findingText = exports.LINK_TEXTS = exports.FILE_PLACES = exports.NP_PLACES = exports.PREFS_PLACES = void 0;
exports.staffPlaces = staffPlaces;
exports.findShift = findShift;
exports.linkChecks = linkChecks;
exports.fixLinks = fixLinks;
// Links that lead nowhere or to the wrong record. Every place of the database files that holds the number of another record is listed here
// (stadiums, cities and clubs come from links.ts), checked against schema/schema.json by a test.
//
// What the game does with a number past the end of its table was read from the code that turns the numbers into addresses at the load
// (resolve_database_indexes, cm0102.exe 0x5315a0, in the Rust port of cm0102.exe). There are three ways:
//   none  the game compares the number with the size of the table and takes it as "no record"
//   kept  the game does not compare it, or compares and leaves it: the record points to memory after the table
//   box   an error box, then "no record"
// The award history (staff_comp_history.dat) is only loaded and saved by the game, no screen shows it: "unused".
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const links_1 = require("./links");
const text_1 = require("./text");
const S = __importStar(require("./schema"));
const pl = (label, target, effect, at, count = 1, need = false) => Array.from({ length: count }, (_, k) => ({ at: at + 4 * k, target, effect, label, need }));
/** the places of links.ts of one file, with the name of each and what the game does with it */
function shared(file, how) {
    return Object.keys(links_1.LINKS).flatMap(target => links_1.LINKS[target].filter(p => p.file === file).flatMap(p => p.at.map(at => {
        const h = how[at];
        if (!h)
            throw new Error(`linkcheck: no name for ${file} +${at}`);
        return { at, target, effect: h[1], label: h[0] };
    })));
}
const club = (file) => [
    ...shared(file, { 105: ["stadium", "none"], 110: ["second_stadium", "none"], 179: ["rival", "none"], 183: ["rival", "none"], 187: ["rival", "none"] }),
    ...pl("nation", "nation", "none", S.C_NATION), ...pl("division", "comp", "none", S.C_DIV), ...pl("last_division", "comp", "kept", S.C_LASTDIV), ...pl("reserve_division", "comp", "none", S.C_RESDIV),
    ...pl("colour", "colour", "none", 131, 6), ...pl("favourite_staff", "staff", "none", S.C_FAVSTAFF, 3), ...pl("disliked_staff", "staff", "none", S.C_DISSTAFF, 3),
    ...pl("club_list", "staff", "none", S.ROSTER0, S.ROSTER_N), ...pl("selected", "staff", "none", 480, 20)
];
const comp = [...pl("continent", "continent", "kept", 89), ...pl("nation", "nation", "kept", 93), ...pl("colour", "colour", "kept", 97, 2)];
const compHist = (file) => [...pl("competition", "comp", "kept", 4, 1, true), ...shared(file, { 10: ["winner", "kept"], 14: ["runner_up", "kept"], 18: ["third", "none"], 22: ["host", "none"] })];
const AWARD_PLACES = [10, 26, 42];
const TABLES = [
    { key: "club", tid: 0, file: "club.dat", size: 581, places: club("club.dat") },
    { key: "nat_club", tid: 1, file: "nat_club.dat", size: 581, places: club("nat_club.dat") },
    { key: "nation", tid: 4, file: "nation.dat", size: 290, places: [...pl("continent", "continent", "kept", 113, 1, true), ...shared("nation.dat", { 122: ["city", "kept"], 128: ["stadium", "kept"] }), ...pl("colour", "colour", "kept", 144, 6), ...pl("rival", "nation", "kept", 272, 3)] },
    { key: "stadium", tid: 5, file: "stadium.dat", size: 78, places: shared("stadium.dat", { 56: ["city", "none"], 72: ["nearby_stadium", "kept"] }) },
    { key: "official", tid: 7, file: "officials.dat", size: 43, places: [...pl("first_name", "first_name", "kept", 4, 1, true), ...pl("second_name", "second_name", "kept", 8, 1, true), ...pl("nation", "nation", "kept", 22, 1, true), ...shared("officials.dat", { 26: ["city", "kept"] })] },
    { key: "award", tid: 11, file: "staff_comp.dat", size: 101, places: [...pl("continent", "continent", "none", 83), ...pl("nation", "nation", "none", 87), ...pl("colour", "colour", "none", 91, 2)] },
    { key: "comp", tid: 12, file: "club_comp.dat", size: 107, places: comp },
    { key: "nat_comp", tid: 16, file: "nation_comp.dat", size: 107, places: comp },
    { key: "career", tid: 17, file: "staff_history.dat", size: 17, places: [...pl("person", "staff", "kept", 4, 1, true), ...shared("staff_history.dat", { 10: ["club", "kept"] })] },
    { key: "comp_history", tid: 19, file: "club_comp_history.dat", size: 26, places: compHist("club_comp_history.dat") },
    { key: "nat_comp_history", tid: 20, file: "nation_comp_history.dat", size: 26, places: compHist("nation_comp_history.dat") },
    { key: "city", tid: 21, file: "city.dat", size: 56, places: pl("nation", "nation", "kept", 31) },
];
const PREFS = (at) => [...pl("favourite_club", "club", "kept", at, 3), ...pl("disliked_club", "club", "kept", at + 12, 3), ...pl("favourite_staff", "staff", "kept", at + 24, 3), ...pl("disliked_staff", "staff", "kept", at + 36, 3)];
/** the people, in both layouts of staff.dat */
function staffPlaces(layout) {
    const L = S.LAYOUTS[layout];
    return [...pl("first_name", "first_name", "kept", S.S_FIRST, 1, true), ...pl("second_name", "second_name", "kept", S.S_SECOND, 1, true), ...pl("common_name", "common_name", "kept", S.S_COMMON),
        ...pl("nation", "nation", "kept", S.S_NATION1, 1, true), ...pl("second_nation", "nation", "kept", S.S_NATION2), ...pl("national_team", "club", "kept", S.S_NATION_CONTRACTED, 1, true), ...pl("club", "club", "kept", S.S_CLUB, 1, true),
        ...pl("player_data", "player", "box", L.pl_ptr), ...pl("staff_data", "non_player", "box", L.np_ptr), ...(L.pf_ptr === null ? PREFS(S.V1_PREF_CLUBS) : pl("preferences", "preferences", "box", L.pf_ptr))];
}
exports.PREFS_PLACES = PREFS(S.PREF_CLUBS), exports.NP_PLACES = pl("preferred_player", "staff", "none", S.NP_PREF0, 8);
/** every link outside staff.dat, for the test against the schema */
exports.FILE_PLACES = TABLES.map(t => ({ tid: t.tid, file: t.file, size: t.size, places: t.places }));
// ---------------------------------------------------------------- reading
class Reader {
    constructor(db) {
        this.db = db;
        this.bufs = new Map();
        // a table that is not in the folder gives NaN: no number is past its end, so its links are not checked
        const row = (tid, size, file) => { const t = db.byTid.get(tid), b = this.buf(file); return t && b.length ? Math.min(Math.max(0, t.count), Math.floor(b.length / size)) : NaN; };
        const comps = row(12, 107, "club_comp.dat") + row(16, 107, "nation_comp.dat");
        this.n = { club: db.nDom + db.nNat, nation: db.nations.length, stadium: row(5, 78, "stadium.dat"), city: row(21, 56, "city.dat"), continent: row(3, 198, "continent.dat"), colour: row(2, 58, "colour.dat"), comp: comps, award: row(11, 101, "staff_comp.dat"),
            staff: db.nStaff, player: db.nPl, non_player: db.nNp, preferences: db.nPf, first_name: db.nameList.first.length, second_name: db.nameList.second.length, common_name: db.nameList.common.length };
    }
    buf(file) {
        const db = this.db;
        if (file === "club.dat")
            return db.cbuf;
        if (file === "nat_club.dat")
            return db.ncbuf;
        if (file === "nation.dat")
            return db.nbuf;
        let b = db.extra.get(file) ?? this.bufs.get(file);
        if (!b) {
            const p = path.join(db.dir, file);
            b = fs.existsSync(p) ? fs.readFileSync(p) : Buffer.alloc(0);
            this.bufs.set(file, b);
        }
        return b;
    }
    rows(t) { const e = this.db.byTid.get(t.tid); return e ? Math.min(Math.max(0, e.count), Math.floor(this.buf(t.file).length / t.size)) : 0; }
    person(s) {
        if (s < 0 || s >= this.db.nStaff)
            return "";
        const o = s * this.db.L.size, b = this.db.sbuf, nm = (k, at) => { const x = this.db.nameText(k, b.readInt32LE(o + at)); return x === "?" ? "" : x; };
        return nm("common", S.S_COMMON) || `${nm("first", S.S_FIRST)} ${nm("second", S.S_SECOND)}`.trim() || `#${s}`;
    }
    text(file, size, i) { const b = this.buf(file); return i >= 0 && (i + 1) * size <= b.length ? (0, text_1.decodeText)(b, i * size + 4, 51) : ""; }
    city(i) { return this.text("city.dat", 56, i).slice(0, 26); }
    comp(i) { const n = Math.floor(this.buf("club_comp.dat").length / 107), c = this.db.byTid.get(12)?.count ?? n; return i < c ? this.text("club_comp.dat", 107, i) : this.text("nation_comp.dat", 107, i - c); }
    awardName(i) { return this.text("staff_comp.dat", 101, i); }
    /** what the record is called in a report */
    record(t, i) {
        const b = this.buf(t.file), o = i * t.size;
        switch (t.key) {
            case "club": return this.db.clubNames[i];
            case "nat_club": return this.db.clubName(this.db.nDom + i);
            case "nation": return this.db.nations[i];
            case "city": return this.city(i);
            case "official": return ["first", "second"].map((k, j) => this.db.nameText(k, b.readInt32LE(o + 4 + 4 * j))).filter(x => x && x !== "?").join(" ") || `#${i}`;
            case "career": return `${this.person(b.readInt32LE(o + 4)) || "?"}, ${b.readUInt16LE(o + 8)}`;
            case "comp_history":
            case "nat_comp_history": return `${this.comp(b.readInt32LE(o + 4)) || "?"}, ${b.readUInt16LE(o + 8)}`;
            default: return this.text(t.file, t.size, i) || `#${i}`;
        }
    }
}
const MAX_STEPS = 60, STEP_COST = 4, MIN_GAIN = 8;
function findShift(ids, fits) {
    const order = ids.map((v, i) => i).filter(i => ids[i] >= 0).sort((a, b) => ids[a] - ids[b]);
    if (order.length < MIN_GAIN)
        return null;
    // the best number of steps for each group of links with the same number; it never gets smaller further down the table (every deletion adds a step)
    const groups = [];
    for (const i of order) {
        const g = groups[groups.length - 1];
        if (g && g.id === ids[i])
            g.at.push(i);
        else
            groups.push({ id: ids[i], at: [i] });
    }
    let best = new Float64Array(MAX_STEPS + 1).fill(-Infinity);
    best[0] = 0;
    const came = [];
    let plain = 0;
    for (const g of groups) {
        const next = new Float64Array(MAX_STEPS + 1), from = new Uint8Array(MAX_STEPS + 1);
        for (let d = 0; d <= MAX_STEPS; d++) {
            const stay = best[d], up = d ? next[d - 1] - STEP_COST : -Infinity; // next holds, for now, the best way to arrive at d steps
            if (up > stay) {
                next[d] = up;
                from[d] = 1;
            }
            else
                next[d] = stay;
        }
        came.push(from);
        for (let d = 0; d <= MAX_STEPS; d++)
            if (g.id - d >= 0) {
                let n = 0;
                for (const i of g.at)
                    if (fits(i, g.id - d))
                        n++;
                next[d] += n;
                if (!d)
                    plain += n;
            }
            else
                next[d] = -Infinity;
        best = next;
    }
    let d = 0;
    for (let k = 1; k <= MAX_STEPS; k++)
        if (best[k] > best[d])
            d = k;
    if (!d || best[d] - plain < MIN_GAIN)
        return null;
    const steps = d;
    let moved = 0, compared = 0, fitNow = 0, fitBack = 0, from = -1;
    for (let k = groups.length - 1; k >= 0; k--) {
        const g = groups[k];
        if (d) {
            from = g.id;
            for (const i of g.at) {
                moved++;
                const a = fits(i, g.id), b = fits(i, g.id - d);
                if (a === null && b === null)
                    continue;
                compared++;
                if (a)
                    fitNow++;
                if (b)
                    fitBack++;
            }
        }
        while (d && came[k][d])
            d--;
    }
    // going back must put nearly everything right: a database with many wrong links of another kind is not this fault
    return fitBack >= 0.8 * compared ? { links: order.length, moved, from, steps, compared, fitNow, fitBack } : null;
}
function shifts(r) {
    const out = [], db = r.db, city = r.buf("city.dat"), st = r.buf("stadium.dat"), i4 = (b, o) => b.readInt32LE(o);
    const cityNation = (c) => { const n = c >= 0 && c < r.n.city ? i4(city, c * 56 + 31) : -1; return n < r.n.nation ? n : -1; };
    const stadiumNation = (s) => s >= 0 && s < r.n.stadium ? cityNation(i4(st, s * 78 + 56)) : -1;
    const clubNation = (c) => { const cb = db.clubBuf(c); return cb ? i4(cb[0], cb[1] + S.C_NATION) : -1; };
    const same = (a, b) => a < 0 || b < 0 ? null : a === b;
    const run = (field, ids, fits) => { const s = findShift(ids, fits); if (s)
        out.push({ field, ...s }); };
    {
        const t = TABLES.find(x => x.key === "official"), b = r.buf(t.file), n = r.rows(t), ids = Array.from({ length: n }, (_, i) => i4(b, i * 43 + 26));
        run("official.city", ids, (i, id) => same(i4(b, i * 43 + 22), cityNation(id)));
    }
    {
        const ids = Array.from({ length: db.nDom }, (_, i) => i4(db.cbuf, i * 581 + 110));
        run("club.second_stadium", ids, (i, id) => same(clubNation(i), stadiumNation(id)));
    }
    {
        const t = TABLES.find(x => x.key === "comp_history"), b = r.buf(t.file), n = r.rows(t), ids = Array.from({ length: n }, (_, i) => i4(b, i * 26 + 18));
        const cc = r.buf("club_comp.dat"), nations = Array.from({ length: n }, (_, i) => { const c = i4(b, i * 26 + 4); return c >= 0 && (c + 1) * 107 <= cc.length ? i4(cc, c * 107 + 93) : -1; });
        run("comp_history.third", ids, (i, id) => same(nations[i], clubNation(id)));
    }
    return out;
}
// ---------------------------------------------------------------- the check
const AWARD_HIST = "staff_comp_history.dat", SH = 58;
/** An updater of the community wrote the lines of the award history 40 bytes apart and each line over the end of the one before, so the
 *  third place holds the start of the next line (id, award, year). True when line i is like that. */
const overwritten = (b, i, n) => i + 1 < n && b.readInt32LE(i * SH + 40) === i + 1 && b.readInt32LE(i * SH + 44) === b.readInt32LE((i + 1) * SH + 4) && b.readUInt16LE(i * SH + 48) === b.readUInt16LE((i + 1) * SH + 8);
function linkChecks(db) {
    const r = new Reader(db), out = new Map(["links_box", "links_kept", "links_two_clubs", "links_kind", "links_none", "links_awards", "links_awards_third", "links_award_names", "links_np"].map(k => [k, []]));
    const put = (id, f) => { out.get(id).push(f); };
    const scan = (key, file, b, base, size, rows, places, name, id) => {
        for (const p of places) {
            const limit = r.n[p.target];
            for (let i = 0; i < rows; i++) {
                const o = base + i * size + p.at, v = b.readInt32LE(o);
                if (!(v >= limit))
                    continue;
                put(id ?? (p.effect === "box" ? "links_box" : p.effect === "kept" ? "links_kept" : "links_none"), { file, row: i, record: name(i), field: `${key}.${p.label}`, offset: o, value: v, limit, effect: p.effect, confidence: "STRONGLY SUPPORTED", fixable: !p.need });
            }
        }
    };
    // 1. past the end of the table
    for (const t of TABLES)
        scan(t.key, t.file, r.buf(t.file), 0, t.size, r.rows(t), t.places, i => r.record(t, i));
    scan("person", "staff.dat", db.sbuf, 0, db.L.size, db.nStaff, staffPlaces(db.layout), i => r.person(i));
    if (db.layout === "v2" && db.nPf) {
        const owner = new Map();
        for (let s = 0; s < db.nStaff; s++)
            owner.set(db.sbuf.readInt32LE(s * db.L.size + S.LAYOUTS.v2.pf_ptr), s);
        scan("person", "staff.dat", db.sbuf, db.pfOff, S.PREF_SIZE, db.nPf, exports.PREFS_PLACES, i => r.person(owner.get(i) ?? -1) || `#${i}`);
    }
    {
        let owner = null;
        const name = (i) => { if (!owner) {
            owner = new Map();
            for (let s = 0; s < db.nStaff; s++)
                owner.set(db.sbuf.readInt32LE(s * db.L.size + db.L.np_ptr), s);
        } return r.person(owner.get(i) ?? -1) || `#${i}`; };
        scan("person", "staff.dat", db.sbuf, db.npOff, S.NP_SIZE, db.nNp, exports.NP_PLACES, name, "links_np");
    }
    // 2. award history
    {
        const b = r.buf(AWARD_HIST), e = db.byTid.get(18), n = e ? Math.min(Math.max(0, e.count), Math.floor(b.length / SH)) : 0;
        const base = { file: AWARD_HIST, effect: "unused", confidence: "CONFIRMED" };
        for (let i = 0; i < n; i++) {
            const o = i * SH, award = b.readInt32LE(o + 4), rec = `${r.awardName(award) || "?"}, ${b.readUInt16LE(o + 8)}`, over = overwritten(b, i, n);
            if (award >= r.n.award)
                put("links_awards", { ...base, row: i, record: rec, field: "award_history.award", offset: o + 4, value: award, limit: r.n.award, fixable: false });
            if (over)
                put("links_awards_third", { ...base, row: i, record: rec, field: "award_history.third", offset: o + 40, value: b.readInt32LE(o + 42), limit: r.n.first_name, fixable: true });
            AWARD_PLACES.slice(0, over ? 2 : 3).forEach((at, k) => {
                const f = b.readInt32LE(o + at), s = b.readInt32LE(o + at + 4), p = b.readInt32LE(o + at + 8), which = ["winner", "second", "third"][k];
                let bad = false;
                for (const [v, limit, what, d] of [[f, r.n.first_name, "first_name", 0], [s, r.n.second_name, "second_name", 4], [p, r.n.staff, "person", 8]])
                    if (v >= limit) {
                        bad = true;
                        put("links_awards", { ...base, row: i, record: rec, field: `award_history.${which}_${what}`, offset: o + at + d, value: v, limit, fixable: true });
                    }
                if (bad || p < 0 || p >= db.nStaff)
                    return;
                const po = p * db.L.size, pf = db.sbuf.readInt32LE(po + S.S_FIRST), ps = db.sbuf.readInt32LE(po + S.S_SECOND);
                if (f === pf && s === ps)
                    return;
                const nm = (x, y) => [db.nameText("first", x), db.nameText("second", y)].filter(x => x && x !== "?").join(" "), a = nm(f, s), c = nm(pf, ps);
                if (a && c && a !== c)
                    put("links_award_names", { ...base, row: i, record: rec, field: `award_history.${which}_person`, offset: o + at + 8, value: p, limit: r.n.staff, fixable: false, note: `${a} ≠ ${c}` });
            });
        }
    }
    // 3. in the list of a club that is not theirs
    for (let c = 0; c < db.nDom + db.nNat; c++) {
        const seen = new Set(), co = db.clubBuf(c)[1];
        db.rosterSlots(c).forEach((p, k) => {
            if (p < 0 || p >= db.nStaff || seen.has(p))
                return;
            seen.add(p);
            const own = db.sbuf.readInt32LE(p * db.L.size + (c < db.nDom ? S.S_CLUB : S.S_NATION_CONTRACTED));
            if (own === c || own < 0 || own >= db.nDom + db.nNat)
                return; // a person with no club at all is in "Club lists and counters"
            put("links_two_clubs", { file: c < db.nDom ? "club.dat" : "nat_club.dat", row: c < db.nDom ? c : c - db.nDom, record: db.clubName(c), field: "club.club_list", offset: co + S.ROSTER0 + 4 * k, value: p, limit: db.nStaff, effect: "kept", confidence: "PROBABLE", fixable: true, note: `${r.person(p)}: ${db.clubName(own)}` });
        });
    }
    // 4. to a record of the wrong kind: a club where a national team belongs and the other way round
    {
        const kind = (file, row, record, field, offset, v, note) => put("links_kind", { file, row, record, field, offset, value: v, limit: r.n.club, effect: "kept", confidence: "CONFIRMED", fixable: false, note });
        for (let s = 0; s < db.nStaff; s++) {
            const o = s * db.L.size, c = db.sbuf.readInt32LE(o + S.S_CLUB), t = db.sbuf.readInt32LE(o + S.S_NATION_CONTRACTED);
            if (c >= db.nDom && c < r.n.club)
                kind("staff.dat", s, r.person(s), "person.club", o + S.S_CLUB, c, db.clubName(c));
            if (t >= 0 && t < db.nDom)
                kind("staff.dat", s, r.person(s), "person.national_team", o + S.S_NATION_CONTRACTED, t, db.clubName(t));
        }
        for (const key of ["comp_history", "nat_comp_history"]) {
            const t = TABLES.find(x => x.key === key), b = r.buf(t.file), nat = key === "nat_comp_history";
            for (let i = 0, n = r.rows(t); i < n; i++)
                t.places.forEach(p => { if (p.target !== "club")
                    return; const o = i * t.size + p.at, v = b.readInt32LE(o); if (v >= 0 && v < r.n.club && (v >= db.nDom) !== nat)
                    kind(t.file, i, r.record(t, i), `${key}.${p.label}`, o, v, db.clubName(v)); });
        }
    }
    const res = [...out].map(([id, findings]) => ({ id, findings }));
    res.splice(3, 0, { id: "links_shifted", findings: [], shifts: shifts(r) });
    return res;
}
// ---------------------------------------------------------------- the fix
/** Sets the wrong links of these checks to "no record" (in memory: the caller saves). Links that a record needs stay. Returns how many changed. */
function fixLinks(db, ids) {
    const want = new Set(ids), r = new Reader(db);
    let n = 0;
    const bufs = new Map();
    const buf = (file) => {
        if (file === "staff.dat")
            return db.sbuf;
        if (["club.dat", "nat_club.dat", "nation.dat"].includes(file)) {
            db.dirty.add(file);
            return r.buf(file);
        }
        let b = bufs.get(file);
        if (!b) {
            b = Buffer.from(r.buf(file));
            bufs.set(file, b);
            db.extra.set(file, b);
        }
        return b;
    };
    for (const c of linkChecks(db)) {
        if (!want.has(c.id) || c.id === "links_two_clubs")
            continue;
        for (const f of c.findings) {
            if (!f.fixable)
                continue;
            const b = buf(f.file);
            if (c.id === "links_awards_third") { // the second half of the points of the second place and the whole third place are the start of the next line
                b.writeInt32LE(b.readInt16LE(f.offset - 2), f.offset - 2);
                b.fill(0xff, f.offset + 2, f.offset + 14);
                b.writeInt32LE(0, f.offset + 14);
            }
            else
                b.writeInt32LE(-1, f.offset);
            n++;
        }
    }
    if (want.has("links_two_clubs")) {
        for (const f of linkChecks(db).find(c => c.id === "links_two_clubs").findings) {
            const cid = f.file === "club.dat" ? f.row : db.nDom + f.row;
            db.updateRoster(cid, db.members().get(cid) ?? []);
            n++;
        }
    }
    if (n)
        db.resetMembers();
    return n;
}
const FROM_CODE = " Read from the code of the game (0x5315a0, in the Rust port of cm0102.exe), not tried in the game.";
exports.LINK_TEXTS = {
    links_box: { title: "People linked to data that does not exist", level: "stop", fix: "Clear those links",
        info: "The number of the player data, staff data or preferences of a person is past the end of that table. The game shows an error box for each and goes on without the data. The other checks need these links, so they run after this is fixed." + FROM_CODE,
        sideEffects: "The person has no such data any more. \"People whose job needs data they do not have\" then gives new data." },
    links_kept: { title: "Links past the end of a table that the game follows", level: "warn", fix: "Clear those links",
        info: "The number of another record is higher than the records of its table, and the game does not compare it: the link points to memory after the table. What is shown or used there is chance, and the game can close. Links that a record cannot do without (the nation, club or name of a person) stay: choose the right one in the editor." + FROM_CODE,
        sideEffects: "The record has \"none\" there until you choose another one." },
    links_none: { title: "Links past the end of a table that the game ignores", level: "info", fix: "Clear those links",
        info: "The number of another record is higher than the records of its table. The game compares these and takes them as \"none\", for example the favourite and disliked staff of clubs in CM 70-71 (a number just past the last person meets one of the empty people that the game adds). What the maker meant is lost: another tool changed the numbers of the people without these links." + FROM_CODE,
        sideEffects: "None in the game: it does the same when it loads the database." },
    links_awards: { title: "Award winners past the end of the names or people", level: "info", fix: "Clear those links",
        info: "The history of an award names a first name, second name, person or award that does not exist. The game only loads and saves this history and no screen shows it, so nothing happens in the game. The Awards page of this tool and an export show the line without the name.",
        sideEffects: "The place of that year has no name (or person) any more. The name was already lost." },
    links_awards_third: { title: "Award lines with their third place written over", level: "info", fix: "Clear the third place",
        info: "A community tool wrote the lines of the award history too close together, so the third place of a line holds the start of the next line (its number, award and year). Tools show a random person there. The game shows this history on no screen. Found in the updates from April 2017 on.",
        sideEffects: "These lines have no third place any more. The original third place was already lost." },
    links_award_names: { title: "Awards whose name is not the name of the linked person", level: "info", fix: null,
        info: "Each place of the award history holds a name and the number of a person. In the original database the two always agree. Here they do not: the people or the names were numbered again by a tool that left the award history behind. The database cannot say which of the two is right. The game shows this history on no screen. Choose the winner again on the Awards page if it matters.",
        sideEffects: "" },
    links_kind: { title: "Club where a national team belongs, or the other way round", level: "info", fix: null,
        info: "A person's club is a national team, his national team is a club, or the history of a competition has a club among national teams (often host 0, the first club of the table, written by a tool that meant \"none\"). Choose the right one in the editor.",
        sideEffects: "" },
    links_two_clubs: { title: "People in the list of a club that is not theirs", level: "warn", fix: "Take them out of that list",
        info: "The person belongs to one club and stands in the list of another too, so two clubs count on him. What the game does with him was not tried. The fix keeps the club of the person.",
        sideEffects: "The other club has one person less. Check that the club of the person is the right one first." },
    links_shifted: { title: "Links that a deletion moved to the wrong record", level: "warn", fix: null,
        info: "CM Database Builder up to 2.9 did not move three kinds of links when it deleted a city, a stadium or a club: the city of the referees, the second stadium of the clubs and the third place in the history of the club competitions. Every such link to a later record then names the record after the right one. Each link looks fine by itself, so this check compares all of them with their nations: it speaks up when most fit again after going back. It does not see a deletion near the end of the table or in a database with few such links, and it cannot tell which single links are wrong. Restore the backup from before the deletion (Backups & Log), or compare with the original database (Compare Databases). Builder 3.0 moves these links.",
        sideEffects: "" },
    links_np: { title: "Preferred players of staff that do not exist", level: "info", fix: "Clear those links",
        info: "Left over in the original database too (329 on 3.9.68). The game takes them as \"none\"." + FROM_CODE,
        sideEffects: "None in the game: it does the same when it loads the database." },
};
const FIELD_NAMES = { "official.city": "Cities of referees", "club.second_stadium": "Second stadiums of clubs", "comp_history.third": "Third places of club competitions" };
/** one line of text for a wrong link: where, which link, its number and what it shows */
const findingText = (f) => `${f.record} (${f.file} ${f.row}), ${f.field.split(".")[1].replace(/_/g, " ")}: ` + (f.note ?? `${f.value}, the table has ${f.limit}`);
exports.findingText = findingText;
const shiftText = (s) => `${FIELD_NAMES[s.field]}: ${s.moved} of ${s.links} links seem moved by ${s.steps === 1 ? "one deletion" : `at least ${s.steps} deletions`}. In the right nation now: ${s.fitNow} of ${s.compared}. After going back: ${s.fitBack}.`;
exports.shiftText = shiftText;
