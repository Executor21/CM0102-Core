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
exports.OF_ATTR = void 0;
exports.edLogAdd = edLogAdd;
exports.edUndoInfo = edUndoInfo;
exports.edUndo = edUndo;
exports.edLog = edLog;
exports.edBackups = edBackups;
exports.cityNames = cityNames;
exports.edStadiumList = edStadiumList;
exports.stadiumLabels = stadiumLabels;
exports.edStadiumLookups = edStadiumLookups;
exports.edStadiumSave = edStadiumSave;
exports.edWeatherRegions = edWeatherRegions;
exports.edCityList = edCityList;
exports.edCitySave = edCitySave;
exports.edAwardList = edAwardList;
exports.edAwardGet = edAwardGet;
exports.edPeopleIndex = edPeopleIndex;
exports.edAwardSave = edAwardSave;
exports.edOfficialList = edOfficialList;
exports.edOfficialGet = edOfficialGet;
exports.edOfficialSave = edOfficialSave;
exports.edColours = edColours;
exports.edColourSave = edColourSave;
exports.edClubExtras = edClubExtras;
exports.edClubExtrasSave = edClubExtrasSave;
exports.edClubSetStadium = edClubSetStadium;
exports.edDuplicates = edDuplicates;
exports.edPeopleCards = edPeopleCards;
exports.edMerge = edMerge;
exports.edMergeMany = edMergeMany;
exports.edHistoryDelete = edHistoryDelete;
// Backups & change log, stadiums & cities, award history, officials, colours, duplicates.
// Writes follow the same rules as everywhere: check first, backup + journal (Database.save), re-read and verify.
const rules_1 = require("./rules");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const binary_1 = require("./binary");
const database_1 = require("./database");
const text_1 = require("./text");
const dates_1 = require("./dates");
const tools_1 = require("./tools");
const blank_1 = require("./blank");
const S = __importStar(require("./schema"));
const editor_1 = require("./editor");
const rows_1 = require("./rows");
const noJournal = (dir) => { const j = (0, database_1.readJournal)(dir); if (j)
    throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`); };
const healthy = (db) => { if (db.problems.length)
    throw new binary_1.CMError("the database is damaged: " + db.problems.join("; ")); };
const readOpt = (dir, f) => { const p = path.join(dir, f); return fs.existsSync(p) ? fs.readFileSync(p) : null; };
function putText(b, o, n, v, what) { const t = v.trim(); if (t.length > n - 1)
    throw new binary_1.CMError(`${what} is longer than ${n - 1} letters`); (0, text_1.encodeText)(t, n).copy(b, o); }
function int(v, what, lo, hi) {
    const s = String(v ?? "").trim(), n = Number(s);
    if (s === "" || !Number.isInteger(n) || n < lo || n > hi)
        throw new binary_1.CMError(`${what} must be a whole number ${lo}-${hi} (is "${s}")`);
    return n;
}
/** "Name (id 123)" or a plain id -> staff id */
function staffIdOf(db, v) {
    const t = String(v ?? "").trim();
    if (!t)
        return -1;
    const m = /\(id (\d+)\)\s*$/.exec(t) ?? /^(\d+)$/.exec(t);
    if (!m)
        throw new binary_1.CMError(`pick the person from the list ("${t}")`);
    const id = Number(m[1]);
    db.so(id);
    return id;
}
const personLabel = (db, s) => s >= 0 && s < db.nStaff ? `${db.fullName(s)} (id ${s})` : "";
// ---------------------------------------------------------------- backups and change log
const LOG = "editor_log.jsonl";
function edLogAdd(dir, entry) {
    const root = path.join(dir, "cm0102db_backup");
    fs.mkdirSync(root, { recursive: true });
    const backups = (entry.backups ?? (entry.backup ? [entry.backup] : [])).filter(Boolean).map(b => path.basename(b));
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    fs.appendFileSync(path.join(root, LOG), JSON.stringify({ when: new Date().toISOString(), id, ...entry, backup: backups[0] ?? "", backups }) + "\n");
    return id;
}
// ---------------------------------------------------------------- undo
/** the change that "Undo" would take back: the newest logged change that is not an undo and was not undone yet,
 *  provided everything after it was undone (so its backups still describe the files as they are now) */
function edUndoInfo(dir) {
    const log = edLog(dir, 100000); // newest first
    const undone = new Set(log.filter(e => e.undoes).map(e => e.undoes));
    for (const e of log) {
        if (e.undoes || (e.id && undone.has(e.id)))
            continue;
        const backups = e.backups?.length ? e.backups : e.backup ? [e.backup] : [];
        if (!e.id || !backups.length)
            return null; // an older entry without an id or a backup cannot be undone
        const have = new Set((0, tools_1.listBackups)(dir).map(b => b.name));
        if (!backups.every(b => have.has(b)))
            return null; // its backup was deleted
        return { id: e.id, when: e.when, action: e.action, summary: e.summary, backups };
    }
    return null;
}
/** restores the backups of that change (newest first); the files as they were are kept in a new backup */
function edUndo(dir, id) {
    noJournal(dir);
    const u = edUndoInfo(dir);
    if (!u || u.id !== id)
        throw new binary_1.CMError("this change can no longer be undone (something else changed since)");
    const made = [];
    for (const b of [...u.backups].reverse())
        made.push((0, tools_1.restoreBackup)(dir, b).backup);
    const db = new database_1.Database(dir);
    if (db.problems.length)
        throw new binary_1.CMError(`the database does not load after the undo (${db.problems.join("; ")}) - restore the backup ${made[made.length - 1]}`);
    edLogAdd(dir, { action: "undo", summary: `Undo: ${u.summary}`.slice(0, 2000), backups: made, undoes: u.id });
    return { undone: u, backups: made };
}
function edLog(dir, limit = 500) {
    const p = path.join(dir, "cm0102db_backup", LOG);
    if (!fs.existsSync(p))
        return [];
    return fs.readFileSync(p, "utf8").split("\n").filter(Boolean).map(l => { try {
        return JSON.parse(l);
    }
    catch {
        return null;
    } }).filter(Boolean).reverse().slice(0, limit);
}
function edBackups(dir) {
    const log = edLog(dir, 100000), by = new Map();
    for (const e of log)
        if (e.backup) {
            if (!by.has(e.backup))
                by.set(e.backup, []);
            by.get(e.backup).push(e.summary);
        }
    return (0, tools_1.listBackups)(dir).map(b => ({ name: b.name, when: b.when, files: b.files, bytes: b.bytes, what: by.get(b.name) ?? [] }));
}
// ---------------------------------------------------------------- stadiums and cities
// stadium.dat (78): name 4 (51), city 56, capacity 60, seating 64, expansion 68, nearby stadium 72 (Bosman stadium_48:
//   two clubs whose stadiums point at each other do not play at home on the same day), retractable roof 76,
//   under-soil heating 77 (0 / 255; shown on the club's Finances & Info screen)
// city.dat (56): name 4 (26), nation 31, latitude 35, longitude 43 (doubles), attraction 51 (0-20, how much staff want
//   a job there), weather region 52 (int: a row of Data/weather.cfg, -2 none). Names from Bosman 0.8.9 city_names_1.
const ST = 78, CI = 56;
function cityNames(dir, db) {
    const c = readOpt(dir, "city.dat") ?? Buffer.alloc(0), out = [];
    for (let i = 0; i < c.length / CI; i++) {
        const n = (0, text_1.decodeText)(c, i * CI + 4, 26), nat = db.nationName(c.readInt32LE(i * CI + 31));
        out.push(nat ? `${n}, ${nat}` : n);
    }
    return out;
}
function edStadiumList(dir, query = "") {
    const db = new database_1.Database(dir), st = readOpt(dir, "stadium.dat") ?? Buffer.alloc(0), cities = cityNames(dir, db), q = (0, binary_1.norm)(query).trim(), out = [];
    const users = new Map();
    for (let c = 0; c < db.nDom; c++) {
        const s = db.cbuf.readInt32LE(c * S.CLUB_SIZE + 105);
        if (s >= 0) {
            if (!users.has(s))
                users.set(s, []);
            users.get(s).push(db.clubNames[c]);
        }
    }
    for (let i = 0; i < st.length / ST; i++) {
        const o = i * ST, name = (0, text_1.decodeText)(st, o + 4, 51), ci = st.readInt32LE(o + 56), city = cities[ci] ?? "";
        if (q && !(0, binary_1.norm)(name).includes(q) && !(0, binary_1.norm)(city).includes(q) && !(users.get(i) ?? []).some(c => (0, binary_1.norm)(c).includes(q)))
            continue;
        const nb = st.readInt32LE(o + 72), nearby = nb >= 0 && nb < st.length / ST ? `${(0, text_1.decodeText)(st, nb * ST + 4, 51)} — ${cities[st.readInt32LE(nb * ST + 56)] ?? "?"} (#${nb})` : "";
        out.push({ stadium_id: i, name, city, capacity: st.readInt32LE(o + 60), seating: st.readInt32LE(o + 64), expansion: st.readInt32LE(o + 68), clubs: users.get(i) ?? [],
            nearby, roof: st[o + 76] ? "1" : "0", heating: st[o + 77] ? "1" : "0" });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
}
/** "Name — City, Nation (#id)" for every stadium, as the stadium lists show them */
function stadiumLabels(dir, db, cities = cityNames(dir, db)) {
    const st = readOpt(dir, "stadium.dat") ?? Buffer.alloc(0);
    return Array.from({ length: st.length / ST }, (_, i) => `${(0, text_1.decodeText)(st, i * ST + 4, 51)} — ${cities[st.readInt32LE(i * ST + 56)] ?? "?"} (#${i})`);
}
function edStadiumLookups(dir) {
    const db = new database_1.Database(dir), st = readOpt(dir, "stadium.dat") ?? Buffer.alloc(0), cities = cityNames(dir, db);
    const stadiums = Array.from({ length: st.length / ST }, (_, i) => `${(0, text_1.decodeText)(st, i * ST + 4, 51)} — ${cities[st.readInt32LE(i * ST + 56)] ?? "?"} (#${i})`);
    return { stadiums, cities: cities.map((c, i) => `${c} (#${i})`) };
}
const hashId = (v, what, max) => { const m = /\(#(\d+)\)\s*$/.exec(String(v ?? "").trim()); if (!m || Number(m[1]) >= max)
    throw new binary_1.CMError(`pick the ${what} from the list`); return Number(m[1]); };
function edStadiumSave(dir, sid, f) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    const file = path.join(dir, "stadium.dat"), st = fs.readFileSync(file), ci = readOpt(dir, "city.dat") ?? Buffer.alloc(0);
    if (!(sid >= 0 && sid < st.length / ST))
        throw new binary_1.CMError(`stadium ${sid} does not exist`);
    const o = sid * ST, errors = [];
    const tryIt = (fn) => { try {
        fn();
    }
    catch (e) {
        errors.push(e.message);
    } };
    if ("name" in f)
        tryIt(() => { if (!f.name.trim())
            throw new binary_1.CMError("the stadium needs a name"); putText(st, o + 4, 51, f.name, "the name"); });
    if ("city" in f)
        tryIt(() => st.writeInt32LE(hashId(f.city, "city", ci.length / CI), o + 56));
    for (const [k, off] of [["capacity", 60], ["seating", 64], ["expansion", 68]])
        if (k in f)
            tryIt(() => st.writeInt32LE(int(f[k], k, 0, 500000), o + off));
    if ("nearby" in f)
        tryIt(() => { const n = String(f.nearby ?? "").trim() ? hashId(f.nearby, "nearby stadium", st.length / ST) : -1; if (n === sid)
            throw new binary_1.CMError("the nearby stadium cannot be the stadium itself"); const cur = st.readInt32LE(o + 72); if (n >= 0 || (cur >= 0 && cur < st.length / ST))
            st.writeInt32LE(n < 0 ? -2 : n, o + 72); }); // SI's "none" is -2
    for (const [k, off] of [["roof", 76], ["heating", 77]])
        if (k in f)
            st[o + off] = f[k] === "1" || f[k] === "true" ? 255 : 0;
    if (!errors.length && st.readInt32LE(o + 64) > st.readInt32LE(o + 60))
        errors.push("seating cannot be more than the capacity");
    if (errors.length)
        return { ok: false, errors, backup: "" };
    db.extra.set("stadium.dat", st);
    const backup = db.save() ?? "";
    if (!fs.readFileSync(file).equals(st))
        throw new binary_1.CMError(`verification failed for the stadium - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
// ---------------------------------------------------------------- cities
/** the weather regions of weather.cfg in the database folder: "<n> <name>" lines; [] when the file is not there */
function edWeatherRegions(dir) {
    const b = readOpt(dir, "weather.cfg");
    if (!b)
        return [];
    const out = [];
    for (const ln of (0, text_1.decodeText)(b, 0, b.length).split(/\r?\n/)) {
        const m = /^\s*(\d+)\s+([^:#]+?)\s*$/.exec(ln);
        if (m)
            out.push({ id: Number(m[1]), name: m[2] });
    }
    return out;
}
function edCityList(dir) {
    const db = new database_1.Database(dir), c = readOpt(dir, "city.dat") ?? Buffer.alloc(0), out = [];
    const wn = new Map(edWeatherRegions(dir).map(w => [w.id, w.name]));
    const st = readOpt(dir, "stadium.dat") ?? Buffer.alloc(0), stadiums = new Map();
    for (let i = 0; i < st.length / ST; i++) {
        const ci = st.readInt32LE(i * ST + 56);
        stadiums.set(ci, (stadiums.get(ci) ?? 0) + 1);
    }
    for (let i = 0; i < c.length / CI; i++) {
        const o = i * CI, w = c.readInt32LE(o + 52);
        out.push({ city_id: i, name: (0, text_1.decodeText)(c, o + 4, 26), nation: db.nationName(c.readInt32LE(o + 31)), latitude: String(c.readDoubleLE(o + 35)), longitude: String(c.readDoubleLE(o + 43)),
            attraction: c[o + 51], weather: String(w), weather_name: wn.get(w) ?? "", stadiums: stadiums.get(i) ?? 0 });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name) || a.nation.localeCompare(b.nation));
}
function edCitySave(dir, cid, f) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    const file = path.join(dir, "city.dat"), c = fs.readFileSync(file);
    if (!(cid >= 0 && cid < c.length / CI))
        throw new binary_1.CMError(`city ${cid} does not exist`);
    const o = cid * CI, errors = [];
    const tryIt = (fn) => { try {
        fn();
    }
    catch (e) {
        errors.push(e.message);
    } };
    const num = (k, lo, hi) => { const t = String(f[k] ?? "").trim().replace(",", "."), n = Number(t); if (t === "" || !Number.isFinite(n) || n < lo || n > hi)
        throw new binary_1.CMError(`${k} must be a number ${lo} to ${hi} (is "${t}")`); return n; };
    if ("name" in f)
        tryIt(() => { if (!f.name.trim())
            throw new binary_1.CMError("the city needs a name"); putText(c, o + 4, 26, f.name, "the name"); });
    if ("nation" in f)
        tryIt(() => { const n = db.nationId.get((0, binary_1.norm)(f.nation)); if (n === undefined)
            throw new binary_1.CMError(`nation "${f.nation}" is not in the database`); c.writeInt32LE(n, o + 31); });
    if ("latitude" in f)
        tryIt(() => c.writeDoubleLE(num("latitude", -90, 90), o + 35));
    if ("longitude" in f)
        tryIt(() => c.writeDoubleLE(num("longitude", -180, 180), o + 43));
    if ("attraction" in f)
        tryIt(() => { c[o + 51] = int(f.attraction, "attraction", 0, 20); });
    if ("weather" in f)
        tryIt(() => { const m = /^\s*(-?\d+)/.exec(String(f.weather ?? "")); if (!m)
            throw new binary_1.CMError("pick the weather region from the list"); c.writeInt32LE(Number(m[1]), o + 52); });
    if (errors.length)
        return { ok: false, errors, backup: "" };
    db.extra.set("city.dat", c);
    const backup = db.save() ?? "";
    if (!fs.readFileSync(file).equals(c))
        throw new binary_1.CMError(`verification failed for the city - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
// ---------------------------------------------------------------- award history (staff_comp + staff_comp_history)
// staff_comp.dat (101): name 4 (51); staff_comp_history.dat (58): id 0, award 4, year 8 (short),
//   then 1st / 2nd / 3rd at 10, 26, 42: first name 0, second name 4, staff 8, value 12 (votes, goals...)
const SC = 101, SH = 58;
function edAwardList(dir) {
    const sc = readOpt(dir, "staff_comp.dat") ?? Buffer.alloc(0), sh = readOpt(dir, "staff_comp_history.dat") ?? Buffer.alloc(0), cnt = new Map();
    for (let i = 0; i + SH <= sh.length; i += SH) {
        const c = sh.readInt32LE(i + 4);
        cnt.set(c, (cnt.get(c) ?? 0) + 1);
    }
    return Array.from({ length: sc.length / SC }, (_, i) => ({ award_id: i, name: (0, text_1.decodeText)(sc, i * SC + 4, 51), history: cnt.get(i) ?? 0 })).sort((a, b) => a.name.localeCompare(b.name));
}
function edAwardGet(dir, aid) {
    const db = new database_1.Database(dir), sc = readOpt(dir, "staff_comp.dat"), sh = readOpt(dir, "staff_comp_history.dat") ?? Buffer.alloc(0);
    if (!sc || !(aid >= 0 && aid < sc.length / SC))
        throw new binary_1.CMError(`award ${aid} does not exist`);
    const rows = [];
    for (let i = 0; i + SH <= sh.length; i += SH) {
        if (sh.readInt32LE(i + 4) !== aid)
            continue;
        const places = [0, 1, 2].map(k => {
            const p = i + 10 + 16 * k, s = sh.readInt32LE(p + 8);
            const nm = s >= 0 && s < db.nStaff ? personLabel(db, s) : [db.nameText("first", sh.readInt32LE(p)), db.nameText("second", sh.readInt32LE(p + 4))].filter(x => x && x !== "?").join(" ");
            return { person: nm, value: sh.readInt32LE(p + 12), inDb: s >= 0 && s < db.nStaff };
        });
        rows.push({ year: sh.readInt16LE(i + 8), places });
    }
    rows.sort((a, b) => b.year - a.year);
    return { award_id: aid, name: (0, text_1.decodeText)(sc, aid * SC + 4, 51), history: rows };
}
/** names of everybody, "Name (id N)", for the person pickers */
function edPeopleIndex(dir) { const db = new database_1.Database(dir); return Array.from({ length: db.nStaff }, (_, s) => personLabel(db, s)); }
function edAwardSave(dir, aid, f, history) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    const scFile = path.join(dir, "staff_comp.dat"), sc = fs.readFileSync(scFile);
    if (!(aid >= 0 && aid < sc.length / SC))
        throw new binary_1.CMError(`award ${aid} does not exist`);
    const errors = [];
    if ("name" in f)
        try {
            if (!f.name.trim())
                throw new binary_1.CMError("the award needs a name");
            (0, rules_1.assertRename)("award", (0, text_1.decodeText)(sc, aid * SC + 4, 51), f.name);
            putText(sc, aid * SC + 4, 51, f.name, "the name");
        }
        catch (e) {
            errors.push(e.message);
        }
    let hb = null;
    if (history) {
        const shFile = path.join(dir, "staff_comp_history.dat"), sh = fs.existsSync(shFile) ? fs.readFileSync(shFile) : Buffer.alloc(0);
        const old = [];
        for (let i = 0; i + SH <= sh.length; i += SH)
            old.push(Buffer.from(sh.subarray(i, i + SH)));
        // existing lines of this award keyed by year, to keep the names of people who are not in the database
        const prev = new Map();
        for (const r of old)
            if (r.readInt32LE(4) === aid)
                prev.set(r.readInt16LE(8), r);
        const made = [];
        history.forEach((h, li) => {
            try {
                const y = int(h.year, `line ${li + 1}: year`, 1850, 2100), r = Buffer.alloc(SH), was = prev.get(y);
                r.writeInt32LE(aid, 4);
                r.writeInt16LE(y, 8);
                h.places.slice(0, 3).forEach((pl, k) => {
                    const p = 10 + 16 * k, txt = String(pl.person ?? "").trim();
                    let s = -1, first = -1, second = -1;
                    if (txt) {
                        if (/\(id \d+\)\s*$/.test(txt) || /^\d+$/.test(txt)) {
                            s = staffIdOf(db, txt);
                            const o = db.so(s);
                            first = db.sbuf.readInt32LE(o + S.S_FIRST);
                            second = db.sbuf.readInt32LE(o + S.S_SECOND);
                            if (first < 0 && second < 0)
                                second = db.sbuf.readInt32LE(o + S.S_COMMON);
                        }
                        else if (was && [was.readInt32LE(p), was.readInt32LE(p + 4)].map((x, j) => db.nameText(j ? "second" : "first", x)).filter(x => x && x !== "?").join(" ") === txt) {
                            first = was.readInt32LE(p);
                            second = was.readInt32LE(p + 4);
                            s = was.readInt32LE(p + 8);
                        }
                        else
                            throw new binary_1.CMError(`line ${li + 1}: pick "${txt}" from the list of people`);
                    }
                    r.writeInt32LE(first, p);
                    r.writeInt32LE(second, p + 4);
                    r.writeInt32LE(s, p + 8);
                    r.writeInt32LE(txt ? int(pl.value ?? 0, `line ${li + 1}: value`, -1000000, 1000000) : 0, p + 12);
                });
                made.push(r);
            }
            catch (e) {
                errors.push(e.message);
            }
        });
        const years = history.map(h => Number(h.year)), dup = years.find((y, i) => years.indexOf(y) !== i);
        if (dup !== undefined)
            errors.push(`the year ${dup} appears twice`);
        const all = [...old.filter(r => r.readInt32LE(4) !== aid), ...made.sort((a, b) => a.readInt16LE(8) - b.readInt16LE(8))];
        if (!all.length)
            errors.push("the award history table cannot be left completely empty");
        all.forEach((r, i) => r.writeInt32LE(i, 0));
        hb = Buffer.concat(all);
    }
    if (errors.length)
        return { ok: false, errors, backup: "" };
    db.extra.set("staff_comp.dat", sc);
    if (hb) {
        db.extra.set("staff_comp_history.dat", hb);
        if (db.byTid.has(18))
            db.setIndex(18, hb.length / SH);
    }
    const backup = db.save() ?? "";
    if (!fs.readFileSync(scFile).equals(sc) || (hb && !fs.readFileSync(path.join(dir, "staff_comp_history.dat")).equals(hb)))
        throw new binary_1.CMError(`verification failed for the award - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
// ---------------------------------------------------------------- officials
// officials.dat (43): first name 4, second name 8, date of birth 12, nation 22, city 26, CA 30, PA 32, reputation 34,
//   then one byte each, 36-42. Named by the code of cm0102.exe that reads them (Bosman Edition 0.8.9 schema.json,
//   official_names_1): 36 allowing flow (0x6e9820), 37 discipline (card severity; "Harshness" on Official Stats),
//   40 refereeing (chance to miss a foul, 0x6e9540), 41 running line (chance to miss an offside, 0x6ea7e4).
//   38, 39 and 42 hold 0-20 values too. 3.0.19: their names come from the record of the Rust rewrite of the game
//   (CM0102-Rust, docs/CAMPOS.md "Referee" and levas/231: TOfficials, 43 bytes, +0x24..+0x2a = allowing flow,
//   discipline, important matches, pressure, refereeing, running the line, time keeping; the order of the official
//   editor's screen). No code of the game reads 38, 39 or 42 for a match (the Rust docs name only 36, 37, 40, 41),
//   so they show on the editor's screen only. (Before 3.0.17 this tool named 40-42 wrong; 3.0.17 called 38, 39, 42 unknown.)
const OF = 43;
exports.OF_ATTR = [["allowing_flow", 36], ["discipline", 37], ["important_matches", 38], ["pressure", 39], ["refereeing", 40], ["running_line", 41], ["time_keeping", 42]];
/** names of 3.0.17 / 3.0.18 for the same bytes (an old script or sheet still works) */
const OF_OLD = { unknown_38: "important_matches", unknown_39: "pressure", unknown_42: "time_keeping" };
function edOfficialList(dir, query = "") {
    const db = new database_1.Database(dir), of = readOpt(dir, "officials.dat") ?? Buffer.alloc(0), q = (0, binary_1.norm)(query).trim(), out = [];
    for (let i = 0; i < of.length / OF; i++) {
        const o = i * OF, name = `${db.nameText("first", of.readInt32LE(o + 4))} ${db.nameText("second", of.readInt32LE(o + 8))}`.trim(), nation = db.nationName(of.readInt32LE(o + 22));
        if (q && !(0, binary_1.norm)(name).includes(q) && !(0, binary_1.norm)(nation).includes(q))
            continue;
        out.push({ official_id: i, name, nation, ca: of.readInt16LE(o + 30), reputation: of.readInt16LE(o + 34) });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
}
function edOfficialGet(dir, id) {
    const db = new database_1.Database(dir), of = readOpt(dir, "officials.dat");
    if (!of || !(id >= 0 && id < of.length / OF))
        throw new binary_1.CMError(`official ${id} does not exist`);
    const o = id * OF, cities = cityNames(dir, db), ci = of.readInt32LE(o + 26);
    const r = { official_id: id, first_name: db.nameText("first", of.readInt32LE(o + 4)), second_name: db.nameText("second", of.readInt32LE(o + 8)),
        dob: (0, dates_1.dateGet)(of, o + 12), nation: db.nationName(of.readInt32LE(o + 22)), city: ci >= 0 && ci < cities.length ? `${cities[ci]} (#${ci})` : "",
        ca: of.readInt16LE(o + 30), pa: of.readInt16LE(o + 32), reputation: of.readInt16LE(o + 34) };
    exports.OF_ATTR.forEach(([k, off]) => r[k] = of[o + off]);
    return r;
}
function edOfficialSave(dir, id, f) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    const file = path.join(dir, "officials.dat"), of = fs.readFileSync(file);
    if (!(id >= 0 && id < of.length / OF))
        throw new binary_1.CMError(`official ${id} does not exist`);
    const o = id * OF, errors = [], ci = readOpt(dir, "city.dat") ?? Buffer.alloc(0);
    for (const [oldK, newK] of Object.entries(OF_OLD))
        if (oldK in f && !(newK in f)) {
            f = { ...f, [newK]: f[oldK] };
        }
    const tryIt = (fn) => { try {
        fn();
    }
    catch (e) {
        errors.push(e.message);
    } };
    const nation = "nation" in f ? db.nationId.get((0, binary_1.norm)(f.nation)) : of.readInt32LE(o + 22);
    if (nation === undefined)
        errors.push(`nation "${f.nation}" is not in the database`);
    for (const [k, kind, off] of [["first_name", "first", 4], ["second_name", "second", 8]])
        if (k in f)
            tryIt(() => {
                const t = f[k].trim();
                if (!t)
                    throw new binary_1.CMError(`${k.replace("_", " ")} is needed`);
                if (t.length > 50)
                    throw new binary_1.CMError(`${k} is longer than 50 letters`);
                if (!errors.length) {
                    const old = of.readInt32LE(o + off);
                    if (db.nameText(kind, old) !== t) {
                        db.dropName(kind, old);
                        of.writeInt32LE(db.getName(kind, t, nation ?? -1), o + off);
                    }
                }
            });
    if ("dob" in f)
        tryIt(() => (0, dates_1.dateSet)(of, o + 12, (0, dates_1.parseDate)(f.dob)));
    if ("nation" in f && nation !== undefined)
        of.writeInt32LE(nation, o + 22);
    if ("city" in f)
        tryIt(() => of.writeInt32LE(f.city.trim() ? hashId(f.city, "city", ci.length / CI) : -1, o + 26));
    for (const [k, off, hi] of [["ca", 30, 200], ["pa", 32, 200], ["reputation", 34, 200]])
        if (k in f)
            tryIt(() => of.writeInt16LE(int(f[k], k, 0, hi), o + off));
    exports.OF_ATTR.forEach(([k, off]) => { if (k in f)
        tryIt(() => { of[o + off] = int(f[k], k, 0, 20); }); });
    if (errors.length)
        return { ok: false, errors, backup: "" };
    db.extra.set("officials.dat", of);
    const backup = db.save() ?? "";
    if (!fs.readFileSync(file).equals(of) || new database_1.Database(dir).problems.length)
        throw new binary_1.CMError(`verification failed for the official - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
// ---------------------------------------------------------------- colours and club kits
// colour.dat (58): name 4 (51), red 55, green 56, blue 57; club colours at 131: home text / home shirt / home trim, away text / shirt / trim
const CO = 58, KIT = ["home_fg", "home_bg", "home_trim", "away_fg", "away_bg", "away_trim"];
function edColours(dir) {
    const c = readOpt(dir, "colour.dat") ?? Buffer.alloc(0);
    return Array.from({ length: c.length / CO }, (_, i) => ({ colour_id: i, name: (0, text_1.decodeText)(c, i * CO + 4, 51), r: c[i * CO + 55], g: c[i * CO + 56], b: c[i * CO + 57] }));
}
function edColourSave(dir, id, f) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    const file = path.join(dir, "colour.dat"), c = fs.readFileSync(file);
    if (!(id >= 0 && id < c.length / CO))
        throw new binary_1.CMError(`colour ${id} does not exist`);
    const o = id * CO, errors = [];
    try {
        if ("name" in f) {
            (0, rules_1.assertRename)("colour", (0, text_1.decodeText)(c, o + 4, 51), f.name);
            putText(c, o + 4, 51, f.name, "the name");
        }
        for (const [k, off] of [["r", 55], ["g", 56], ["b", 57]])
            if (k in f)
                c[o + off] = int(f[k], k, 0, 255);
    }
    catch (e) {
        errors.push(e.message);
    }
    if (errors.length)
        return { ok: false, errors, backup: "" };
    db.extra.set("colour.dat", c);
    const backup = db.save() ?? "";
    if (!fs.readFileSync(file).equals(c))
        throw new binary_1.CMError(`verification failed - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
/** kit colours, favourite / disliked people and rivals of a club */
function edClubExtras(dir, cid) {
    const db = new database_1.Database(dir);
    if (!(cid >= 0 && cid < db.nDom))
        throw new binary_1.CMError(`club_id ${cid} does not exist`);
    const o = cid * S.CLUB_SIZE, b = db.cbuf, colours = edColours(dir);
    const kit = {};
    KIT.forEach((k, i) => kit[k] = b.readInt32LE(o + 131 + 4 * i));
    const ppl = (off) => [0, 1, 2].map(i => personLabel(db, b.readInt32LE(o + off + 4 * i)));
    return { kit, colours, favourite: ppl(155), disliked: ppl(167), rivals: [0, 1, 2].map(i => db.clubName(b.readInt32LE(o + 179 + 4 * i))) };
}
function edClubExtrasSave(dir, cid, f) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    if (!(cid >= 0 && cid < db.nDom))
        throw new binary_1.CMError(`club_id ${cid} does not exist`);
    const o = cid * S.CLUB_SIZE, b = db.cbuf, errors = [], nCol = edColours(dir).length;
    const tryIt = (fn) => { try {
        fn();
    }
    catch (e) {
        errors.push(e.message);
    } };
    if (f.kit)
        KIT.forEach((k, i) => { if (k in f.kit)
            tryIt(() => { const v = Number(f.kit[k]); if (!Number.isInteger(v) || v < -2 || v >= nCol)
                throw new binary_1.CMError(`${k}: unknown colour`); b.writeInt32LE(v, o + 131 + 4 * i); }); });
    for (const [list, off] of [[f.favourite, 155], [f.disliked, 167]])
        if (list)
            list.slice(0, 3).forEach((v, i) => tryIt(() => b.writeInt32LE(staffIdOf(db, v), o + off + 4 * i)));
    if (f.rivals)
        f.rivals.slice(0, 3).forEach((v, i) => tryIt(() => {
            const t = String(v ?? "").trim(), was = b.readInt32LE(o + 179 + 4 * i);
            if (t === db.clubName(was))
                return; // not changed: two clubs can have the same name, the one that is there stays
            const id = t ? db.clubId.get((0, binary_1.norm)(t)) : -1;
            if (id === undefined || (id >= 0 && id >= db.nDom))
                throw new binary_1.CMError(`club "${t}" is not in the database`);
            if (id === cid)
                throw new binary_1.CMError("a club cannot be its own rival");
            b.writeInt32LE(id, o + 179 + 4 * i);
        }));
    if (errors.length)
        return { ok: false, errors, backup: "" };
    db.dirty.add("club.dat");
    const want = Buffer.from(b.subarray(o, o + S.CLUB_SIZE));
    const backup = db.save() ?? "";
    if (!fs.readFileSync(path.join(dir, "club.dat")).subarray(o, o + S.CLUB_SIZE).equals(want))
        throw new binary_1.CMError(`verification failed for the club - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
function edClubSetStadium(dir, cid, stadium) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    const st = readOpt(dir, "stadium.dat") ?? Buffer.alloc(0), id = hashId(stadium, "stadium", st.length / ST);
    db.cbuf.writeInt32LE(id, cid * S.CLUB_SIZE + 105);
    db.dirty.add("club.dat");
    const backup = db.save() ?? "";
    if (new database_1.Database(dir).cbuf.readInt32LE(cid * S.CLUB_SIZE + 105) !== id)
        throw new binary_1.CMError(`verification failed - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup };
}
// ---------------------------------------------------------------- duplicates
function edDuplicates(dir) {
    const db = new database_1.Database(dir), groups = new Map();
    for (let s = 0; s < db.nStaff; s++) {
        const r = (0, rows_1.staffRow)(db, s, "staff");
        if (!r.dob)
            continue;
        const k = db.fullName(s).toLowerCase() + "|" + r.dob;
        if (!groups.has(k))
            groups.set(k, []);
        groups.get(k).push(s);
    }
    return personCards(db, dir, [...groups.values()].filter(g => g.length > 1));
}
/** the same side-by-side data for any groups of people (the similar-names search uses it) */
function edPeopleCards(dir, groups) {
    const db = new database_1.Database(dir);
    return personCards(db, dir, groups.map(g => [...new Set(g)].filter(s => Number.isInteger(s) && s >= 0 && s < db.nStaff).sort((a, b) => a - b)).filter(g => g.length > 1));
}
function personCards(db, dir, groups) {
    const hist = (0, editor_1.hasHistory)(db) ? (0, editor_1.readHistory)(dir) : [], hc = new Map();
    for (const h of hist)
        hc.set(h.staff, (hc.get(h.staff) ?? 0) + 1);
    return groups.map(g => g.map(s => {
        const base = (0, rows_1.staffRow)(db, s, "staff"), pl = db.po(s) >= 0 ? (0, rows_1.staffRow)(db, s, "players") : null, np = db.hasNp(s) ? (0, rows_1.staffRow)(db, s, "nonplayers") : null;
        return { staff_id: s, name: db.fullName(s), first_name: base.first_name, second_name: base.second_name, common_name: base.common_name, dob: base.dob, nation: base.nation1, club: base.club,
            job: editor_1.ALL_JOBS[Number(base.club_job)] ?? base.club_job_name, ca: (pl ?? np)?.ca ?? "", pa: (pl ?? np)?.pa ?? "",
            value: base.value, contract_end: base.contract_end, history: hc.get(s) ?? 0, player: !!pl, staff: !!np };
    }));
}
/** keeps one person, moves the others' career history to them (if asked) and deletes the others */
function edMerge(dir, keep, remove, moveHistory) {
    noJournal(dir);
    if (remove.includes(keep) || !remove.length)
        throw new binary_1.CMError("choose who to keep and who to remove");
    const db = new database_1.Database(dir);
    healthy(db);
    let moved = 0, histIn;
    if (moveHistory && (0, editor_1.hasHistory)(db)) {
        const h = (0, editor_1.readHistory)(dir), years = new Set(h.filter(r => r.staff === keep).map(r => r.year + "|" + r.club));
        for (const r of h)
            if (remove.includes(r.staff)) {
                if (!years.has(r.year + "|" + r.club)) {
                    r.staff = keep;
                    moved++;
                    years.add(r.year + "|" + r.club);
                }
            }
        if (moved)
            histIn = h;
    }
    const r = (0, editor_1.edDelete)(dir, remove, histIn); // one backup for the whole merge
    return { ...r, moved };
}
/** many duplicate groups at once: in each group keep the person at position `which` (0 = first, 1 = second, by staff_id)
 *  and delete the others; their career history moves to the one kept when asked. One history write, one delete. */
function edMergeMany(dir, groups, which, moveHistory) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    const keepOf = new Map(), remove = [];
    // a person can be in two groups: whoever was merged into somebody already stands for that somebody, so one person of the chain stays
    const root = (x) => { while (keepOf.has(x))
        x = keepOf.get(x); return x; };
    let skipped = 0;
    for (const g0 of groups) {
        const g = [...new Set(g0)].filter(s => Number.isInteger(s) && s >= 0 && s < db.nStaff).sort((a, b) => a - b);
        if (g.length < 2 || which >= g.length) {
            skipped++;
            continue;
        }
        const keep = root(g[which]);
        for (const s of g) {
            const r = root(s);
            if (r !== keep) {
                keepOf.set(r, keep);
                remove.push(r);
            }
        }
    }
    for (const s of remove)
        keepOf.set(s, root(s));
    if (!remove.length)
        throw new binary_1.CMError("nothing to merge");
    let moved = 0, histIn;
    if (moveHistory && (0, editor_1.hasHistory)(db)) {
        const h = (0, editor_1.readHistory)(dir), seen = new Set(h.map(r => r.staff + "|" + r.year + "|" + r.club));
        for (const r of h) {
            const k = keepOf.get(r.staff);
            if (k === undefined)
                continue;
            const key = k + "|" + r.year + "|" + r.club;
            if (!seen.has(key)) {
                r.staff = k;
                moved++;
                seen.add(key);
            }
        }
        if (moved)
            histIn = h;
    }
    const r = (0, editor_1.edDelete)(dir, remove, histIn); // one backup for the whole merge
    return { ...r, moved, groups: groups.length - skipped, skipped };
}
/** removes career history lines: of the given people (all their lines), or only the lines with the given indexes
 *  in the file order (`lines`, from readHistory). One backup. */
function edHistoryDelete(dir, people, onlyBadYears = false) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    healthy(db);
    if (!(0, editor_1.hasHistory)(db))
        throw new binary_1.CMError("this database has no career history table");
    const who = new Set(people);
    if (!who.size)
        throw new binary_1.CMError("nobody selected");
    // an empty table is stored as one placeholder record: that is no line of anybody
    const raw = db.extra.get(editor_1.HIST_FILE) ?? readOpt(dir, editor_1.HIST_FILE);
    const h = raw && raw.equals((0, blank_1.templateFile)(editor_1.HIST_FILE)) ? [] : (0, editor_1.readHistory)(dir);
    const keep = h.filter(r => !(who.has(r.staff) && (!onlyBadYears || r.year < 1950 || r.year >= 2002)));
    const removed = h.length - keep.length;
    if (!removed)
        return { ok: true, removed: 0, backup: "" };
    const b = (0, editor_1.encodeHistory)(keep);
    db.extra.set(editor_1.HIST_FILE, b);
    db.setIndex(editor_1.HIST_TID, b.length / 17, 0);
    const backup = db.save() ?? "";
    const back = keep.length ? (0, editor_1.readHistory)(dir) : [];
    // an emptied table keeps one placeholder record (encodeHistory), so count only real lines
    if ((keep.length ? back.length !== keep.length : back.length > 1) || back.some(r => who.has(r.staff) && (!onlyBadYears || r.year < 1950 || r.year >= 2002)))
        throw new binary_1.CMError(`verification failed - restore the backup ${backup}!`);
    return { ok: true, removed, backup };
}
