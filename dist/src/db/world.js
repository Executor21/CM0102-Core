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
exports.edClubList = edClubList;
exports.edClubGet = edClubGet;
exports.edClubLookups = edClubLookups;
exports.edClubSave = edClubSave;
exports.edNationList = edNationList;
exports.edNationGet = edNationGet;
exports.edNationSave = edNationSave;
exports.edCompList = edCompList;
exports.edCompGet = edCompGet;
exports.edNationalTeams = edNationalTeams;
exports.edCompSave = edCompSave;
exports.edClubSwapDivision = edClubSwapDivision;
// Clubs, nations, competitions and their history for the editor.
// Every write: checked first, backup, journal while writing, re-read from disk and verified (Database.save + checks here).
const rules_1 = require("./rules");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const binary_1 = require("./binary");
const text_1 = require("./text");
const database_1 = require("./database");
const importer_1 = require("./importer");
const rows_1 = require("./rows");
const S = __importStar(require("./schema"));
const editor_1 = require("./editor");
const extras_1 = require("./extras");
const noJournal = (dir) => { const j = (0, database_1.readJournal)(dir); if (j)
    throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`); };
const healthy = (db) => { if (db.problems.length)
    throw new binary_1.CMError("the database is damaged: " + db.problems.join("; ")); };
// ---------------------------------------------------------------- record layouts (checked against the SI database)
// club.dat (581): name 4, short 56, nation 83, division 87, last division 91, last position 95, reserve division 96,
//   status 100, cash 101, stadium 105, own stadium 109, reserve stadium 110, attendance 115, min 119, max 123, training 127,
//   reputation 128 (x500), plc 130, colours 131-154, favourite staff 155, disliked staff 167, rivals 179 (3 ints), roster 191
const C_STADIUM = 105, C_RIVALS = 179;
// nation.dat (290): name 4, short 56, three letters 83, nationality 87, continent 113, capital 122, stadium 128,
//   game importance 132, league standard 133, clubs 134, staff 136, reputation 142 (0-10000)
const N_SHORT = 56, N_THREE = 83, N_NATIONALITY = 87, N_CONTINENT = 113, N_REP = 142, N_STANDARD = 133;
// More nation bytes, named by Bosman Edition 0.8.9 (schema.json nation_names_1, from the code of cm0102.exe):
//   sub_region 117 (area 1-24: friendlies, tours, scouts), region 118 (0-14, 14 = UK & Ireland: work permits),
//   capital city 122, state of development 126 (1 developed, 2 developing, 3 poor: player values, wages),
//   EU membership 127 (2 EU/EEA for the non-EU rules and work permits, 1 not, 0 not set), national stadium 128,
//   game importance 132 (1 top to 4 minor; tours only to nations below 3), FIFA ranking points 168 (double),
//   UEFA coefficients 224 (6 doubles, oldest first; the ranking uses the sum of the first five), rivals 272 (3 nation ids)
const N_SUBREGION = 117, N_REGION = 118, N_CAPITAL = 122, N_DEVELOPMENT = 126, N_EU = 127, N_STADIUM = 128, N_IMPORTANCE = 132, N_FIFA = 168, N_UEFA = 224, N_RIVALS = 272;
const cityId = (v, n) => { const t = String(v ?? "").trim(); if (!t)
    return -1; const m = /\(#(\d+)\)\s*$/.exec(t); if (!m || Number(m[1]) >= n)
    throw new binary_1.CMError(`pick "${t}" from the list`); return Number(m[1]); };
// SI data marks "none" in these links with -2 (some rows hold other negative values); an empty choice keeps a "none" as it is
const putLink = (b, o, id, n) => { const cur = b.readInt32LE(o); if (id < 0 && !(cur >= 0 && cur < n))
    return; b.writeInt32LE(id < 0 ? -2 : id, o); };
const dbl = (b, o) => { const v = b.readDoubleLE(o); return String(Math.round(v * 1e6) / 1e6); };
// club_comp.dat / nation_comp.dat (107): name 4, short 56, three letters 83, continent 89, nation 93, reputation 105 (0-20)
const CO_NAME = 4, CO_SHORT = 56, CO_THREE = 83, CO_NATION = 93, CO_REP = 105;
// club_comp_history.dat / nation_comp_history.dat (26): id 0, competition 4, year 8 (short), winner 10, runner-up 14, third 18, 22 (-1)
// competition ids of nation_comp_history are counted after the club competitions; record ids carry on after the club history
const H_SIZE = 26;
// stadium.dat (78): name 4, city 56, capacity 60, seating 64, expansion 68
const ST_SIZE = 78;
const txt = (b, o, n) => (0, text_1.decodeText)(b, o, n);
function putText(b, o, n, v, what) {
    const t = v.trim();
    if (t.length > n - 1)
        throw new binary_1.CMError(`${what} is longer than ${n - 1} letters`);
    (0, text_1.encodeText)(t, n).copy(b, o);
}
function readOpt(dir, f) { const p = path.join(dir, f); return fs.existsSync(p) ? fs.readFileSync(p) : null; }
function edClubList(dir, query, filter = {}, sort = "name", desc = false, offset = 0, limit = 200) {
    const db = new database_1.Database(dir), mem = db.members();
    const q = (0, binary_1.norm)(query || "").trim(), qid = /^\d+$/.test(q) ? Number(q) : -1;
    const out = [];
    for (let c = 0; c < db.nDom; c++) {
        const r = (0, rows_1.clubRow)(db, c);
        if (q && c !== qid && !(0, binary_1.norm)(String(r.long_name)).includes(q) && !(0, binary_1.norm)(String(r.short_name)).includes(q) && !(0, binary_1.norm)(String(r.nation)).includes(q))
            continue;
        if (filter.nation && (0, binary_1.norm)(String(r.nation)) !== (0, binary_1.norm)(filter.nation))
            continue;
        if (filter.division && (0, binary_1.norm)(String(r.division)) !== (0, binary_1.norm)(filter.division))
            continue;
        if (filter.conds?.length && !filter.conds.every(c => { const v = r[c.field]; if (v === undefined)
            return false; const n = Number(v), w = Number(c.value), numeric = typeof v === "number" || (String(v).trim() !== "" && Number.isFinite(n)); if (numeric && Number.isFinite(w))
            return c.op === ">=" ? n >= w : c.op === "<=" ? n <= w : c.op === "=" ? n === w : n !== w; const a = (0, binary_1.norm)(String(v)), b = (0, binary_1.norm)(c.value); return c.op === "=" ? a === b : c.op === "!=" ? a !== b : c.op === ">=" ? a >= b : a <= b; }))
            continue;
        const m = mem.get(c) ?? [];
        out.push({ club_id: c, name: String(r.long_name), nation: String(r.nation), division: String(r.division), reputation: Number(r.reputation), cash: Number(r.cash),
            players: m.filter(([, j]) => j >= 11 && j <= 15).length, staff: m.filter(([, j]) => !(j >= 11 && j <= 15) || j >= 12).length });
    }
    const k = sort;
    out.sort((a, b) => { const x = a[k], y = b[k]; const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y)); return (desc ? -c : c) || a.club_id - b.club_id; });
    return { total: out.length, rows: out.slice(offset, offset + limit) };
}
const SLOT_GROUPS = [["Chairman", S.R_CHAIR, 1], ["Directors", S.R_DIR, 3], ["Manager", S.R_MAN, 1], ["Assistant manager", S.R_ASS, 1],
    ["Coaches", S.R_COACH, 5], ["Scouts", S.R_SCOUT, 7], ["Physios", S.R_PHYSIO, 3], ["Squad", S.R_SQUAD, S.SQUAD_SIZE]];
function edClubGet(dir, cid) {
    const db = new database_1.Database(dir);
    if (!(cid >= 0 && cid < db.nDom))
        throw new binary_1.CMError(`club_id ${cid} does not exist`);
    const row = (0, rows_1.clubRow)(db, cid), o = cid * S.CLUB_SIZE, b = db.cbuf;
    const st = readOpt(dir, "stadium.dat"), si = b.readInt32LE(o + C_STADIUM);
    const stadium = st && si >= 0 && si < st.length / ST_SIZE ? { name: txt(st, si * ST_SIZE + 4, 51), capacity: st.readInt32LE(si * ST_SIZE + 60), seating: st.readInt32LE(si * ST_SIZE + 64) } : null;
    const rivals = [0, 1, 2].map(i => db.clubName(b.readInt32LE(o + C_RIVALS + 4 * i))).filter(Boolean);
    const slots = db.rosterSlots(cid), mem = new Map(db.members().get(cid) ?? []);
    const roster = SLOT_GROUPS.map(([name, start, n]) => ({ name, limit: n,
        people: slots.slice(start, start + n).filter(x => x >= 0 && x < db.nStaff).map(x => ({ staff_id: x, name: db.fullName(x), job: editor_1.ALL_JOBS[mem.get(x) ?? -1] ?? "", player: db.po(x) >= 0 })) }));
    const failed = database_1.Database.buildRoster(db.members().get(cid) ?? []).failed.map(x => ({ staff_id: x, name: db.fullName(x), job: editor_1.ALL_JOBS[mem.get(x) ?? -1] ?? "" }));
    // titles from the club competition history
    const titles = [];
    const h = readOpt(dir, "club_comp_history.dat");
    if (h)
        for (let i = 0; i + H_SIZE <= h.length; i += H_SIZE)
            for (const [k, off] of [[1, 10], [2, 14], [3, 18]])
                if (h.readInt32LE(i + off) === cid)
                    titles.push({ competition: db.compName(h.readInt32LE(i + 4)), year: h.readInt16LE(i + 8), place: k });
    titles.sort((a, b) => b.year - a.year || a.place - b.place);
    return { club_id: cid, row, stadium, rivals, roster, failed, titles, meta: S.CLUB_FIELDS.map(f => ({ name: f.name, lo: f.lo, hi: f.hi })) };
}
function edClubLookups(dir) {
    const db = new database_1.Database(dir);
    return { divisions: [...new Set(db.comps.filter(Boolean))].sort((a, b) => a.localeCompare(b)) };
}
/** fields: long_name, short_name, nation, division, last_division, reserve_division, reputation, and the CLUB_FIELDS numbers */
function edClubSave(dir, cid, fields) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    if (!(cid >= 0 && cid < db.nDom))
        throw new binary_1.CMError(`club_id ${cid} does not exist`);
    const o = cid * S.CLUB_SIZE, errors = [];
    // names and nation are written here; the rest goes through the import's club checks
    const want = {};
    try {
        if ("long_name" in fields) {
            const v = fields.long_name.trim();
            if (!v)
                throw new binary_1.CMError("the club needs a name");
            const other = db.clubNames.findIndex((n, i) => i !== cid && (0, binary_1.norm)(n) === (0, binary_1.norm)(v));
            if (other >= 0)
                throw new binary_1.CMError(`another club is already called "${v}" (club_id ${other}); names must stay unique`);
            (0, rules_1.assertRename)("club", db.clubNames[cid], v);
            putText(db.cbuf, o + S.C_NAME, 51, v, "the name");
            want.long_name = v;
            db.clubNames[cid] = v;
        }
        if ("short_name" in fields) {
            putText(db.cbuf, o + S.C_SHORT, 26, fields.short_name, "the short name");
            want.short_name = fields.short_name.trim();
            db.clubShort[cid] = want.short_name;
        }
        if ("nation" in fields) {
            const nid = db.nationId.get((0, binary_1.norm)(fields.nation));
            if (nid === undefined)
                throw new binary_1.CMError(`nation "${fields.nation}" is not in the database`);
            const old = db.cbuf.readInt32LE(o + S.C_NATION);
            if (old !== nid) {
                db.cbuf.writeInt32LE(nid, o + S.C_NATION);
                for (const [n, d] of [[old, -1], [nid, 1]])
                    if (n >= 0 && n < db.nations.length) {
                        const p = n * S.NATION_SIZE + S.N_CLUBS;
                        db.nbuf.writeInt16LE(Math.max(0, db.nbuf.readInt16LE(p) + d), p);
                    }
                db.dirty.add("nation.dat");
            }
            want.nation = db.nations[nid];
        }
    }
    catch (e) {
        errors.push(e.message);
    }
    const row = { club_id: String(cid) };
    for (const [k, v] of Object.entries(fields))
        if (!["long_name", "short_name", "nation"].includes(k))
            row[k] = String(v ?? "").trim();
    const plan = (0, importer_1.planClubs)(db, [row]);
    errors.push(...plan.errors.map(e => e.replace(/^row \d+:\s*/, "")));
    if (errors.length)
        return { ok: false, errors, backup: "" };
    const counts = (0, rules_1.divisionCounts)(db), oldDiv = db.cbuf.readInt32LE(o + S.C_DIV);
    (0, importer_1.applyPlan)(db, plan);
    const moved = (0, rules_1.divisionMoveProblem)(db, cid, oldDiv, db.cbuf.readInt32LE(o + S.C_DIV), counts);
    if (moved)
        return { ok: false, errors: [moved], backup: "" };
    db.dirty.add("club.dat");
    const before = (0, rows_1.clubRow)(db, cid);
    const backup = db.save() ?? "";
    const c = new database_1.Database(dir), after = (0, rows_1.clubRow)(c, cid);
    for (const [k, v] of Object.entries(before))
        if (String(after[k]) !== String(v))
            throw new binary_1.CMError(`verification failed for ${k} of the club - restore the backup ${backup}!`);
    if (c.problems.length)
        throw new binary_1.CMError(`verification failed (${c.problems.join("; ")}) - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
// ---------------------------------------------------------------- nations
function edNationList(dir, query = "") {
    const db = new database_1.Database(dir), b = db.nbuf, q = (0, binary_1.norm)(query).trim(), out = [];
    for (let i = 0; i < db.nations.length; i++) {
        const o = i * S.NATION_SIZE, name = db.nations[i];
        if (q && !(0, binary_1.norm)(name).includes(q) && !(0, binary_1.norm)(txt(b, o + N_THREE, 4)).includes(q))
            continue;
        out.push({ nation_id: i, name, three: txt(b, o + N_THREE, 4), continent: b.readInt32LE(o + N_CONTINENT), reputation: b.readInt16LE(o + N_REP),
            standard: b[o + N_STANDARD], clubs: b.readInt16LE(o + S.N_CLUBS), staff: b.readInt32LE(o + S.N_STAFF) });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
}
function edNationGet(dir, nid) {
    const db = new database_1.Database(dir);
    if (!(nid >= 0 && nid < db.nations.length))
        throw new binary_1.CMError(`nation_id ${nid} does not exist`);
    const b = db.nbuf, o = nid * S.NATION_SIZE;
    const cities = (0, extras_1.cityNames)(dir, db), stadiums = (0, extras_1.stadiumLabels)(dir, db, cities), ci = b.readInt32LE(o + N_CAPITAL), si = b.readInt32LE(o + N_STADIUM);
    const r = { nation_id: nid, name: db.nations[nid], short_name: txt(b, o + N_SHORT, 26), three: txt(b, o + N_THREE, 4), nationality: txt(b, o + N_NATIONALITY, 26),
        reputation: b.readInt16LE(o + N_REP), standard: b[o + N_STANDARD], clubs: b.readInt16LE(o + S.N_CLUBS), staff: b.readInt32LE(o + S.N_STAFF),
        region: b.readInt8(o + N_REGION), sub_region: b.readInt8(o + N_SUBREGION), development: String(b.readInt8(o + N_DEVELOPMENT)), eu: String(b.readInt8(o + N_EU)), importance: b.readInt8(o + N_IMPORTANCE),
        capital: ci >= 0 && ci < cities.length ? `${cities[ci]} (#${ci})` : "", stadium: si >= 0 && si < stadiums.length ? stadiums[si] : "",
        fifa_points: dbl(b, o + N_FIFA), rival_1: "", rival_2: "", rival_3: "" };
    {
        const cb = readOpt(dir, "continent.dat"), cid = b.readInt32LE(o + N_CONTINENT);
        r.continent = "";
        r.federation = "";
        r.continents = [];
        if (cb) {
            const n = Math.floor(cb.length / 198);
            r.continents = Array.from({ length: n }, (_, i) => txt(cb, i * 198 + 4, 27));
            if (cid >= 0 && cid < n) {
                r.continent = r.continents[cid];
                r.federation = `${txt(cb, cid * 198 + 61, 102)} (${txt(cb, cid * 198 + 163, 27)})`;
            }
        }
    }
    for (let k = 0; k < 6; k++)
        r[`uefa_${k + 1}`] = dbl(b, o + N_UEFA + 8 * k);
    for (let k = 0; k < 3; k++)
        r[`rival_${k + 1}`] = db.nationName(b.readInt32LE(o + N_RIVALS + 4 * k));
    return r;
}
function edNationSave(dir, nid, fields) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    if (!(nid >= 0 && nid < db.nations.length))
        throw new binary_1.CMError(`nation_id ${nid} does not exist`);
    const b = db.nbuf, o = nid * S.NATION_SIZE, errors = [];
    const int = (k, lo, hi) => { const n = Number(fields[k]); if (!Number.isInteger(n) || n < lo || n > hi) {
        errors.push(`${k} must be a whole number ${lo}-${hi}`);
        return null;
    } return n; };
    try {
        if ("name" in fields) {
            const v = fields.name.trim();
            if (!v)
                throw new binary_1.CMError("the nation needs a name");
            const other = db.nations.findIndex((n, i) => i !== nid && (0, binary_1.norm)(n) === (0, binary_1.norm)(v));
            if (other >= 0)
                throw new binary_1.CMError(`another nation is already called "${v}"`);
            (0, rules_1.assertRename)("nation", db.nations[nid], v);
            putText(b, o + S.N_NAME, 51, v, "the name");
        }
        if ("continent" in fields) {
            const cb = readOpt(dir, "continent.dat"), t = String(fields.continent ?? "").trim();
            let id = -1;
            if (cb)
                for (let i = 0; i < Math.floor(cb.length / 198); i++)
                    if ((0, binary_1.norm)(txt(cb, i * 198 + 4, 27)) === (0, binary_1.norm)(t))
                        id = i;
            if (t && id < 0)
                throw new binary_1.CMError(`continent "${t}" is not in the database`);
            if (id >= 0 && id !== b.readInt32LE(o + N_CONTINENT))
                b.writeInt32LE(id, o + N_CONTINENT);
        }
        if ("short_name" in fields)
            putText(b, o + N_SHORT, 26, fields.short_name, "the short name");
        if ("three" in fields)
            putText(b, o + N_THREE, 4, fields.three.toUpperCase(), "the three-letter name");
        if ("nationality" in fields)
            putText(b, o + N_NATIONALITY, 26, fields.nationality, "the nationality");
    }
    catch (e) {
        errors.push(e.message);
    }
    if ("reputation" in fields) {
        const n = int("reputation", 0, 10000);
        if (n !== null)
            b.writeInt16LE(n, o + N_REP);
    }
    if ("standard" in fields) {
        const n = int("standard", 0, 20);
        if (n !== null)
            b[o + N_STANDARD] = n;
    }
    for (const [k, off, lo, hi] of [["region", N_REGION, 0, 14], ["sub_region", N_SUBREGION, 0, 24], ["development", N_DEVELOPMENT, 0, 3], ["eu", N_EU, 0, 2], ["importance", N_IMPORTANCE, 0, 4]])
        if (k in fields) {
            const n = int(k, lo, hi);
            if (n !== null)
                b.writeInt8(n, o + off);
        }
    const dblIn = (k, off, lo, hi) => { if (!(k in fields))
        return; const t = String(fields[k] ?? "").trim().replace(",", "."), n = Number(t); if (t === "" || !Number.isFinite(n) || n < lo || n > hi)
        errors.push(`${k} must be a number ${lo} to ${hi}`);
    else
        b.writeDoubleLE(n, o + off); };
    dblIn("fifa_points", N_FIFA, 0, 100000);
    for (let k = 0; k < 6; k++)
        dblIn(`uefa_${k + 1}`, N_UEFA + 8 * k, 0, 1000);
    if ("capital" in fields || "stadium" in fields) {
        const nc = (readOpt(dir, "city.dat")?.length ?? 0) / 56, ns = (readOpt(dir, "stadium.dat")?.length ?? 0) / 78;
        try {
            if ("capital" in fields)
                putLink(b, o + N_CAPITAL, cityId(fields.capital, nc), nc);
        }
        catch (e) {
            errors.push("capital: " + e.message);
        }
        try {
            if ("stadium" in fields)
                putLink(b, o + N_STADIUM, cityId(fields.stadium, ns), ns);
        }
        catch (e) {
            errors.push("national stadium: " + e.message);
        }
    }
    for (let k = 0; k < 3; k++) {
        const key = `rival_${k + 1}`;
        if (!(key in fields))
            continue;
        const t = String(fields[key] ?? "").trim(), id = t ? db.nationId.get((0, binary_1.norm)(t)) : -1;
        if (id === undefined)
            errors.push(`rival nation "${t}" is not in the database`);
        else if (id === nid)
            errors.push("a nation cannot be its own rival");
        else
            putLink(b, o + N_RIVALS + 4 * k, id, db.nations.length);
    }
    if (errors.length)
        return { ok: false, errors, backup: "" };
    db.dirty.add("nation.dat");
    const want = Buffer.from(b.subarray(o, o + S.NATION_SIZE));
    const backup = db.save() ?? "";
    const back = fs.readFileSync(path.join(dir, "nation.dat")).subarray(o, o + S.NATION_SIZE);
    if (!back.equals(want) || new database_1.Database(dir).problems.length)
        throw new binary_1.CMError(`verification failed for the nation - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
const COMP_FILE = { club: "club_comp.dat", nation: "nation_comp.dat" };
const HIST_FILE = { club: "club_comp_history.dat", nation: "nation_comp_history.dat" };
const HIST_TID = { club: 19, nation: 20 };
const COMP_TID = { club: 12, nation: 16 };
function edCompList(dir, kind, query = "") {
    const db = new database_1.Database(dir), b = readOpt(dir, COMP_FILE[kind]) ?? Buffer.alloc(0), q = (0, binary_1.norm)(query).trim(), out = [];
    const h = readOpt(dir, HIST_FILE[kind]) ?? Buffer.alloc(0), base = kind === "nation" ? db.comps.length : 0, cnt = new Map();
    for (let i = 0; i + H_SIZE <= h.length; i += H_SIZE) {
        const c = h.readInt32LE(i + 4) - base;
        cnt.set(c, (cnt.get(c) ?? 0) + 1);
    }
    for (let i = 0; i < b.length / S.COMP_SIZE; i++) {
        const o = i * S.COMP_SIZE, name = txt(b, o + CO_NAME, 51);
        if (q && !(0, binary_1.norm)(name).includes(q))
            continue;
        out.push({ comp_id: i, name, short_name: txt(b, o + CO_SHORT, 26), three: txt(b, o + CO_THREE, 4), nation: db.nationName(b.readInt32LE(o + CO_NATION)), reputation: b.readInt16LE(o + CO_REP), history: cnt.get(i) ?? 0 });
    }
    return out.sort((a, b) => a.nation.localeCompare(b.nation) || a.name.localeCompare(b.name));
}
function readCompHist(dir, kind) {
    const h = readOpt(dir, HIST_FILE[kind]) ?? Buffer.alloc(0), recs = [];
    for (let i = 0; i + H_SIZE <= h.length; i += H_SIZE)
        recs.push({ comp: h.readInt32LE(i + 4), year: h.readInt16LE(i + 8), w: h.readInt32LE(i + 10), r: h.readInt32LE(i + 14), t: h.readInt32LE(i + 18), x: h.readInt32LE(i + 22) });
    return recs;
}
function edCompGet(dir, kind, comp) {
    const db = new database_1.Database(dir), b = readOpt(dir, COMP_FILE[kind]);
    if (!b || !(comp >= 0 && comp < b.length / S.COMP_SIZE))
        throw new binary_1.CMError(`competition ${comp} does not exist`);
    const o = comp * S.COMP_SIZE, base = kind === "nation" ? db.comps.length : 0;
    const history = readCompHist(dir, kind).filter(r => r.comp === base + comp)
        .map(r => ({ year: r.year, winner: db.clubName(r.w), runner_up: db.clubName(r.r), third: db.clubName(r.t) })).sort((a, b) => b.year - a.year);
    // teams that can appear: domestic clubs for club competitions, national teams for nation competitions
    const teams = [];
    let have = 0, reserve = 0;
    if (kind === "club")
        for (let c = 0; c < db.nDom; c++) {
            const d = db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_DIV), r = db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_RESDIV);
            if (d === comp) {
                have++;
                if (teams.length < 400)
                    teams.push(db.clubNames[c]);
            }
            if (r === comp)
                reserve++;
        }
    const nm = txt(b, o + CO_NAME, 51), need = kind === "club" ? (0, rules_1.minClubs)(nm) : 0;
    return { comp_id: comp, kind, name: nm, short_name: txt(b, o + CO_SHORT, 26), three: txt(b, o + CO_THREE, 4), nation: db.nationName(b.readInt32LE(o + CO_NATION)), reputation: b.readInt16LE(o + CO_REP), history, teams: teams.sort((x, y) => x.localeCompare(y)), have, need, reserve };
}
function edNationalTeams(dir) {
    const db = new database_1.Database(dir), out = [];
    for (let i = 0; i < db.nNat; i++)
        out.push(db.clubName(db.nDom + i));
    return [...new Set(out.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}
/** names, reputation and (when given) the complete new history of one competition */
function edCompSave(dir, kind, comp, fields, history) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    const file = path.join(dir, COMP_FILE[kind]), b = fs.readFileSync(file);
    if (!(comp >= 0 && comp < b.length / S.COMP_SIZE))
        throw new binary_1.CMError(`competition ${comp} does not exist`);
    const o = comp * S.COMP_SIZE, errors = [];
    // the game finds most competitions by their long name at every start (set_key_ids 0x601a40): those names stay;
    // short names and three-letter codes are not looked up
    try {
        if ("name" in fields && fields.name.trim() !== txt(b, o + CO_NAME, 51)) {
            const v = fields.name.trim();
            if (!v)
                throw new binary_1.CMError("the competition needs a name");
            (0, rules_1.assertRename)("comp", txt(b, o + CO_NAME, 51), v);
            for (const f of ["club_comp.dat", "nation_comp.dat"]) {
                const x = f === COMP_FILE[kind] ? b : (readOpt(dir, f) ?? Buffer.alloc(0));
                for (let i = 0; i < x.length / S.COMP_SIZE; i++)
                    if (!(x === b && i === comp) && (0, binary_1.norm)(txt(x, i * S.COMP_SIZE + CO_NAME, 51)) === (0, binary_1.norm)(v))
                        throw new binary_1.CMError(`another competition is already called "${v}"`);
            }
            putText(b, o + CO_NAME, 51, v, "the name");
        }
        if ("short_name" in fields)
            putText(b, o + CO_SHORT, 26, fields.short_name, "the short name");
        if ("three" in fields)
            putText(b, o + CO_THREE, 4, fields.three.toUpperCase(), "the three-letter name");
    }
    catch (e) {
        errors.push(e.message);
    }
    if ("reputation" in fields) {
        const n = Number(fields.reputation);
        if (!Number.isInteger(n) || n < 0 || n > 20)
            errors.push("reputation must be a whole number 0-20");
        else
            b.writeInt16LE(n, o + CO_REP);
    }
    // history
    let histBuf = null, other = null, otherKind = kind === "club" ? "nation" : "club";
    const base = kind === "nation" ? db.comps.length : 0, cid = base + comp;
    if (history) {
        // names are not unique (the senior and the under-21 team of a nation have the same one, and so do some clubs): a year that keeps
        // its name keeps its team, and new lines of an under-21 competition get under-21 teams
        const mine = readCompHist(dir, kind).filter(r => r.comp === cid), before = new Map(mine.map(r => [r.year, r]));
        const half = db.nDom + db.nNat / 2, won = mine.map(r => r.w).filter(w => w >= db.nDom), u21 = kind === "nation" && won.filter(w => w >= half).length * 2 > won.length;
        const teamId = (name, line, what, was) => {
            const v = name.trim();
            if (v === db.clubName(was))
                return was;
            if (!v)
                return -1;
            let id = -1;
            if (kind === "club")
                id = db.clubId.get((0, binary_1.norm)(v)) ?? -1;
            else
                for (let k = 0; k < db.nNat; k++) {
                    const i = u21 ? (k + Math.floor(db.nNat / 2)) % db.nNat : k;
                    if ((0, binary_1.norm)(db.clubName(db.nDom + i)) === (0, binary_1.norm)(v)) {
                        id = db.nDom + i;
                        break;
                    }
                }
            if (id < 0)
                errors.push(`history line ${line}: ${what} "${v}" is not in the database`);
            return id;
        };
        const rows = history.map((r, i) => {
            const y = Number(String(r.year).trim());
            if (!Number.isInteger(y) || y < 1850 || y > 2100)
                errors.push(`history line ${i + 1}: year must be a whole number 1850-2100`);
            const b4 = before.get(y);
            return { comp: cid, year: y, w: teamId(r.winner, i + 1, "winner", b4?.w ?? -1), r: teamId(r.runner_up, i + 1, "runner-up", b4?.r ?? -1), t: teamId(r.third, i + 1, "third", b4?.t ?? -1), x: b4?.x ?? -1 };
        });
        const years = rows.map(r => r.year);
        const dup = years.find((y, i) => years.indexOf(y) !== i);
        if (dup !== undefined)
            errors.push(`history: the year ${dup} appears twice`);
        if (!errors.length) {
            const old = readCompHist(dir, kind);
            const keep = old.filter(r => r.comp !== cid);
            const all = [...keep, ...rows.sort((a, b) => a.year - b.year)];
            // record ids: club history 0..n-1, nation history carries on after it
            const clubCount = kind === "club" ? all.length : readCompHist(dir, "club").length;
            const enc = (recs, first) => { const out = Buffer.alloc(recs.length * H_SIZE); recs.forEach((r, i) => { const p = i * H_SIZE; out.writeInt32LE(first + i, p); out.writeInt32LE(r.comp, p + 4); out.writeInt16LE(r.year, p + 8); out.writeInt32LE(r.w, p + 10); out.writeInt32LE(r.r, p + 14); out.writeInt32LE(r.t, p + 18); out.writeInt32LE(r.x, p + 22); }); return out; };
            histBuf = enc(all, kind === "club" ? 0 : clubCount);
            if (kind === "club") {
                const nat = readCompHist(dir, "nation");
                if (nat.length)
                    other = enc(nat, clubCount);
            }
            if (!all.length)
                errors.push("a competition history table cannot be left completely empty");
        }
    }
    if (errors.length)
        return { ok: false, errors, backup: "" };
    db.extra.set(COMP_FILE[kind], b);
    if (histBuf) {
        db.extra.set(HIST_FILE[kind], histBuf);
        if (db.byTid.has(HIST_TID[kind]))
            db.setIndex(HIST_TID[kind], histBuf.length / H_SIZE);
        if (other)
            db.extra.set(HIST_FILE[otherKind], other);
    }
    if (!db.byTid.has(COMP_TID[kind])) { /* index has no entry: nothing to update */ }
    const backup = db.save() ?? "";
    const c = new database_1.Database(dir);
    if (c.problems.length)
        throw new binary_1.CMError(`verification failed (${c.problems.join("; ")}) - restore the backup ${backup}!`);
    if (!fs.readFileSync(file).equals(b))
        throw new binary_1.CMError(`verification failed for the competition - restore the backup ${backup}!`);
    if (histBuf && !fs.readFileSync(path.join(dir, HIST_FILE[kind])).equals(histBuf))
        throw new binary_1.CMError(`verification failed for the history - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
/** two clubs exchange divisions (the way to promote / relegate between leagues that take a fixed number of clubs) */
function edClubSwapDivision(dir, a, bName) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    if (!(a >= 0 && a < db.nDom))
        throw new binary_1.CMError(`club_id ${a} does not exist`);
    const b = db.clubId.get((0, binary_1.norm)(bName));
    if (b === undefined || b >= db.nDom)
        return { ok: false, errors: [`club "${bName}" is not in the database`], backup: "" };
    if (b === a)
        return { ok: false, errors: ["choose another club"], backup: "" };
    const pa = a * S.CLUB_SIZE + S.C_DIV, pb = b * S.CLUB_SIZE + S.C_DIV, da = db.cbuf.readInt32LE(pa), dbv = db.cbuf.readInt32LE(pb);
    if (da === dbv)
        return { ok: false, errors: ["both clubs are already in the same division"], backup: "" };
    if (da < 0 || dbv < 0)
        return { ok: false, errors: ["both clubs need a division"], backup: "" };
    for (const [c, to] of [[a, dbv], [b, da]])
        if (db.comps[to] === "American Major League")
            return { ok: false, errors: [`the game knows only its own 12 clubs in the American Major League - ${db.clubNames[c]} cannot be put there`], backup: "" };
    db.cbuf.writeInt32LE(dbv, pa);
    db.cbuf.writeInt32LE(da, pb);
    db.dirty.add("club.dat");
    const backup = db.save() ?? "";
    const c = new database_1.Database(dir);
    if (c.cbuf.readInt32LE(pa) !== dbv || c.cbuf.readInt32LE(pb) !== da || c.problems.length)
        throw new binary_1.CMError(`verification failed - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup, a: { club: db.clubNames[a], division: db.comps[dbv] }, b: { club: db.clubNames[b], division: db.comps[da] } };
}
