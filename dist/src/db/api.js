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
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBlank = exports.deletePeople = exports.addYouth = exports.edCheckReport = exports.setTraceSink = exports.setProgressSink = void 0;
exports.dbInfo = dbInfo;
exports.exportTable = exportTable;
exports.suggestNames = suggestNames;
exports.buildReport = buildReport;
exports.dropImportSession = dropImportSession;
exports.importFile = importFile;
exports.importPeople = importPeople;
exports.applyAndVerify = applyAndVerify;
exports.exportAnnotated = exportAnnotated;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const binary_1 = require("./binary");
const database_1 = require("./database");
const importer_1 = require("./importer");
const importer_2 = require("./importer");
const dates_1 = require("./dates");
const rows_1 = require("./rows");
const tableio_1 = require("./tableio");
const S = __importStar(require("./schema"));
const progress_1 = require("./progress");
var progress_2 = require("./progress");
Object.defineProperty(exports, "setProgressSink", { enumerable: true, get: function () { return progress_2.setProgressSink; } });
Object.defineProperty(exports, "setTraceSink", { enumerable: true, get: function () { return progress_2.setTraceSink; } });
const blank_1 = require("./blank");
Object.defineProperty(exports, "createBlank", { enumerable: true, get: function () { return blank_1.createBlank; } });
__exportStar(require("./tools"), exports);
__exportStar(require("./editor"), exports);
__exportStar(require("./world"), exports);
__exportStar(require("./validate"), exports);
var checkreport_1 = require("./checkreport");
Object.defineProperty(exports, "edCheckReport", { enumerable: true, get: function () { return checkreport_1.edCheckReport; } });
__exportStar(require("./tablemerge"), exports);
var fixers_1 = require("./fixers");
Object.defineProperty(exports, "addYouth", { enumerable: true, get: function () { return fixers_1.addYouth; } });
__exportStar(require("./deletes"), exports);
__exportStar(require("./extras"), exports);
var blank_2 = require("./blank");
Object.defineProperty(exports, "deletePeople", { enumerable: true, get: function () { return blank_2.deletePeople; } });
function dbInfo(dir) {
    const db = new database_1.Database(dir);
    return {
        dir, layout: db.layout, staff: db.nStaff, players: db.nPl, nonPlayers: db.nNp, clubs: db.nDom, nationClubs: db.nNat,
        nations: db.nations.length, competitions: db.comps.length, problems: db.problems, derived: db.derivedProblems(),
        canCreatePeople: true,
        interrupted: (() => { const j = (0, database_1.readJournal)(dir); return j ? { backup: j.backup, started: j.started } : undefined; })(),
    };
}
async function exportTable(dir, kind, file, delimiter = ";", filter) {
    const db = new database_1.Database(dir);
    (0, progress_1.progress)("collect", 0, 0, true);
    let rows = (0, rows_1.buildRows)(db, kind);
    if (filter?.pureStaff && kind === "nonplayers")
        rows = rows.filter(r => db.po(Number(r.staff_id)) < 0); // only people who are not also players (no player-managers etc.)
    if (filter?.nation || filter?.club) {
        const nat = filter.nation ? (0, binary_1.norm)(filter.nation) : "", club = filter.club ? (0, binary_1.norm)(filter.club) : "";
        rows = rows.filter(r => {
            if (nat && (0, binary_1.norm)(String(r.nation1 ?? r.nation ?? "")) !== nat)
                return false;
            if (club && (0, binary_1.norm)(String(r.club ?? r.long_name ?? "")) !== club && (0, binary_1.norm)(String(r.short_name ?? "")) !== club)
                return false;
            return true;
        });
    }
    await (0, tableio_1.writeTable)(file, (0, rows_1.columnsFor)(kind), rows, delimiter, kind, { onProgress: (d, tt) => (0, progress_1.progress)("write", d, tt) });
    (0, progress_1.progress)("write", rows.length, rows.length, true);
    return rows.length;
}
const PREVIEW_ROWS = 200;
/** the closest names of the database for a name that was not found (clubs / nations) */
function suggestNames(db, label, value) {
    const names = label === "nation" ? db.nations : db.clubNames.slice(0, db.nDom);
    const n = (0, binary_1.norm)(value), maxD = Math.max(3, Math.floor(n.length * 0.4));
    const scored = [];
    const tokens = n.split(" ").filter(t => t.length >= 4);
    for (const nm of names) {
        const k = (0, binary_1.norm)(nm);
        if (!k)
            continue;
        let d = Math.abs(k.length - n.length) > maxD ? maxD + 1 : (0, importer_1.editDistance)(n, k, maxD);
        if (d > maxD && ((n.length >= 5 && k.includes(n)) || (k.length >= 5 && n.includes(k))))
            d = maxD;
        if (d > maxD && tokens.length && tokens.every(t => k.includes(t)))
            d = maxD;
        if (d <= maxD)
            scored.push([d, nm]);
    }
    return scored.sort((a, b) => a[0] - b[0]).slice(0, 4).map(x => x[1]);
}
function buildReport(db, kind, plan, rowsRead) {
    const edits = kind === "clubs" ? plan.clubEdits : plan.changes;
    const rep = {
        ok: plan.errors.length === 0, applied: false, rowsRead, rowsToChange: edits.length, rowsToCreate: plan.creates.length,
        fieldsToChange: edits.reduce((a, c) => a + c.ch.length, 0), errors: plan.errors.slice(0, 500), changes: [], creates: [], notes: [], ignoredColumns: [],
        fixes: Object.entries(plan.fixes).map(([what, count]) => ({ what, count })).sort((a, b) => b.count - a.count), skipped: plan.skipped.slice(0, 300), rowsSkipped: plan.skipped.length,
        duplicates: plan.duplicates.slice(0, 100000), dupSkipped: plan.dupSkipped,
        unknown: [...plan.unknown.values()].sort((a, b) => b.rows.length - a.rows.length).slice(0, 300).map(u => ({ key: `${u.label}|${(0, binary_1.norm)(u.value)}`, label: u.label, value: u.value, count: u.rows.length, rows: u.rows.slice(0, 5), suggestions: suggestNames(db, u.label, u.value) })),
    };
    if (plan.errors.length > 500)
        rep.errors.push(`... and ${plan.errors.length - 500} more errors`);
    for (const e of edits.slice(0, PREVIEW_ROWS))
        rep.changes.push({ row: e.row, id: e.id, title: kind === "clubs" ? db.clubNames[e.id] : db.fullName(e.id), fields: e.ch.map(c => tableio_1.DATE_COLS.has(c.name) ? { name: c.name, old: (0, tableio_1.dmy)(String(c.old)), new: (0, tableio_1.dmy)(String(c.new)) } : { name: c.name, old: c.old, new: c.new }) });
    for (const c of plan.creates.slice(0, PREVIEW_ROWS)) {
        const s = c.spec;
        rep.creates.push({ row: c.row, title: s.common || `${s.first} ${s.second}`, nation: db.nationName(s.nation1), club: db.clubName(s.club) || "free agent", job: S.JOB_NAMES[s.job] ?? String(s.job) });
    }
    if (edits.length > PREVIEW_ROWS)
        rep.notes.push(`Only the first ${PREVIEW_ROWS} changed rows are listed.`);
    return rep;
}
/** what the database folder and the import file looked like when a preview was made (a kept preview is only reused when nothing has changed) */
function importSignature(dir, kind, file, opt) {
    const st = (f) => { try {
        const x = fs.statSync(f);
        return `${x.size}:${x.mtimeMs}`;
    }
    catch {
        return "-";
    } };
    let files = "";
    try {
        for (const f of fs.readdirSync(dir).sort())
            if (/\.dat$/i.test(f))
                files += f + st(path.join(dir, f)) + ";";
    }
    catch { /* ignore */ }
    const { skipRows, ...rest } = opt;
    return JSON.stringify([dir, kind, file, st(file), files, rest, skipRows ?? null]);
}
let kept = null;
function dropImportSession() { kept = null; }
async function importFile(dir, kind, file, opt, apply) {
    const sig = importSignature(dir, kind, file, opt);
    let db, plan, rep, cols, nRows;
    if (apply && kept && kept.sig === sig) { // same file, same options, same database as in the preview: no need to read and check everything again
        ({ db, plan, rep, cols, nRows } = kept);
        kept = null;
        (0, progress_1.progress)("read", 1, 1, true);
    }
    else {
        kept = null;
        (0, progress_1.progress)("read", 0, 0, true);
        const t = await (0, tableio_1.readTable)(file, n => (0, progress_1.progress)("read", n, 0));
        cols = t.cols;
        const rows = t.rows;
        nRows = rows.length;
        if (!rows.length)
            throw new binary_1.CMError("there are no data rows in the file");
        db = new database_1.Database(dir);
        if (db.problems.length)
            throw new binary_1.CMError("the database is damaged: " + db.problems.join("; "));
        if (kind !== "clubs" && !cols.includes("staff_id") && !opt.matchByName && !opt.allowCreate)
            throw new binary_1.CMError("the file has no staff_id column (enable \"match by name + date of birth\" for Transfer Tool style sheets)");
        plan = kind === "clubs" ? (0, importer_2.planClubs)(db, rows) : (0, importer_2.planPeople)(db, kind, rows, opt);
        rep = buildReport(db, kind, plan, rows.length);
        if (tableio_1.lastCsvEncoding !== "utf-8")
            rep.notes.push(`The CSV file is not UTF-8; it was read as ${tableio_1.lastCsvEncoding.toUpperCase()}. Letters outside that code page (e.g. accented letters saved on a Greek PC) may already be lost - in Excel use "CSV UTF-8" or the XLSX format.`);
        const known = new Set(kind === "clubs" ? S.CLUB_COLS : kind === "players" ? S.PLAYER_COLS : kind === "nonplayers" ? S.NONPLAYER_COLS : S.ALL_STAFF_COLS);
        rep.ignoredColumns = cols.filter(c => c && !known.has(c));
        if (!apply && rep.ok && (rep.rowsToChange || rep.rowsToCreate))
            kept = { sig, db, plan, rep, nRows, cols }; // the worker stays alive for the "Apply" click
    }
    if (!apply || !rep.ok || (!rep.rowsToChange && !rep.rowsToCreate)) {
        if (apply && rep.ok)
            rep.notes.push("Nothing to do: the file matches the database.");
        return rep;
    }
    return applyAndVerify(dir, kind, db, plan, rep);
}
/**
 * Players / non-players from a table (a DB Tool export) into a database.
 *  merge  - people that are already in the database (same name and date of birth; a staff_id is trusted only when it points at that same person)
 *           are updated, the others are created: importing a full export into a database that has the people already adds nobody twice
 *  new    - every row is a new person (for a database without them)
 *  update - only people with a staff_id that exists are changed
 */
async function importPeople(dir, kind, file, mode, apply) {
    const sig = JSON.stringify(["people", importSignature(dir, kind, file, { allowCreate: mode !== "update", matchByName: mode === "merge", deriveFromValue: false, autoFix: mode !== "update", ignoreStaffId: mode === "new", skipInvalid: false }), mode]);
    let db, plan, rep, nRows, cols;
    if (apply && kept && kept.sig === sig) {
        ({ db, plan, rep, cols, nRows } = kept);
        kept = null;
        (0, progress_1.progress)("read", 1, 1, true);
    }
    else {
        kept = null;
        (0, progress_1.progress)("read", 0, 0, true);
        const t = await (0, tableio_1.readTable)(file, n => (0, progress_1.progress)("read", n, 0));
        cols = t.cols;
        const rows = t.rows;
        nRows = rows.length;
        if (!rows.length)
            throw new binary_1.CMError("there are no data rows in the file");
        db = new database_1.Database(dir);
        if (db.problems.length)
            throw new binary_1.CMError("the database is damaged: " + db.problems.join("; "));
        const opt = { allowCreate: mode !== "update", matchByName: mode === "merge", deriveFromValue: false, autoFix: mode !== "update", ignoreStaffId: mode === "new", skipInvalid: false };
        let idMismatch = 0, byName = 0, matched = 0;
        if (mode === "merge") {
            const idx = (0, importer_2.personIndex)(db, kind), used = new Set();
            rows.forEach(row => {
                let d = "";
                try {
                    d = (0, dates_1.parseDate)(row.dob ?? "");
                }
                catch {
                    d = "";
                }
                const keys = [];
                const full = (0, binary_1.norm)(`${row.first_name ?? ""} ${row.second_name ?? ""}`);
                if (full)
                    keys.push(full);
                if (row.common_name)
                    keys.push((0, binary_1.norm)(row.common_name));
                const cand = new Set();
                for (const k of keys)
                    for (const x of idx.get(`${k}|${d}`) ?? [])
                        cand.add(x);
                const hasId = (row.staff_id ?? "") !== "", id = hasId ? Number(row.staff_id) : -1;
                let pick = -1;
                if (hasId && cand.has(id))
                    pick = id; // the id points at the same person
                else if (cand.size === 1)
                    pick = [...cand][0]; // found by name and date of birth
                else if (cand.size > 1)
                    pick = [...cand].find(x => !used.has(x)) ?? -1;
                if (hasId && !cand.has(id))
                    idMismatch++;
                if (pick >= 0 && !hasId || (pick >= 0 && pick !== id))
                    byName++;
                if (pick >= 0) {
                    used.add(pick);
                    matched++;
                }
                row.staff_id = pick >= 0 ? String(pick) : "";
            });
            opt.matchByName = false;
        }
        plan = (0, importer_2.planPeople)(db, kind, rows, opt);
        rep = buildReport(db, kind, plan, rows.length);
        if (mode === "merge")
            rep.notes.push(`Merge: ${matched} people of the file are in the database already (${rep.rowsToChange} of them differ and are updated), ${rep.rowsToCreate} are new and are added.` + (idMismatch ? ` ${idMismatch} rows had a staff_id that belongs to somebody else here; they were matched by name and date of birth, or added.` : ""));
        void byName;
        rep.errors = rep.errors.map(e => e.replace(/ => looks like the same person twice: leave this row out \(untick it under duplicates or use skip rows\)/g, ""));
        const known = new Set(kind === "players" ? S.PLAYER_COLS : S.NONPLAYER_COLS);
        rep.ignoredColumns = cols.filter(c => c && !known.has(c));
        if (!apply && rep.ok && (rep.rowsToChange || rep.rowsToCreate))
            kept = { sig, db, plan, rep, nRows, cols };
    }
    if (!apply || !rep.ok || (!rep.rowsToChange && !rep.rowsToCreate)) {
        if (apply && rep.ok)
            rep.notes.push("Nothing to do: the file matches the database.");
        return rep;
    }
    return applyAndVerify(dir, kind, db, plan, rep);
}
/** Applies a checked plan, saves (with backup) and re-reads everything from disk to verify it. `extra` runs on the database right before saving
 *  (the editor uses it for name and history edits) and returns its own check, run on the re-read database. */
function applyAndVerify(dir, kind, db, plan, rep, extra) {
    {
        const j = (0, database_1.readJournal)(dir);
        if (j)
            throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first (Tools > Backups)`);
    }
    (0, progress_1.progress)("load", 0, 0, true);
    const baseline = new database_1.Database(dir).derivedProblems();
    const expected = plan.changes.flatMap(c => c.ch.map(x => ({ id: c.id, name: x.name, value: x.new })));
    const expectedClubs = plan.clubEdits.flatMap(c => c.ch.map(x => ({ id: c.id, name: x.name, value: x.new })));
    const createdSpecs = plan.creates.map(c => c.spec);
    const oldCount = db.nStaff;
    (0, progress_1.progress)("apply", 0, plan.creates.length || 1, true);
    const ids = (0, importer_2.applyPlan)(db, plan);
    const extraCheck = extra ? extra(db, ids) : undefined;
    (0, progress_1.progress)("save", 0, 1, true);
    const backup = db.save(true);
    rep.applied = true;
    rep.backup = backup ?? "";
    rep.newIds = ids;
    // verification: read everything back from disk
    (0, progress_1.progress)("load", 0, 0, true);
    const db2 = new database_1.Database(dir);
    const bad = `restore the backup in ${backup}`;
    let ei = 0;
    for (const e of expected) {
        if (ei++ % 5000 === 0)
            (0, progress_1.progress)("verify", ei - 1, expected.length);
        const row = (0, rows_1.staffRow)(db2, e.id, "staff");
        const key = e.name;
        if (key in row && String(row[key]) !== String(e.value))
            throw new binary_1.CMError(`verification failed for staff ${e.id} field ${key} - ${bad}!`);
        if (!(key in row)) {
            // type-specific field: compare through the matching export row
            const pr = db2.po(e.id) >= 0 ? (0, rows_1.staffRow)(db2, e.id, "players") : null, nr = db2.hasNp(e.id) ? (0, rows_1.staffRow)(db2, e.id, "nonplayers") : null;
            const first = kind === "nonplayers" ? [nr, pr] : [pr, nr]; // the row of the kind that is being imported decides
            const full = first.find(x => x && key in x) ?? first.find(x => x) ?? {};
            if (!(key in full) || String(full[key]) !== String(e.value))
                throw new binary_1.CMError(`verification failed for staff ${e.id} field ${key} - ${bad}!`);
        }
    }
    for (const e of expectedClubs) {
        const row = (0, rows_1.clubRow)(db2, e.id);
        if (String(row[e.name]) !== String(e.value))
            throw new binary_1.CMError(`verification failed for club ${e.id} field ${e.name} - ${bad}!`);
    }
    if (db2.nStaff !== oldCount + createdSpecs.length)
        throw new binary_1.CMError(`verification failed: staff count is ${db2.nStaff}, expected ${oldCount + createdSpecs.length} - ${bad}!`);
    createdSpecs.forEach((s, i) => {
        if (i % 3000 === 0)
            (0, progress_1.progress)("verify", i, createdSpecs.length);
        const id = ids[i];
        const row = (0, rows_1.staffRow)(db2, id, "staff");
        const nm = s.common || `${s.first} ${s.second}`;
        if (db2.fullName(id) !== nm || row.nation1_id !== s.nation1 || row.club_id !== s.club || row.club_job !== s.job)
            throw new binary_1.CMError(`verification failed for new person ${id} (${nm}) - ${bad}!`);
    });
    (0, progress_1.progress)("check", 0, 0, true);
    const after = db2.derivedProblems();
    for (const k of ["rosters", "names", "nations"])
        if (after[k] > baseline[k])
            throw new binary_1.CMError(`verification: derived data (${k}) became inconsistent - ${bad}!`);
    if (extraCheck)
        extraCheck(db2);
    rep.verified = `Re-read from disk: ${rep.fieldsToChange + rep.rowsToCreate} change(s) verified; rosters and counters are consistent.`;
    return rep;
}
/** Writes the import file back as XLSX with the problems marked: red rows = errors, orange = left out, yellow = repaired automatically. */
async function exportAnnotated(dir, kind, file, opt, outFile, onlyProblems = true) {
    (0, progress_1.progress)("read", 0, 0, true);
    const { cols, rows } = await (0, tableio_1.readTable)(file, n => (0, progress_1.progress)("read", n, 0));
    const db = new database_1.Database(dir);
    if (db.problems.length)
        throw new binary_1.CMError("the database is damaged: " + db.problems.join("; "));
    const plan = kind === "clubs" ? (0, importer_2.planClubs)(db, rows) : (0, importer_2.planPeople)(db, kind, rows, opt);
    const outCols = ["_row", "_status", "_problems", ...cols.filter(c => c)];
    const out = [];
    const styles = [];
    let ne = 0, nf = 0, ns = 0;
    const named = (msg) => new Set(cols.filter(c => c && msg.toLowerCase().split(/[^a-z0-9_]+/).includes(c.toLowerCase())));
    rows.forEach((r, i) => {
        const n = i + 2, errs = plan.rowErrors.get(n), fx = plan.rowFixes.get(n);
        if (!errs && !fx && onlyProblems)
            return;
        let status = "OK", problems = "", style;
        if (errs) {
            const skipped = errs.every(e => e.skipped);
            status = skipped ? "SKIPPED" : "ERROR";
            problems = errs.map(e => e.msg).join("; ");
            style = { fill: skipped ? "FFFFE0B2" : "FFFFD6D6", cells: new Set(errs.flatMap(e => [...named(e.msg)])) };
            if (skipped)
                ns++;
            else
                ne++;
        }
        else if (fx) {
            status = "FIXED";
            problems = fx.join("; ");
            style = { fill: "FFFFF3B0" };
            nf++;
        }
        const o = { _row: n, _status: status, _problems: problems };
        for (const c of cols)
            if (c)
                o[c] = r[c] ?? "";
        out.push(o);
        styles.push(style);
        if (i % 5000 === 0)
            (0, progress_1.progress)("collect", i, rows.length);
    });
    const general = plan.errors.filter(e => !/^row \d+:/.test(e)).map(e => ({ note: e }));
    await (0, tableio_1.writeTable)(outFile, outCols, out, ";", "Import", {
        onProgress: (d, tt) => (0, progress_1.progress)("write", d, tt), rowStyle: i => styles[i],
        sheets: general.length ? [{ name: "General", cols: ["note"], rows: general }] : undefined,
    });
    (0, progress_1.progress)("write", out.length, out.length, true);
    return { rows: out.length, errors: ne, fixed: nf, skipped: ns };
}
__exportStar(require("./setup"), exports);
__exportStar(require("./adapt"), exports);
__exportStar(require("./historyimport"), exports);
__exportStar(require("./historytemplate"), exports);
__exportStar(require("./movedates"), exports);
__exportStar(require("./oldnations"), exports);
__exportStar(require("./oldclubs"), exports);
__exportStar(require("./europlaces"), exports);
__exportStar(require("./sizes"), exports);
__exportStar(require("./comps"), exports);
