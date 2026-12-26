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
exports.ALL_JOBS = exports.COMP_HIST_SIZE = exports.COMP_HIST_TID = exports.COMP_HIST_FILE = exports.HIST_SIZE = exports.HIST_TID = exports.HIST_FILE = void 0;
exports.hasHistory = hasHistory;
exports.readHistory = readHistory;
exports.encodeHistory = encodeHistory;
exports.edList = edList;
exports.edGet = edGet;
exports.edSave = edSave;
exports.edDelete = edDelete;
exports.edLookups = edLookups;
exports.edNameIndexCheck = edNameIndexCheck;
exports.nameIndexProblems = nameIndexProblems;
exports.edRepairNameIndex = edRepairNameIndex;
exports.edListIds = edListIds;
exports.addRecord = addRecord;
exports.orphanRecords = orphanRecords;
exports.edOrphans = edOrphans;
exports.edJobCheck = edJobCheck;
exports.edConvert = edConvert;
exports.edBulk = edBulk;
// Editor functions: browse, read one person, save edits / new people / career history, delete people.
// Every write goes through the same checked import pipeline as the CM Database Tool (planPeople + applyAndVerify):
// backup first, journal while writing, everything re-read from disk and verified afterwards.
const config_1 = require("./config");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const binary_1 = require("./binary");
const database_1 = require("./database");
const importer_1 = require("./importer");
const api_1 = require("./api");
const rows_1 = require("./rows");
const blank_1 = require("./blank");
const S = __importStar(require("./schema"));
const progress_1 = require("./progress");
// ---------------------------------------------------------------- career history (staff_history.dat)
// record of 17 bytes: id int32, staff int32, year int16, club int32, on_loan byte (0 / 255), apps byte, goals byte
exports.HIST_FILE = "staff_history.dat", exports.HIST_TID = 17, exports.HIST_SIZE = 17;
exports.COMP_HIST_FILE = "staff_comp_history.dat", exports.COMP_HIST_TID = 18, exports.COMP_HIST_SIZE = 58;
/** staff ids inside a staff_comp_history record (1st, 2nd and 3rd place) */
const COMP_HIST_STAFF = [18, 34, 50];
/** the database lists staff_history.dat in index.dat and has the file */
function hasHistory(db) { return db.byTid.has(exports.HIST_TID) && fs.existsSync(path.join(db.dir, exports.HIST_FILE)); }
function readHistory(dir) {
    const p = path.join(dir, exports.HIST_FILE);
    if (!fs.existsSync(p))
        return [];
    const b = fs.readFileSync(p), out = [];
    for (let i = 0; i + exports.HIST_SIZE <= b.length; i += exports.HIST_SIZE)
        out.push({ staff: b.readInt32LE(i + 4), year: b.readInt16LE(i + 8), club: b.readInt32LE(i + 10), loan: b[i + 14] !== 0, apps: b[i + 15], goals: b[i + 16] });
    return out;
}
/** writes the records with fresh sequential ids; an empty table keeps one placeholder record (CM tools crash on empty tables) */
function encodeHistory(recs) {
    if (!recs.length)
        return (0, blank_1.templateFile)(exports.HIST_FILE);
    const b = Buffer.alloc(recs.length * exports.HIST_SIZE);
    recs.forEach((r, i) => {
        const o = i * exports.HIST_SIZE;
        b.writeInt32LE(i, o);
        b.writeInt32LE(r.staff, o + 4);
        b.writeInt16LE(r.year, o + 8);
        b.writeInt32LE(r.club, o + 10);
        b[o + 14] = r.loan ? 255 : 0;
        b[o + 15] = r.apps;
        b[o + 16] = r.goals;
    });
    return b;
}
const HIST_WARN_MIN = () => config_1.CONFIG.startYear - 51, HIST_WARN_MAX = () => config_1.CONFIG.startYear + 1; // the official editor's validation removes entries outside 1950-2001
function histWarnings(db, r, sameYear) {
    const w = [];
    if (r.year < HIST_WARN_MIN())
        w.push(`year before ${HIST_WARN_MIN()}`);
    if (r.year >= HIST_WARN_MAX())
        w.push(`year ${HIST_WARN_MAX()} or later (the game starts in ${config_1.CONFIG.startYear})`);
    if (r.club < 0)
        w.push("no club");
    else if (!db.clubName(r.club))
        w.push("unknown club id " + r.club);
    if (sameYear > 1 && !r.loan)
        w.push("more than one club in the same year");
    return w;
}
function histRows(db, recs) {
    const per = new Map();
    for (const r of recs)
        per.set(r.year, (per.get(r.year) ?? 0) + 1);
    return recs.slice().sort((a, b) => a.year - b.year || Number(a.loan) - Number(b.loan))
        .map(r => ({ year: r.year, club: db.clubName(r.club), club_id: r.club, loan: r.loan, apps: r.apps, goals: r.goals, warnings: histWarnings(db, r, per.get(r.year) ?? 0) }));
}
const GAME_DATE = { get y() { return config_1.CONFIG.startYear; }, m: 7, d: 1 }; // ages as the game sees them at the start of 2001/02
function ageOf(dob, yob) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
    if (m) {
        let a = GAME_DATE.y - +m[1];
        if (+m[2] > GAME_DATE.m || (+m[2] === GAME_DATE.m && +m[3] > GAME_DATE.d))
            a--;
        return a;
    }
    return yob > 1800 ? GAME_DATE.y - yob : "";
}
/** the positions a player is rated 15+ in, written the way the game does, e.g. "D/DM C" or "AM/ST RLC" */
function positionText(row) {
    const g = (k) => Number(row[k] ?? 0) >= 15;
    const out = [];
    if (g("gk"))
        out.push("GK");
    const lanes = ["sw", "d", "dm", "wb", "m", "am", "st"].filter(g).map(k => k.toUpperCase());
    const sides = (g("right") ? "R" : "") + (g("left") ? "L" : "") + (g("centre") ? "C" : "");
    if (lanes.length)
        out.push(lanes.join("/") + (sides && !(lanes.length === 1 && lanes[0] === "SW") ? " " + sides : ""));
    return out.join(", ");
}
function edList(dir, kind, query, filter = {}, sort = "name", desc = false, offset = 0, limit = 200) {
    const db = new database_1.Database(dir);
    const q = (0, binary_1.norm)(query || "").trim(), qid = /^\d+$/.test(q) ? Number(q) : -1;
    const nat = filter.nation ? (0, binary_1.norm)(filter.nation) : "", club = filter.club ? (0, binary_1.norm)(filter.club) : "", pos = (filter.position || "").toUpperCase();
    const all = [];
    for (let sid = 0; sid < db.nStaff; sid++) {
        if (kind === "players" ? db.po(sid) < 0 : !db.hasNp(sid))
            continue;
        const r = (0, rows_1.staffRow)(db, sid, kind);
        const name = db.fullName(sid);
        if (q && sid !== qid && !(0, binary_1.norm)(name).includes(q) && !(0, binary_1.norm)(`${r.first_name} ${r.second_name}`).includes(q) && !(0, binary_1.norm)(String(r.club)).includes(q) && !(0, binary_1.norm)(String(r.nation1)).includes(q))
            continue;
        if (nat) {
            const n1 = (0, binary_1.norm)(String(r.nation1)) === nat, n2 = (0, binary_1.norm)(String(r.nation2)) === nat, w = filter.nationWhich ?? "any";
            if (w === "first" ? !n1 : w === "second" ? !n2 : !(n1 || n2))
                continue;
        }
        if (club && (0, binary_1.norm)(String(r.club)) !== club)
            continue;
        const age = ageOf(String(r.dob), Number(r.year_of_birth));
        if (filter.minAge !== undefined && (age === "" || age < filter.minAge))
            continue;
        if (filter.maxAge !== undefined && (age === "" || age > filter.maxAge))
            continue;
        if (filter.minCa !== undefined && Number(r.ca) < filter.minCa)
            continue;
        if (filter.minPa !== undefined && Number(r.pa) < filter.minPa)
            continue;
        if (filter.job !== undefined && Number(r.club_job) !== filter.job)
            continue;
        if (filter.conds?.length && !filter.conds.every(c => {
            const v = r[c.field];
            if (v === undefined)
                return false;
            const n = Number(v), w = Number(c.value), numeric = typeof v === "number" || (String(v).trim() !== "" && Number.isFinite(n));
            if (numeric && Number.isFinite(w))
                return c.op === ">=" ? n >= w : c.op === "<=" ? n <= w : c.op === "=" ? n === w : n !== w;
            const a = (0, binary_1.norm)(String(v)), b = (0, binary_1.norm)(c.value);
            return c.op === "=" ? a === b : c.op === "!=" ? a !== b : c.op === ">=" ? a >= b : a <= b;
        }))
            continue;
        const position = kind === "players" ? positionText(r) : "";
        if (pos && !position.split(/[ ,/]+/).includes(pos))
            continue;
        all.push({ staff_id: sid, name, nation: String(r.nation1), club: String(r.club), job: exports.ALL_JOBS[Number(r.club_job)] ?? String(r.club_job_name), age, position, ca: Number(r.ca), pa: Number(r.pa), value: Number(r.value), contract_end: String(r.contract_end) });
    }
    const key = sort;
    all.sort((a, b) => {
        const x = a[key], y = b[key];
        const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
        return (desc ? -c : c) || a.staff_id - b.staff_id;
    });
    return { total: all.length, rows: all.slice(offset, offset + limit), gameYear: GAME_DATE.y };
}
const meta = (f) => f.map(x => ({ name: x.name, lo: x.lo, hi: x.hi }));
function edGet(dir, sid) {
    const db = new database_1.Database(dir);
    db.so(sid); // throws for an unknown id
    const isPlayer = db.po(sid) >= 0, isNonPlayer = db.hasNp(sid);
    const hist = hasHistory(db) ? readHistory(dir).filter(r => r.staff === sid) : [];
    let titles = 0;
    const cp = path.join(dir, exports.COMP_HIST_FILE);
    if (fs.existsSync(cp)) {
        const b = fs.readFileSync(cp);
        for (let i = 0; i + exports.COMP_HIST_SIZE <= b.length; i += exports.COMP_HIST_SIZE)
            if (COMP_HIST_STAFF.some(o => b.readInt32LE(i + o) === sid))
                titles++;
    }
    const base = (0, rows_1.staffRow)(db, sid, "staff");
    base.club_job_name = exports.ALL_JOBS[Number(base.club_job)] ?? base.club_job_name;
    return {
        staff_id: sid, name: db.fullName(sid), isPlayer, isNonPlayer,
        base, player: isPlayer ? (0, rows_1.staffRow)(db, sid, "players") : null, nonplayer: isNonPlayer ? (0, rows_1.staffRow)(db, sid, "nonplayers") : null,
        history: histRows(db, hist), titles, hasHistory: hasHistory(db),
        meta: { player: meta(S.PLAYER_FIELDS), nonplayer: meta(S.NONPLAYER_FIELDS), staff: meta(S.STAFF_FIELDS), jobs: exports.ALL_JOBS },
    };
}
const NAME_COLS = { first_name: "first", second_name: "second", common_name: "common" };
const NAME_OFF = { first: S.S_FIRST, second: S.S_SECOND, common: S.S_COMMON };
const OPT = { allowCreate: true, matchByName: false, deriveFromValue: false, autoFix: true, skipInvalid: false, skipRows: [] };
function emptyPlan() {
    return { changes: [], creates: [], clubEdits: [], errors: [], fixes: {}, skipped: [], rowErrors: new Map(), rowFixes: new Map(), touched: new Set(), sim: new Map(), duplicates: [], dupSkipped: 0, unknown: new Map() };
}
const cleanRowErrors = (errs) => errs.map(e => e.replace(/^row \d+:\s*/, ""));
/** checks the new career history of one person; returns the records or throws with every problem */
function parseHistory(db, sid, rows) {
    const errs = [], out = [];
    const whole = (v, what, lo, hi, line) => {
        const s = String(v ?? "").trim(), n = s === "" ? 0 : Number(s);
        if (!Number.isInteger(n) || n < lo || n > hi) {
            errs.push(`history line ${line}: ${what} must be a whole number ${lo}-${hi} (is "${s}")`);
            return 0;
        }
        return n;
    };
    rows.forEach((r, i) => {
        const line = i + 1;
        const year = whole(r.year, "year", 1850, 2100, line), apps = whole(r.apps, "apps", 0, 255, line), goals = whole(r.goals, "goals", 0, 255, line);
        let club = -1;
        const cn = String(r.club ?? "").trim();
        if (cn) {
            const id = /^#\d+$/.test(cn) ? Number(cn.slice(1)) : db.clubId.get((0, binary_1.norm)(cn));
            if (id === undefined || !db.clubName(id))
                errs.push(`history line ${line}: club "${cn}" is not in the database`);
            else
                club = id;
        }
        out.push({ staff: sid, year, club, loan: !!r.loan, apps, goals });
    });
    if (errs.length)
        throw new binary_1.CMError(errs.join("\n"));
    return out;
}
async function edSave(dir, input) {
    {
        const j = (0, database_1.readJournal)(dir);
        if (j)
            throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`);
    }
    const res = { ok: false, errors: [], saved: [], newIds: [], backups: [] };
    const edits = input.edits ?? [], creates = input.creates ?? [], hist = input.history ?? [];
    // names are handled here (the import never renames people); everything else goes through the import checks, one pass per kind
    const passes = ["players", "nonplayers"];
    const nameEdits = new Map();
    for (const e of edits)
        for (const [k, v] of Object.entries(e.fields))
            if (k in NAME_COLS) {
                if (!nameEdits.has(e.staff_id))
                    nameEdits.set(e.staff_id, {});
                nameEdits.get(e.staff_id)[NAME_COLS[k]] = String(v ?? "").trim();
            }
    // check everything first, write nothing while there is any error
    const probe = new database_1.Database(dir);
    if (probe.problems.length)
        throw new binary_1.CMError("the database is damaged: " + probe.problems.join("; "));
    const histParsed = new Map();
    if (hist.length && !hasHistory(probe))
        res.errors.push("this database has no career history table (staff_history.dat in index.dat)");
    else
        for (const h of hist) {
            try {
                probe.so(h.staff_id);
                histParsed.set(h.staff_id, parseHistory(probe, h.staff_id, h.rows));
            }
            catch (e) {
                res.errors.push(`${safeName(probe, h.staff_id)}: ${e.message}`);
            }
        }
    for (const [sid, nm] of nameEdits) {
        try {
            probe.so(sid);
        }
        catch (e) {
            res.errors.push(e.message);
            continue;
        }
        const o = probe.so(sid), b = probe.sbuf;
        const after = { first: probe.nameText("first", b.readInt32LE(o + S.S_FIRST)), second: probe.nameText("second", b.readInt32LE(o + S.S_SECOND)), common: probe.nameText("common", b.readInt32LE(o + S.S_COMMON)), ...nm };
        if (!after.common && !(after.first && after.second))
            res.errors.push(`${safeName(probe, sid)}: a person needs a common name or both first and second name`);
        for (const [k, v] of Object.entries(nm))
            if (v && v.length > 50)
                res.errors.push(`${safeName(probe, sid)}: ${k} name is longer than 50 letters`);
    }
    const rowsFor = (kind) => [
        ...edits.filter(e => e.kind === kind).map(e => {
            const r = { staff_id: String(e.staff_id) };
            for (const [k, v] of Object.entries(e.fields))
                if (!(k in NAME_COLS))
                    r[k] = String(v ?? "");
            return r;
        }).filter(r => Object.keys(r).length > 1),
        ...creates.filter(c => c.kind === kind).map(c => { const r = {}; for (const [k, v] of Object.entries(c.fields))
            r[k] = String(v ?? ""); delete r.staff_id; return r; }),
    ];
    for (const e of edits)
        if ("club_job" in e.fields) {
            const job = Number(e.fields.club_job);
            try {
                const hasPl = probe.po(e.staff_id) >= 0, hasNp = probe.hasNp(e.staff_id);
                if ((needsPlayer(job) && !hasPl) || (needsNonPlayer(job) && !hasNp) || (!needsPlayer(job) && hasPl) || (job === 11 && hasNp))
                    res.errors.push(`${safeName(probe, e.staff_id)}: changing the job to "${exports.ALL_JOBS[job] ?? job}" turns a player into staff or staff into a player - use "Change job / role" for that`);
            }
            catch (x) {
                res.errors.push(x.message);
            }
        }
    for (const kind of passes) {
        const rows = rowsFor(kind);
        if (!rows.length)
            continue;
        const plan = (0, importer_1.planPeople)(probe, kind, rows, OPT);
        // the import's "no free place" message is written for import files; give the editor's one (who holds the places)
        const futureName = new Map(plan.creates.map(c => [c.spec.futureSid, String(c.spec.common || `${c.spec.first} ${c.spec.second}`)]));
        const nameOf = (x) => x < probe.nStaff ? safeName(probe, x) : (futureName.get(x) ?? "new person");
        const moved = new Set([...edits.filter(e => e.kind === kind).map(e => e.staff_id), ...futureName.keys()]);
        plan.errors = plan.errors.map(e => {
            const m = /club ".*" \(id (\d+)\): no free place/.exec(e);
            if (!m)
                return e;
            const cid = Number(m[1]), members = plan.sim.get(cid) ?? [], jobOf = new Map(members);
            const failed = database_1.Database.buildRoster(members).failed;
            const target = members.find(([x]) => moved.has(x) && failed.some(f => sameGroup(jobOf.get(f), jobOf.get(x))))?.[0] ?? failed[0];
            return target === undefined ? e : "no free place: " + JSON.stringify(placeInfo(probe, cid, target, jobOf.get(target), members, nameOf));
        });
        if (plan.errors.length)
            res.errors.push(...cleanRowErrors(plan.errors).map(e => (kind === "players" || e.startsWith("no free place") ? "" : "staff: ") + e));
    }
    if (res.errors.length)
        return res;
    // write: one verified pass per kind; the names and the history go with the last pass
    const todo = passes.filter(k => rowsFor(k).length);
    if (!todo.length && (nameEdits.size || histParsed.size))
        todo.push("players");
    for (let i = 0; i < todo.length; i++) {
        const kind = todo[i], last = i === todo.length - 1;
        const db = new database_1.Database(dir);
        const rows = rowsFor(kind);
        const plan = rows.length ? (0, importer_1.planPeople)(db, kind, rows, OPT) : emptyPlan();
        if (plan.errors.length) {
            res.errors.push(...cleanRowErrors(plan.errors));
            return res;
        }
        const rep = (0, api_1.buildReport)(db, kind, plan, rows.length);
        // club places: nobody who has a place may lose it because of this save (the import only checks the people it moves)
        const placesBefore = new Map();
        for (const c of plan.touched)
            placesBefore.set(c, new Set(database_1.Database.buildRoster(db.members().get(c) ?? []).failed));
        const extra = (d, newIds) => {
            d.resetMembers();
            const touchedIds = new Set([...edits.filter(e => e.kind === kind).map(e => e.staff_id), ...newIds]);
            for (const [c, before] of placesBefore) {
                const members = d.members().get(c) ?? [];
                const lost = database_1.Database.buildRoster(members).failed.filter(x => !before.has(x));
                if (lost.length) {
                    // name the job of the person this save moved in (the one displaced may be somebody else in the same job group)
                    const jobOf = new Map(members);
                    const target = members.find(([x]) => touchedIds.has(x) && sameGroup(jobOf.get(x), jobOf.get(lost[0])))?.[0] ?? lost[0];
                    throw new binary_1.CMError("no free place: " + JSON.stringify(placeInfo(d, c, target, jobOf.get(target), members)));
                }
            }
            return last ? applyExtra(d, dir, nameEdits, histParsed) : undefined;
        };
        let r;
        try {
            r = (0, api_1.applyAndVerify)(dir, kind, db, plan, rep, extra);
        }
        catch (e) {
            if (/no free place/.test(e.message) && !res.saved.length) {
                res.errors.push(e.message);
                return res;
            }
            throw e;
        }
        res.saved.push(r);
        if (r.backup)
            res.backups.push(r.backup);
        res.newIds.push(...(r.newIds ?? []));
    }
    res.ok = true;
    return res;
}
function safeName(db, sid) { try {
    return db.fullName(sid) || `staff ${sid}`;
}
catch {
    return `staff ${sid}`;
} }
/** applies name and history edits to the database before it is saved; returns the check that runs on the re-read database */
function applyExtra(db, dir, names, hist) {
    const wantNames = new Map();
    for (const [sid, nm] of names) {
        const o = db.so(sid), nation = db.sbuf.readInt32LE(o + S.S_NATION1);
        for (const [k, text] of Object.entries(nm)) {
            const old = db.sbuf.readInt32LE(o + NAME_OFF[k]);
            if (db.nameText(k, old) === text)
                continue;
            db.dropName(k, old);
            db.sbuf.writeInt32LE(text ? db.getName(k, text, nation) : -1, o + NAME_OFF[k]);
        }
        wantNames.set(sid, db.fullName(sid));
    }
    let histCount = -1;
    if (hist.size) {
        const recs = readHistory(dir).filter(r => !hist.has(r.staff) && !(r.staff === 0 && r.year === 1900 && r.club === -1 && r.apps === 0)); // placeholder record goes
        for (const [, rs] of hist)
            recs.push(...rs);
        db.extra.set(exports.HIST_FILE, encodeHistory(recs));
        histCount = Math.max(1, recs.length);
        db.setIndex(exports.HIST_TID, histCount, 0);
    }
    return (db2) => {
        for (const k of ["first", "second", "common"]) {
            const t = db2.byTid.get(S.T_NAME[k]);
            if (t && t.count !== db2.names[k].length / S.NAME_SIZE)
                throw new binary_1.CMError(`verification failed: index.dat lists ${t.count} ${k} names, the file has ${db2.names[k].length / S.NAME_SIZE} - restore the latest backup!`);
        }
        for (const [sid, nm] of wantNames)
            if (db2.fullName(sid) !== nm)
                throw new binary_1.CMError(`verification failed for the name of staff ${sid} - restore the latest backup!`);
        if (histCount >= 0) {
            const back = readHistory(dir);
            if (back.length !== histCount)
                throw new binary_1.CMError("verification failed: career history count - restore the latest backup!");
            for (const [sid, rs] of hist) {
                const got = back.filter(r => r.staff === sid);
                if (got.length !== rs.length || rs.some((r, i) => got[i].year !== r.year || got[i].club !== r.club || got[i].apps !== r.apps || got[i].goals !== r.goals || got[i].loan !== r.loan))
                    throw new binary_1.CMError(`verification failed for the career history of staff ${sid} - restore the latest backup!`);
            }
        }
    };
}
// ---------------------------------------------------------------- deleting
/** Deletes people. Everybody after them is renumbered; unlike the bulk delete of the Database Tool, the career history and the
 *  award history of the people who stay are kept (renumbered), only the deleted people's entries are removed. */
/** `history`: the career history to use instead of the file (a merge moves lines first); written in the same backup */
function edDelete(dir, ids, history) {
    {
        const j = (0, database_1.readJournal)(dir);
        if (j)
            throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`);
    }
    const gone = new Set(ids);
    if (!gone.size)
        throw new binary_1.CMError("nobody selected");
    const probe = new database_1.Database(dir);
    if (probe.problems.length)
        throw new binary_1.CMError("the database is damaged: " + probe.problems.join("; "));
    for (const id of gone)
        if (!Number.isInteger(id) || id < 0 || id >= probe.nStaff)
            throw new binary_1.CMError(`staff_id ${id} does not exist`);
    const newOf = new Map();
    for (let sid = 0, n = 0; sid < probe.nStaff; sid++)
        if (!gone.has(sid))
            newOf.set(sid, n++);
    const oldCount = probe.nStaff;
    const keptNames = [...newOf.keys()].filter((_, i) => i % 997 === 0).map(sid => [newOf.get(sid), probe.fullName(sid)]);
    // history files are read before anything changes
    const withHist = hasHistory(probe);
    const histOld = withHist ? (history ?? readHistory(dir)) : [];
    const cp = path.join(dir, exports.COMP_HIST_FILE), compOld = fs.existsSync(cp) ? fs.readFileSync(cp) : null;
    (0, progress_1.progress)("apply", 0, 0, true);
    const r = (0, blank_1.compactPeople)(dir, (_db, sid) => !gone.has(sid), true, true, true); // keeps the journal: the history files follow
    try {
        for (const f of [exports.HIST_FILE, exports.COMP_HIST_FILE]) {
            const p = path.join(dir, f);
            if (r.backup && fs.existsSync(p))
                fs.copyFileSync(p, path.join(r.backup, f));
        }
        const db = new database_1.Database(dir);
        const hist = [];
        let historyRemoved = 0;
        for (const h of histOld) {
            if (h.staff < 0) {
                hist.push(h);
                continue;
            } // entries without a person stay as they were
            const n = newOf.get(h.staff);
            if (n === undefined) {
                historyRemoved++;
                continue;
            }
            hist.push({ ...h, staff: n });
        }
        if (withHist) {
            const hb = encodeHistory(hist);
            fs.writeFileSync(path.join(dir, exports.HIST_FILE), hb);
            db.setIndex(exports.HIST_TID, hb.length / exports.HIST_SIZE, 0);
        }
        let titlesCleared = 0;
        if (compOld) {
            const c = Buffer.from(compOld);
            for (let i = 0; i + exports.COMP_HIST_SIZE <= c.length; i += exports.COMP_HIST_SIZE)
                for (const o of COMP_HIST_STAFF) {
                    const s = c.readInt32LE(i + o);
                    if (s < 0)
                        continue;
                    const n = newOf.get(s);
                    if (n === undefined)
                        titlesCleared++;
                    c.writeInt32LE(n ?? -1, i + o);
                }
            fs.writeFileSync(cp, c);
        }
        fs.writeFileSync(path.join(dir, "index.dat"), db.index);
        const check = new database_1.Database(dir);
        if (check.problems.length)
            throw new binary_1.CMError(check.problems.join("; "));
        if (check.nStaff !== oldCount - gone.size)
            throw new binary_1.CMError(`staff count is ${check.nStaff}, expected ${oldCount - gone.size}`);
        for (const [sid, nm] of keptNames)
            if (check.fullName(sid) !== nm)
                throw new binary_1.CMError(`staff ${sid} should be ${nm}`);
        if (withHist && readHistory(dir).length !== Math.max(1, hist.length))
            throw new binary_1.CMError("career history count");
        (0, database_1.clearJournal)(dir);
        return { removed: gone.size, remaining: check.nStaff, historyRemoved, titlesCleared, backup: r.backup };
    }
    catch (e) {
        throw new binary_1.CMError(`verification after delete failed (${e.message}) - restore the backup in ${r.backup}!`);
    }
}
/** job codes found in the SI database that the import/export tools do not name (worked out from who holds them:
 *  e.g. 17 = journalists such as José Manuel Delgado, 3 = chief executives such as Rick Parry) */
exports.ALL_JOBS = { 0: "No job", ...S.JOB_NAMES, 2: "Director", 3: "Managing Director", 4: "Director of Football", 7: "Reserve Manager", 17: "Journalist / media" };
function edLookups(dir) {
    const db = new database_1.Database(dir);
    const clubs = [...new Set(db.clubNames.slice(0, db.nDom).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return { nations: [...db.nations].filter(Boolean).sort((a, b) => a.localeCompare(b)), clubs, jobs: exports.ALL_JOBS,
        meta: { player: meta(S.PLAYER_FIELDS), nonplayer: meta(S.NONPLAYER_FIELDS), staff: meta(S.STAFF_FIELDS) } };
}
// ---------------------------------------------------------------- name tables in index.dat
/** names that are in the name files but past the count in index.dat (the game never reads them) */
function edNameIndexCheck(dir) { return nameIndexProblems(new database_1.Database(dir)); }
/** name files whose index.dat count is below the rows that people use: the game does not read those names. Rows past
 *  the count that nobody uses are left alone (several community databases end a name file with one such row). */
function nameIndexProblems(db) {
    const out = [];
    const OFF = { first: S.S_FIRST, second: S.S_SECOND, common: S.S_COMMON };
    for (const k of ["first", "second", "common"]) {
        const t = db.byTid.get(S.T_NAME[k]), n = db.names[k].length / S.NAME_SIZE;
        if (!t || t.count >= n)
            continue;
        let used = 0;
        for (let s = 0; s < db.nStaff; s++)
            if (db.sbuf.readInt32LE(db.so(s) + OFF[k]) >= t.count)
                used++;
        if (used)
            out.push({ kind: k, index: t.count, file: n, used });
    }
    return out;
}
/** writes the right name counts to index.dat (with a backup) */
function edRepairNameIndex(dir) {
    {
        const j = (0, database_1.readJournal)(dir);
        if (j)
            throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`);
    }
    const bad = edNameIndexCheck(dir);
    if (!bad.length)
        return { fixed: 0, backup: "" };
    const db = new database_1.Database(dir);
    const backup = db.save() ?? "";
    if (edNameIndexCheck(dir).length)
        throw new binary_1.CMError("index.dat could not be repaired - restore the backup " + backup);
    return { fixed: bad.length, backup };
}
/** the staff ids of every result of a search (all pages), for selecting them all at once */
function edListIds(dir, kind, query, filter = {}) {
    return edList(dir, kind, query, filter, "name", false, 0, Number.MAX_SAFE_INTEGER).rows.map(r => r.staff_id);
}
// ---------------------------------------------------------------- player <-> staff
// A person's job decides which records the game expects: 11 = player record only, 12-15 (player/manager, player/coach...)
// = player and non-player record, any other job = non-player record only. A job without its record (e.g. job 11 and no
// player record) makes the game invent the missing data on its own (random date of birth, attributes...).
const importer_2 = require("./importer");
const PLAYER_JOBS = [11, 12, 13, 14, 15];
const needsPlayer = (job) => PLAYER_JOBS.includes(job);
const needsNonPlayer = (job) => job !== 11 && job !== -1;
const COPY_FIELDS = ["ca", "pa", "home_rep", "current_rep", "world_rep"];
function readF(buf, off, f) { return f.kind === "b" ? buf.readInt8(off + f.off) : f.kind === "h" ? buf.readInt16LE(off + f.off) : buf.readInt32LE(off + f.off); }
function writeF(buf, off, f, v) {
    v = Math.max(f.lo, Math.min(f.hi, v));
    if (f.kind === "b")
        buf.writeInt8(v, off + f.off);
    else if (f.kind === "h")
        buf.writeInt16LE(v, off + f.off);
    else
        buf.writeInt32LE(v, off + f.off);
}
/** removes one player (or non-player) record and renumbers the records after it and the pointers to them */
function removeRecord(db, which, idx) {
    const size = which === "pl" ? S.PL_SIZE : S.NP_SIZE, start = which === "pl" ? db.plOff : db.npOff, ptr = which === "pl" ? db.L.pl_ptr : db.L.np_ptr;
    const n = which === "pl" ? db.nPl : db.nNp;
    const at = start + idx * size;
    db.sbuf = Buffer.concat([db.sbuf.subarray(0, at), db.sbuf.subarray(at + size)]);
    if (which === "pl")
        db.nPl--;
    else
        db.nNp--;
    for (let i = idx; i < n - 1; i++)
        db.sbuf.writeInt32LE(i, start + i * size); // record ids follow their position
    for (let sid = 0; sid < db.nStaff; sid++) {
        const o = sid * db.L.size + ptr, p = db.sbuf.readInt32LE(o);
        if (p === idx)
            db.sbuf.writeInt32LE(-1, o);
        else if (p > idx)
            db.sbuf.writeInt32LE(p - 1, o);
    }
}
/** adds a record at the end of the player (or non-player) table and points the person at it */
function addRecord(db, which, sid) {
    const idx = which === "pl" ? db.nPl : db.nNp, rec = which === "pl" ? (0, importer_2.defaultPlayer)(idx) : (0, importer_2.defaultNonPlayer)(idx);
    const at = which === "pl" ? db.pfOff : db.plOff; // end of that table
    db.sbuf = Buffer.concat([db.sbuf.subarray(0, at), rec, db.sbuf.subarray(at)]);
    if (which === "pl")
        db.nPl++;
    else
        db.nNp++;
    db.sbuf.writeInt32LE(idx, db.so(sid) + (which === "pl" ? db.L.pl_ptr : db.L.np_ptr));
    return idx;
}
/** player / non-player records that no person points at (seen in edited community databases; harmless to the editor) */
function orphanRecords(db) {
    const pl = new Set(), np = new Set();
    for (let s = 0; s < db.nStaff; s++) {
        const p = db.sbuf.readInt32LE(s * db.L.size + db.L.pl_ptr), n = db.sbuf.readInt32LE(s * db.L.size + db.L.np_ptr);
        if (p >= 0)
            pl.add(p);
        if (n >= 0)
            np.add(n);
    }
    return { players: db.nPl - pl.size, nonplayers: db.nNp - np.size };
}
function edOrphans(dir) { return orphanRecords(new database_1.Database(dir)); }
const jobGroup = (j) => j === 2 || j === 3 || j === 4 ? "dir" : j === 5 || j === 12 || j === 14 ? "man" : j === 6 || j === 7 || j === 13 ? "ass" : j === 8 || j === 15 ? "coach" : j === 11 ? "squad" : String(j);
const sameGroup = (a, b) => jobGroup(a) === jobGroup(b) || (a >= 11 && a <= 15 && b >= 11 && b <= 15);
/** who holds the places a job needs at a club (for the "no free place" message) */
function placeInfo(db, club, sid, job, members, nameOf = x => safeName(db, x)) {
    const group = jobGroup;
    const limit = { dir: 3, man: 1, ass: 1, coach: 5, squad: S.SQUAD_SIZE, "1": 1, "9": 7, "10": 3 };
    const g = group(job);
    const holders = members.filter(([x, j]) => x !== sid && (group(j) === g || (g === "squad" && j >= 11 && j <= 15))).map(([x, j]) => `${nameOf(x)} (${exports.ALL_JOBS[j] ?? j})`);
    return { club: db.clubName(club), job: exports.ALL_JOBS[job] ?? String(job), limit: limit[g] ?? 1, holders };
}
/** people whose job does not match their records (e.g. "Player" without player data) */
function edJobCheck(dir) {
    const db = new database_1.Database(dir), out = [];
    for (let sid = 0; sid < db.nStaff; sid++) {
        const o = db.so(sid), job = db.sbuf.readInt8(o + S.S_JOB_CLUB), hasPl = db.po(sid) >= 0, hasNp = db.hasNp(sid);
        let problem = "";
        if (needsPlayer(job) && !hasPl)
            problem = "no player data";
        else if (job !== 11 && PLAYER_JOBS.includes(job) && !hasNp)
            problem = "no staff data";
        if (problem)
            out.push({ staff_id: sid, name: db.fullName(sid), job, job_name: exports.ALL_JOBS[job] ?? String(job), problem });
    }
    return out;
}
/** Changes a person's job and gives them exactly the records that job needs (player <-> staff). Data that both records have
 *  (CA, PA, reputations) is carried over; attributes of a new record start at 10. Backup, then verified from disk. */
function edConvert(dir, sid, job) {
    {
        const j = (0, database_1.readJournal)(dir);
        if (j)
            throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`);
    }
    if (!(job in exports.ALL_JOBS))
        throw new binary_1.CMError(`unknown job ${job}`);
    const db = new database_1.Database(dir);
    if (db.problems.length)
        throw new binary_1.CMError("the database is damaged: " + db.problems.join("; "));
    const o = db.so(sid), name = db.fullName(sid), dob = (0, rows_1.staffRow)(db, sid, "staff").dob, club = db.sbuf.readInt32LE(o + S.S_CLUB);
    const orphansBefore = orphanRecords(db);
    const failedBefore = new Set(club >= 0 ? database_1.Database.buildRoster(db.members().get(club) ?? []).failed : []);
    const wantPl = needsPlayer(job), wantNp = needsNonPlayer(job);
    // carry CA / PA / reputations into the new record
    const carry = new Map();
    const plOld = db.po(sid), npOld = db.nOff(sid);
    for (const n of COPY_FIELDS) {
        const pf = S.PLAYER_FIELDS.find(f => f.name === n), nf = S.NONPLAYER_FIELDS.find(f => f.name === n);
        if (plOld >= 0 && pf)
            carry.set(n, readF(db.sbuf, plOld, pf));
        else if (npOld >= 0 && nf)
            carry.set(n, readF(db.sbuf, npOld, nf));
    }
    if (wantPl && plOld < 0) {
        const i = addRecord(db, "pl", sid);
        for (const f of S.PLAYER_FIELDS)
            if (carry.has(f.name))
                writeF(db.sbuf, db.plOff + i * S.PL_SIZE, f, carry.get(f.name));
    }
    if (wantNp && npOld < 0) {
        const i = addRecord(db, "np", sid);
        for (const f of S.NONPLAYER_FIELDS)
            if (carry.has(f.name))
                writeF(db.sbuf, db.npOff + i * S.NP_SIZE, f, carry.get(f.name));
    }
    if (!wantPl && db.po(sid) >= 0)
        removeRecord(db, "pl", db.sbuf.readInt32LE(db.so(sid) + db.L.pl_ptr));
    if (!wantNp && db.hasNp(sid))
        removeRecord(db, "np", db.sbuf.readInt32LE(db.so(sid) + db.L.np_ptr));
    db.sbuf.writeInt8(job, db.so(sid) + S.S_JOB_CLUB);
    db.dirty.add("staff.dat");
    db.resetMembers();
    if (club >= 0) {
        // the club has a fixed number of places per job (5 coaches, 7 scouts, 3 physios, 1 manager...): the game stops with an
        // error when someone holds a job at a club without a place, so refuse before anything is written
        db.resetMembers(); // the job just changed: the cached lists still have the old one
        const members = db.members().get(club) ?? [];
        const failedAfter = database_1.Database.buildRoster(members).failed; // nobody who had a place may lose it, and the person must get one
        if (failedAfter.some(x => x === sid || !failedBefore.has(x)))
            throw new binary_1.CMError("no free place: " + JSON.stringify(placeInfo(db, club, sid, job, members)));
        db.updateRoster(club, members); // also puts back someone who has the job but was left out of the club's list
    }
    const saved = db.save();
    if (saved === null)
        return { backup: "", name, isPlayer: db.po(sid) >= 0, isNonPlayer: db.hasNp(sid) }; // nothing to change
    const backup = saved;
    try {
        const c = new database_1.Database(dir);
        if (c.problems.length)
            throw new binary_1.CMError(c.problems.join("; "));
        if (c.fullName(sid) !== name || (0, rows_1.staffRow)(c, sid, "staff").dob !== dob)
            throw new binary_1.CMError("name or date of birth changed");
        if ((c.po(sid) >= 0) !== wantPl || c.hasNp(sid) !== wantNp || c.sbuf.readInt8(c.so(sid) + S.S_JOB_CLUB) !== job)
            throw new binary_1.CMError("records do not match the job");
        for (let s = 0; s < c.nStaff; s++) {
            const p = c.sbuf.readInt32LE(s * c.L.size + c.L.pl_ptr), n = c.sbuf.readInt32LE(s * c.L.size + c.L.np_ptr);
            if (p >= c.nPl)
                throw new binary_1.CMError(`bad player pointer of staff ${s}`);
            if (n >= c.nNp)
                throw new binary_1.CMError(`bad non-player pointer of staff ${s}`);
        }
        // records nobody points at may already be in the database; the change must not add any
        const after = orphanRecords(c);
        if (after.players > orphansBefore.players || after.nonplayers > orphansBefore.nonplayers)
            throw new binary_1.CMError("a player or non-player record lost its owner");
        return { backup, name, isPlayer: wantPl, isNonPlayer: wantNp };
    }
    catch (e) {
        throw new binary_1.CMError(`verification failed (${e.message}) - restore the backup ${backup}!`);
    }
}
/** Sets (or raises / lowers) one field for many people at once; goes through edSave, so every check, the backup and the
 *  verification apply. Numbers that would leave their range are kept at its edge. */
async function edBulk(dir, kind, ids, field, mode, value) {
    if (!ids.length)
        throw new binary_1.CMError("nobody selected");
    const fields = kind === "players" ? S.PLAYER_FIELDS : S.NONPLAYER_FIELDS;
    const f = [...fields, ...S.STAFF_FIELDS].find(x => x.name === field);
    const TEXT = ["club", "nation1", "nation2", "contract_start", "contract_end"];
    if (!f && !TEXT.includes(field))
        throw new binary_1.CMError(`the field ${field} cannot be changed for many people at once`);
    if (mode !== "set" && !f)
        throw new binary_1.CMError(`only numbers can be raised or lowered`);
    const db = new database_1.Database(dir);
    const edits = [];
    const n = Number(value);
    if (f && (value.trim() === "" || !Number.isFinite(n)))
        throw new binary_1.CMError(`"${value}" is not a number`);
    // CA, PA, attributes: 0 and below are not small numbers but "random" (PA -1 and -2, a missing attribute). Raising or lowering leaves
    // such a value alone and never makes one out of a real number.
    const coded = !!f && (["ca", "pa", "home_rep", "current_rep", "world_rep"].includes(field) || S.ATTR_NAMES.includes(field) || S.HIDDEN.includes(field) || S.NP_ATTR_NAMES.includes(field));
    const least = field.endsWith("_rep") ? 0 : 1;
    for (const sid of ids) {
        const row = (0, rows_1.staffRow)(db, sid, kind);
        let v = value.trim();
        if (f) {
            const cur = Number(row[field] ?? 0), next = mode === "add" ? cur + n : mode === "sub" ? cur - n : n, guard = coded && mode !== "set";
            if (guard && cur < least)
                continue;
            v = String(Math.max(guard ? least : f.lo, Math.min(f.hi, Math.round(next))));
            if (String(cur) === v)
                continue;
        }
        else {
            if (v === "")
                v = "none";
            if ((0, binary_1.norm)(String(row[field] ?? "")) === (0, binary_1.norm)(v))
                continue;
        }
        edits.push({ staff_id: sid, kind, fields: { [field]: v } });
    }
    if (!edits.length)
        return { ok: true, errors: [], saved: [], newIds: [], backups: [], changed: 0 };
    const r = await edSave(dir, { edits });
    return { ...r, changed: r.ok ? edits.length : 0 };
}
