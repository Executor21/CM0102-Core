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
exports.QUALITY_KEYS = void 0;
exports.repairDb = repairDb;
exports.listBackups = listBackups;
exports.pruneBackups = pruneBackups;
exports.restoreBackup = restoreBackup;
exports.lookups = lookups;
exports.browse = browse;
exports.findDbDuplicates = findDbDuplicates;
exports.compareDbs = compareDbs;
exports.applyCompare = applyCompare;
exports.makeTemplate = makeTemplate;
exports.checkIndexes = checkIndexes;
exports.findSimilarPeople = findSimilarPeople;
exports.qualityReport = qualityReport;
// Extra tools: repair, backups, lookups, comparison, browsing and duplicate search in a database.
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const binary_1 = require("./binary");
const database_1 = require("./database");
const rows_1 = require("./rows");
const tableio_1 = require("./tableio");
const progress_1 = require("./progress");
const dates_1 = require("./dates");
const S = __importStar(require("./schema"));
const os = __importStar(require("node:os"));
const api_1 = require("./api");
// ---------------------------------------------------------------- repair of derived data
function repairDb(dir) {
    {
        const jn = (0, database_1.readJournal)(dir);
        if (jn)
            throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${jn.backup} first`);
    }
    const db = new database_1.Database(dir);
    if (db.problems.length)
        throw new binary_1.CMError("the database is damaged: " + db.problems.join("; "));
    const before = db.derivedProblems();
    (0, progress_1.progress)("apply", 0, 0, true);
    const fixed = db.repairDerived();
    (0, progress_1.progress)("save", 0, 0, true);
    const backup = db.save(true) ?? "";
    (0, progress_1.progress)("verify", 0, 0, true);
    const after = new database_1.Database(dir).derivedProblems();
    return { before, fixed, after, backup };
}
const BACKUP_DIR = "cm0102db_backup";
const SAFE = /^[A-Za-z0-9_.-]+$/;
function listBackups(dir) {
    const root = node_path_1.default.join(dir, BACKUP_DIR);
    if (!node_fs_1.default.existsSync(root))
        return [];
    const out = [];
    for (const name of node_fs_1.default.readdirSync(root)) {
        const p = node_path_1.default.join(root, name);
        if (!SAFE.test(name) || !node_fs_1.default.statSync(p).isDirectory())
            continue;
        const files = node_fs_1.default.readdirSync(p).filter(f => node_fs_1.default.statSync(node_path_1.default.join(p, f)).isFile());
        const m = /^(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/.exec(name);
        out.push({
            name, path: p, files, bytes: files.reduce((a, f) => a + node_fs_1.default.statSync(node_path_1.default.join(p, f)).size, 0),
            when: m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}:${m[6]}` : name,
        });
    }
    return out.sort((a, b) => b.name.localeCompare(a.name));
}
/** Deletes the oldest backup folders and keeps the newest `keep`. Only folders that this tool created (valid names, inside cm0102db_backup) are touched. */
function pruneBackups(dir, keep) {
    keep = Math.max(1, Math.floor(Number(keep)));
    const list = listBackups(dir); // newest first
    let deleted = 0, freed = 0;
    for (const b of list.slice(keep)) {
        if (!SAFE.test(b.name) || node_path_1.default.dirname(b.path) !== node_path_1.default.join(dir, BACKUP_DIR))
            continue;
        node_fs_1.default.rmSync(b.path, { recursive: true, force: true });
        deleted++;
        freed += b.bytes;
    }
    return { deleted, freedBytes: freed, kept: list.length - deleted };
}
/** Puts the files of a backup folder back. The current versions of those files are saved in a new backup first. */
function restoreBackup(dir, name) {
    if (!SAFE.test(name) || name.endsWith("."))
        throw new binary_1.CMError("invalid backup name");
    const src = node_path_1.default.join(dir, BACKUP_DIR, name);
    if (!node_fs_1.default.existsSync(src) || !node_fs_1.default.statSync(src).isDirectory())
        throw new binary_1.CMError("backup not found");
    const files = node_fs_1.default.readdirSync(src).filter(f => node_fs_1.default.statSync(node_path_1.default.join(src, f)).isFile() && SAFE.test(f) && f !== "index.dat.before_history"); // that one is a second copy of index.dat, not a database file
    if (!files.length)
        throw new binary_1.CMError("the backup folder is empty");
    const d = new Date(), z = (n) => String(n).padStart(2, "0");
    let stamp = `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
    let bdir = node_path_1.default.join(dir, BACKUP_DIR, stamp);
    for (let i = 1; node_fs_1.default.existsSync(bdir); i++)
        bdir = node_path_1.default.join(dir, BACKUP_DIR, `${stamp}_${i}`);
    node_fs_1.default.mkdirSync(bdir, { recursive: true });
    files.forEach((f, i) => {
        (0, progress_1.progress)("save", i, files.length);
        const cur = node_path_1.default.join(dir, f);
        if (node_fs_1.default.existsSync(cur))
            node_fs_1.default.copyFileSync(cur, node_path_1.default.join(bdir, f));
    });
    for (const f of files) {
        const tmp = node_path_1.default.join(dir, f + ".cm0102db.tmp");
        node_fs_1.default.copyFileSync(node_path_1.default.join(src, f), tmp);
        (0, binary_1.replaceFile)(tmp, node_path_1.default.join(dir, f));
    }
    new database_1.Database(dir); // must still load
    (0, database_1.clearJournal)(dir);
    return { restored: files, backup: bdir };
}
// ---------------------------------------------------------------- lookups for filters
function lookups(dir) {
    const db = new database_1.Database(dir);
    return { nations: db.nations.filter(Boolean).sort((a, b) => a.localeCompare(b)), clubs: db.clubNames.slice(0, db.nDom).filter(Boolean).sort((a, b) => a.localeCompare(b)) };
}
const BROWSE_COLS = {
    players: ["staff_id", "name", "dob", "nation1", "club", "club_job_name", "ca", "pa", "world_rep", "value", "wage", "contract_end"],
    nonplayers: ["staff_id", "name", "dob", "nation1", "club", "club_job_name", "contract_end"],
    staff: ["staff_id", "name", "dob", "nation1", "club", "club_job_name"],
};
function browse(dir, kind, query, offset = 0, limit = 100) {
    const db = new database_1.Database(dir);
    const q = (0, binary_1.norm)(query);
    const hit = [];
    for (let s = 0; s < db.nStaff; s++) {
        if (kind === "players" && db.po(s) < 0)
            continue;
        if (kind === "nonplayers" && !db.hasNp(s))
            continue;
        if (q) {
            const o = db.so(s);
            const hay = (0, binary_1.norm)(`${db.fullName(s)} ${db.clubName(db.sbuf.readInt32LE(o + S.S_CLUB))} ${db.nationName(db.sbuf.readInt32LE(o + S.S_NATION1))} ${s}`);
            if (!hay.includes(q))
                continue;
        }
        hit.push(s);
    }
    const cols = BROWSE_COLS[kind];
    const rows = hit.slice(offset, offset + limit).map(s => {
        const r = (0, rows_1.staffRow)(db, s, kind);
        const o = {};
        for (const c of cols)
            o[c] = c === "name" ? db.fullName(s) : (r[c] ?? "");
        return o;
    });
    return { total: hit.length, cols, rows };
}
async function findDbDuplicates(dir, kind, outFile) {
    const db = new database_1.Database(dir);
    (0, progress_1.progress)("collect", 0, 0, true);
    const map = new Map();
    for (let s = 0; s < db.nStaff; s++) {
        if (kind === "players" && db.po(s) < 0)
            continue;
        if (kind === "nonplayers" && !db.hasNp(s))
            continue;
        const r = (0, rows_1.staffRow)(db, s, "staff");
        if (!r.dob)
            continue;
        const key = `${(0, binary_1.norm)(db.fullName(s))}|${r.dob}|${r.nation1_id}`;
        const a = map.get(key);
        if (a)
            a.push(s);
        else
            map.set(key, [s]);
    }
    const all = [];
    for (const [key, ids] of map) {
        if (ids.length < 2)
            continue;
        all.push({ key, people: ids.map(id => {
                const r = (0, rows_1.staffRow)(db, id, "staff");
                return { id, name: db.fullName(id), dob: String(r.dob), nation: String(r.nation1), club: String(r.club), job: String(r.club_job_name), ca: kind === "players" ? ((0, rows_1.staffRow)(db, id, "players").ca ?? "") : "" };
            }) });
    }
    all.sort((a, b) => a.people[0].name.localeCompare(b.people[0].name));
    const people = all.reduce((a, g) => a + g.people.length, 0);
    let file;
    if (outFile) {
        const rows = [];
        all.forEach((g, i) => g.people.forEach(p => rows.push({ group: i + 1, staff_id: p.id, name: p.name, dob: p.dob, nation1: p.nation, club: p.club, club_job: p.job, ca: p.ca })));
        await (0, tableio_1.writeTable)(outFile, ["group", "staff_id", "name", "dob", "nation1", "club", "club_job", "ca"], rows, ";", "Duplicates");
        file = outFile;
    }
    return { groups: all.length, people, list: all.slice(0, 20000), file };
}
/**
 * Pairs the people of the other database (A) with the people of the current one (B). Same staff_id AND same person (name, date of birth, nation) first;
 * then the same person under another staff_id (e.g. after an import, which gives new people new numbers); finally same staff_id with a matching
 * date of birth or name (a corrected name / nation). Returns idA -> idB.
 */
function pairPeople(a, b, ra, rb) {
    const key = (db, r) => `${(0, binary_1.norm)(db.fullName(Number(r.staff_id)))}|${r.dob ?? ""}|${r.nation1_id ?? ""}`;
    const pairs = new Map(), usedB = new Set();
    const keyA = new Map(), byIdB = new Map(), keyB = new Map();
    for (const r of rb) {
        const id = Number(r.staff_id);
        byIdB.set(id, r);
        keyB.set(id, key(b, r));
    }
    const left = [];
    for (const r of ra) {
        const id = Number(r.staff_id), k = key(a, r);
        keyA.set(id, k);
        if (keyB.get(id) === k) {
            pairs.set(id, id);
            usedB.add(id);
        }
        else
            left.push(r);
    }
    const index = new Map();
    for (const r of rb) {
        const id = Number(r.staff_id);
        if (usedB.has(id))
            continue;
        const k = keyB.get(id);
        const l = index.get(k);
        if (l)
            l.push(id);
        else
            index.set(k, [id]);
    }
    const left2 = [];
    for (const r of left) {
        const id = Number(r.staff_id), l = index.get(keyA.get(id));
        if (l && l.length) {
            const idB = l.shift();
            pairs.set(id, idB);
            usedB.add(idB);
        }
        else
            left2.push(r);
    }
    // a corrected name / nation: same staff_id and the same date of birth or the same name
    const left3 = [];
    for (const r of left2) {
        const id = Number(r.staff_id), rbb = byIdB.get(id);
        if (rbb && !usedB.has(id) && (String(rbb.dob ?? "") === String(r.dob ?? "") && r.dob || (0, binary_1.norm)(b.fullName(id)) === (0, binary_1.norm)(a.fullName(id)))) {
            pairs.set(id, id);
            usedB.add(id);
        }
        else
            left3.push(r);
    }
    // data that was missing in A (no nation / date of birth) is filled in by the import: pair by name alone, in staff_id order
    const byName = new Map();
    for (const r of rb) {
        const id = Number(r.staff_id);
        if (usedB.has(id))
            continue;
        const k = (0, binary_1.norm)(b.fullName(id));
        const l = byName.get(k);
        if (l)
            l.push(id);
        else
            byName.set(k, [id]);
    }
    for (const l of byName.values())
        l.sort((x, y) => x - y);
    for (const r of left3) {
        const id = Number(r.staff_id), l = byName.get((0, binary_1.norm)(a.fullName(id)));
        if (l && l.length) {
            const idB = l.shift();
            pairs.set(id, idB);
            usedB.add(idB);
        }
    }
    return pairs;
}
async function compareDbs(dirA, dirB, kind, outFile) {
    const a = new database_1.Database(dirA), b = new database_1.Database(dirB);
    (0, progress_1.progress)("collect", 0, 0, true);
    const arrA = (0, rows_1.buildRows)(a, kind), arrB = (0, rows_1.buildRows)(b, kind);
    const rowsA = new Map();
    for (const r of arrA)
        rowsA.set(Number(r.staff_id), r);
    const pairs = pairPeople(a, b, arrA, arrB);
    const rev = new Map();
    for (const [ia, ib] of pairs)
        rev.set(ib, ia);
    const out = [];
    let added = 0, removed = 0, changed = 0, same = 0;
    arrB.forEach((rb, i) => {
        if (i % 5000 === 0)
            (0, progress_1.progress)("plan", i, arrB.length);
        const idB = Number(rb.staff_id), idA = rev.get(idB), ra = idA === undefined ? undefined : rowsA.get(idA);
        if (!ra) {
            added++;
            out.push({ staff_id: idB, name: b.fullName(idB), status: "ADDED", changes: 0, details: `${rb.nation1} · ${rb.club}` });
            return;
        }
        const diffs = [];
        for (const k of Object.keys(rb)) {
            if (k === "staff_id" || k.endsWith("_name") || String(ra[k] ?? "") === String(rb[k]))
                continue;
            const sv = String(ra[k] ?? "").trim(); // no data in the other database (blank / -1 / -2 / 0 reputation): nothing that could be brought over
            if (sv === "" || sv === "-1" || sv === "-2" || k.endsWith("_id") || k === "year_of_birth" || (/_rep$|^(ca|pa)$/.test(k) && Number(sv) === 0))
                continue;
            diffs.push(`${k}: ${ra[k] ?? ""} → ${rb[k]}`);
        }
        if (diffs.length) {
            changed++;
            out.push({ staff_id: idA, name: b.fullName(idB), status: "CHANGED", changes: diffs.length, details: diffs.join("; ") });
        }
        else
            same++;
    });
    for (const [id, ra] of rowsA)
        if (!pairs.has(id)) {
            removed++;
            out.push({ staff_id: id, name: a.fullName(id), status: "ONLY IN FIRST", changes: 0, details: `${ra.nation1} · ${ra.club}` });
        }
    let file;
    if (outFile) {
        await (0, tableio_1.writeTable)(outFile, ["staff_id", "name", "status", "changes", "details"], out, ";", "Comparison", { onProgress: (d, t) => (0, progress_1.progress)("write", d, t) });
        file = outFile;
    }
    return { added, removed, changed, same, list: (() => { const cnt = {}; return out.filter(r => (cnt[String(r.status)] = (cnt[String(r.status)] || 0) + 1) <= 5000); })().map(r => ({ id: Number(r.staff_id), name: String(r.name), status: String(r.status), summary: String(r.details).slice(0, 400) })), file };
}
/**
 * Brings selected differences of another database (dirA, same lineage: the same staff_id means the same person) into the current one (dirB):
 *  - ids that exist in both and differ: the values of dirA are written to dirB (only the columns that differ);
 *  - ids that exist only in dirA: the people are added to dirB as new people.
 * Everything goes through the normal import (checks, backup, verification); nothing is written when a check fails.
 */
async function applyCompare(dirA, dirB, kind, ids, fixMode = true, allNew = false, allChanged = false) {
    const a = new database_1.Database(dirA), b = new database_1.Database(dirB);
    const want = new Set(ids);
    const arrA = (0, rows_1.buildRows)(a, kind), arrB = (0, rows_1.buildRows)(b, kind);
    const pairs = pairPeople(a, b, arrA, arrB);
    const rowsB = new Map();
    for (const r of arrB)
        rowsB.set(Number(r.staff_id), r);
    const rowsA = new Map();
    for (const r of arrA) {
        const id = Number(r.staff_id);
        if (want.has(id) || (allNew && !pairs.has(id)) || (allChanged && pairs.has(id)))
            rowsA.set(id, r);
    }
    const upd = [], add = [];
    const cols = new Set(["staff_id"]), colsNew = new Set();
    for (const [id, ra] of rowsA) {
        const idB = pairs.get(id), rb = idB === undefined ? undefined : rowsB.get(idB);
        if (!rb) {
            add.push(ra);
            for (const k of Object.keys(ra))
                if (k !== "staff_id" && !k.endsWith("_name") || ["first_name", "second_name", "common_name"].includes(k))
                    colsNew.add(k);
            continue;
        }
        const o = { staff_id: idB };
        let any = false;
        for (const k of Object.keys(ra)) {
            if (k === "staff_id" || k.endsWith("_name") || String(rb[k] ?? "") === String(ra[k] ?? ""))
                continue;
            const v = ra[k];
            const sv = String(v ?? "").trim();
            // only real data is transferred: blank / 0 / -1 / -2 in the other database mean "no data"
            if (sv === "" || sv === "-1" || sv === "-2")
                continue;
            if (k.endsWith("_id") || k === "year_of_birth")
                continue; // derived from the names / date of birth
            if (/_rep$/.test(k) && Number(sv) === 0)
                continue;
            if (/^(ca|pa)$/.test(k) && Number(sv) === 0)
                continue;
            if (k === "squad_number" && (Number(sv) > 50 || Number(sv) < 0))
                continue;
            if (k === "club" && !b.clubNames.includes(sv))
                continue; // club does not exist in the current database
            if (/^nation\d?$/.test(k) && !b.nations.includes(sv))
                continue;
            o[k] = v;
            cols.add(k);
            any = true;
        }
        if (any)
            upd.push(o);
    }
    const tmp = node_fs_1.default.mkdtempSync(node_path_1.default.join(os.tmpdir(), "cmcmp-"));
    const errors = [], skipped = [];
    let backup = "", updated = 0, created = 0;
    const CLUBF = ["club", "club_id", "club_job", "contract_start", "contract_end", "squad_number"];
    // runs one import; on roster problems (fixMode) the club fields of the people concerned are dropped and it is retried
    let lastSkippedRows = 0;
    const run = async (label, name, rows, colList, opts) => {
        for (let attempt = 0; attempt < 40; attempt++) {
            const f = node_path_1.default.join(tmp, name + attempt + ".csv");
            await (0, tableio_1.writeTable)(f, colList, rows, ";");
            const r = await (0, api_1.importFile)(dirB, kind, f, opts, true);
            if (r.applied) {
                lastSkippedRows = r.rowsSkipped || 0;
                backup = backup || r.backup || "";
                for (const sk of r.skipped || [])
                    skipped.push(label + ": " + sk);
                return true;
            }
            const bad = new Set(), badNames = new Set();
            if (fixMode)
                for (const e of r.errors) {
                    const m = /no free place for (.*?)(?: - the place is taken| \(that job)/.exec(e);
                    if (m)
                        for (const x of m[1].matchAll(/(?:^|\| )(.*?) \[id (\d+)/g)) {
                            bad.add(Number(x[2]));
                            badNames.add(x[1].trim().toLowerCase());
                        }
                }
            const rowName = (x) => (String(x.common_name ?? "").trim() || `${x.first_name ?? ""} ${x.second_name ?? ""}`.trim()).toLowerCase();
            const hit = rows.filter(x => (bad.has(Number(x.staff_id)) || (opts.ignoreStaffId && badNames.has(rowName(x)))) && CLUBF.some(c => String(x[c] ?? "") !== ""));
            if (r.errors.some(e => !/no free place/.test(e)) || !fixMode) {
                errors.push(...r.errors.map(e => label + ": " + e));
                return false;
            }
            if (!hit.length) { // the people concerned could not be identified: last resort, nobody changes club / job in this step
                const any = rows.filter(x => CLUBF.some(c => String(x[c] ?? "") !== ""));
                if (!any.length) {
                    errors.push(...r.errors.map(e => label + ": " + e));
                    return false;
                }
                for (const x of any)
                    for (const c of CLUBF)
                        delete x[c];
                skipped.push(`${label}: club/job were not changed for ${any.length} people (no free places at their clubs)`);
                continue;
            }
            for (const x of hit) {
                for (const c of CLUBF)
                    delete x[c];
                skipped.push(`${label}: ${x.staff_id} - club/job not changed (no free place at the club)`);
            }
        }
        errors.push(label + ": could not resolve the roster problems");
        return false;
    };
    try {
        const base = { matchByName: false, deriveFromValue: false, skipInvalid: fixMode };
        if (upd.length) {
            if (await run("update", "update", upd, [...cols], { ...base, allowCreate: false }))
                updated = upd.length - lastSkippedRows;
        }
        if (add.length && !errors.length) {
            if (await run("new people", "new", add, [...colsNew].filter(c => c !== "staff_id"), { ...base, allowCreate: true, ignoreStaffId: true, autoFix: true }))
                created = add.length - lastSkippedRows;
        }
    }
    finally {
        node_fs_1.default.rmSync(tmp, { recursive: true, force: true });
    }
    return { updated, created, errors, backup, skipped };
}
// ---------------------------------------------------------------- import templates
const BASIC_PLAYER = ["first_name", "second_name", "common_name", "dob", "nation1", "nation2", "club", "club_job", "contract_start", "contract_end", "squad_number", "value", "wage", "caps", "goals",
    "ca", "pa", "home_rep", "current_rep", "world_rep", "gk", "sw", "d", "dm", "m", "am", "st", "wb", "right", "left", "centre", "fr"];
const BASIC_STAFF = ["first_name", "second_name", "common_name", "dob", "nation1", "nation2", "club", "club_job", "contract_start", "contract_end", "wage", "caps", "goals",
    "ca", "pa", "home_rep", "current_rep", "world_rep", "coaching", "coaching_gks", "coaching_technique", "judging_potential", "youngsters", "tactics", "man_handling", "motivating", "physiotherapy"];
const DERIVED = new Set(["staff_id", "year_of_birth", "nation1_id", "nation2_id", "club_id", "club_job_name"]);
const COL_HELP = {
    first_name: ["First name", "text"], second_name: ["Second name (surname)", "text"], common_name: ["Common name (optional, e.g. a nickname the game shows)", "text or empty"],
    dob: ["Date of birth", "DD/MM/YYYY"], nation1: ["First nationality", "name as on the Nations sheet"], nation2: ["Second nationality (optional)", "name as on the Nations sheet or empty"],
    club: ["Club the person belongs to", "name as on the Clubs sheet, or empty for a free agent"], club_job: ["Job at the club", "number, see the Jobs sheet (players: 11)"],
    contract_start: ["Contract start", "DD/MM/YYYY"], contract_end: ["Contract end", "DD/MM/YYYY"], squad_number: ["Squad number", "0 (none) to 50"],
    value: ["Market value", "whole number"], wage: ["Wage per week", "whole number"], caps: ["Int. Caps (international appearances)", "whole number, 0 or more"], goals: ["Int. Goals (international goals)", "whole number, 0 or more"],
    ca: ["Current ability", "1-200"], pa: ["Potential ability", "1-200"], home_rep: ["Home reputation", "1-200"], current_rep: ["Current reputation", "1-200"], world_rep: ["World reputation", "1-200"],
    gk: ["Position rating: goalkeeper", "1-20"], sw: ["Position rating: sweeper", "1-20"], d: ["Position rating: defender", "1-20"], dm: ["Position rating: defensive midfielder", "1-20"],
    m: ["Position rating: midfielder", "1-20"], am: ["Position rating: attacking midfielder", "1-20"], st: ["Position rating: striker", "1-20"], wb: ["Position rating: wing back", "1-20"],
    right: ["Side rating: right", "1-20"], left: ["Side rating: left", "1-20"], centre: ["Side rating: centre", "1-20"], fr: ["Free role rating", "1-20"],
};
/** Writes an empty XLSX template for importing players or staff. `full` = every column, otherwise the basic ones. With a database folder the Nations and Clubs sheets are filled from it. */
async function makeTemplate(file, kind, full, dir, mode = "new") {
    const update = mode === "update";
    const all = (kind === "players" ? S.PLAYER_COLS : S.NONPLAYER_COLS).filter(c => !DERIVED.has(c));
    const basic = (kind === "players" ? BASIC_PLAYER : BASIC_STAFF).filter(c => all.includes(c));
    const cols = [...(update ? ["staff_id"] : []), ...(full ? all : basic)];
    const fields = new Map([...S.PLAYER_FIELDS, ...S.NONPLAYER_FIELDS].map(f => [f.name, f]));
    const help = cols.map(c => {
        const h = COL_HELP[c], f = fields.get(c);
        return { column: c, meaning: h ? h[0] : c.replace(/_/g, " "), allowed: h ? h[1] : f ? `${f.lo} - ${f.hi}` : "number" };
    });
    const sheets = [
        { name: "Notes", cols: ["column", "meaning", "allowed"], rows: update ? [
                { column: "HOW TO USE", meaning: "Correct people who are already in the database. One person per row. The first row holds the column names; do not rename them.", allowed: "" },
                { column: "", meaning: "staff_id is required: the person's number in this database (find it with Export or the Search tab). Fill only the columns you want to change and leave the other cells EMPTY (empty = no change). Delete the columns you do not need.", allowed: "" },
                { column: "", meaning: "In the program: Import tab > choose this file > Preview > Apply. Names can be changed too (first_name, second_name, common_name; they must fit the game's font: Latin letters). Leave a name cell empty to keep the current name.", allowed: "" },
                { column: "", meaning: kind === "players" ? "To move a player to another club fill club (and, if needed, contract dates)." : "Staff: club_job must be a staff job (5 manager, 6 assistant, 7 reserve manager, 8 coach, 9 scout, 10 physio ...). Jobs 12-15 belong to people who are also players.", allowed: "" },
                { column: "staff_id", meaning: "Number of the person in the database", allowed: "whole number, must exist" },
                ...help.filter(h => h.column !== "staff_id"),
            ] : [
                { column: "HOW TO USE", meaning: "Fill the Data sheet (one person per row; the first row holds the column names). Do not rename the columns. Delete columns you do not need.", allowed: "" },
                { column: "", meaning: "In the program: Import tab > choose this file > tick \"Create new people\" (and the auto-repair options) > Preview > Apply.", allowed: "" },
                { column: "", meaning: "No staff_id column is needed for new people: they get new numbers. To change existing people use the update template.", allowed: "" },
                { column: "", meaning: kind === "players" ? "A player needs first name, second name, date of birth and a nationality (or a club, from which the nation is taken)." : "Staff: club_job must be a staff job (5 manager, 6 assistant, 7 reserve manager, 8 coach, 9 scout, 10 physio ...). Jobs 12-15 (player/manager etc.) belong to people who are also players.", allowed: "" },
                { column: "", meaning: "Names must fit the game's font: Latin letters (accents are fine), not Greek letters.", allowed: "" },
                ...(update ? [] : help.map(h => ({ ...h }))),
            ] },
        { name: "Jobs", cols: ["job", "name"], rows: Object.entries(S.JOB_NAMES).map(([j, n]) => ({ job: Number(j), name: n })) },
    ];
    if (dir) {
        const db = new database_1.Database(dir);
        sheets.push({ name: "Nations", cols: ["name"], rows: db.nations.filter(Boolean).sort((a, b) => a.localeCompare(b)).map(n => ({ name: n })) });
        sheets.push({ name: "Clubs", cols: ["club", "nation"], rows: (0, rows_1.buildRows)(db, "clubs").map(r => ({ club: String(r.long_name), nation: String(r.nation ?? "") })).sort((a, b) => a.club.localeCompare(b.club)) });
    }
    await (0, tableio_1.writeTable)(file, cols, [], ";", "Data", { sheets });
    return { columns: cols.length };
}
/** Checks that every person points to the right player / non-player / preference record and that every record points back (the same kind of checks as CMDBSort-style index tools; a record stores its own index in its first 4 bytes). Reads only. */
function checkIndexes(dir) {
    const db = new database_1.Database(dir);
    if (db.problems.length)
        throw new binary_1.CMError("the database is damaged: " + db.problems.join("; "));
    const counts = {}, examples = {};
    const add = (k, msg) => { counts[k] = (counts[k] ?? 0) + 1; (examples[k] ?? (examples[k] = [])).length < 5 && examples[k].push(msg); };
    const L = db.L, buf = db.sbuf;
    const seenPl = new Map(), seenNp = new Map(), seenPf = new Map();
    const ptrs = [
        ["player", L.pl_ptr, db.nPl, seenPl, db.plOff, S.PL_SIZE],
        ["non-player", L.np_ptr, db.nNp, seenNp, db.npOff, S.NP_SIZE],
        ["preferences", L.pf_ptr, db.nPf, seenPf, db.pfOff, S.PREF_SIZE],
    ];
    for (let sid = 0; sid < db.nStaff; sid++) {
        const o = sid * L.size;
        if (buf.readInt32LE(o + S.S_ID) !== sid)
            add("staff id differs from its position", `position ${sid} claims id ${buf.readInt32LE(o + S.S_ID)}`);
        for (const [kind, off, n, seen, base, size] of ptrs) {
            if (off === null)
                continue;
            const p = buf.readInt32LE(o + off);
            if (p < 0) {
                if (kind === "preferences" && db.layout === "v2")
                    add("person without preferences", `staff ${sid} ${db.fullName(sid)}`);
                continue;
            }
            if (p >= n) {
                add(`invalid ${kind} pointer`, `staff ${sid} points to ${p} of ${n}`);
                continue;
            }
            const prev = seen.get(p);
            if (prev !== undefined)
                add(`two people share one ${kind} record`, `staff ${prev} and ${sid} -> ${p}`);
            else
                seen.set(p, sid);
            const claim = buf.readInt32LE(base + p * size);
            if (claim !== p)
                add(`${kind} record has a different own index`, `staff ${sid} -> record ${p} says it is ${claim}`);
        }
    }
    for (const [kind, , n, seen] of ptrs)
        if (n > seen.size && kind !== "preferences")
            add(`orphan ${kind} records`, `${n - seen.size} of ${n} records belong to nobody`);
    return { people: db.nStaff, players: db.nPl, nonplayers: db.nNp, prefs: db.nPf, counts, examples };
}
// ---------------------------------------------------------------- similar names (possible duplicates)
/** Sets of first names that mean the same person (written for this tool; extend with a text file: one set per line, names separated by commas). */
const SYN_FIRST = [
    "alex,alexander,alexandre,alexandr,aleksandr,alexey,aleksey,alexei,alexis,alessandro,alejandro,sandro,sasha",
    "bob,robert,roberto,rob,bobby", "bill,william,guillermo,wilhelm,willy,wilhelmus", "jim,james,jaime,jamie,jimmy,giacomo,jacques,diego,iago",
    "john,jon,johan,johann,joao,juan,jean,giovanni,ivan,ian,sean,jonathan,johnny,hans,jan,yann,evan", "mike,michael,miguel,michel,michele,mikhail,mihail,mikael,mick,micky,michal",
    "peter,pedro,pierre,piero,pietro,petr,pyotr,piotr,pete,per,petter", "paul,paulo,pablo,pavel,paolo,pol,pawel,pal",
    "george,jorge,georg,georges,giorgio,yuri,jurgen,georgi,giorgos,jorgen,geordie", "joe,joseph,jose,josef,giuseppe,joey,josip,jozef,yusuf,youssef,yosef",
    "tom,thomas,tomas,tommaso,tommy,tomasz", "andrew,andre,andres,andrea,andrei,andrey,andy,andrzej,andreas,andrij,andriy", "nick,nicholas,nicolas,nicola,nikolai,nikolay,nico,nikola,niko,nicolai,mykola,nikolaos",
    "chris,christopher,cristopher,kristoffer,christoph,christophe,cristoforo,krzysztof,kristof,christos", "dan,daniel,danny,danilo,dani,daniil", "dave,david,davide,davit,dawid,dewi,davy",
    "frank,francis,francisco,francesco,franck,franz,frances,franco,frank,frantisek,ferenc,fran", "fred,frederick,frederic,federico,friedrich,fredrik,frederik,freddie",
    "henry,henri,enrique,heinrich,hendrik,henrik,enrico,harry,hendrick", "jack,jacob,jacques,jakob,jakub,yakov,jacobus,jacopo,iacov",
    "luke,lucas,luca,lukas,lukasz,luc,luca,lucien", "matt,matthew,mateo,matteo,mathieu,matthias,mathias,matthijs,mattia,matyas,mate,mathew", "martin,marten,martyn,martino,martijn,marty",
    "oliver,olivier,oliviero,oli,olly,oliwer", "philip,phillip,philipp,philippe,felipe,filippo,phil,filip,fillip,pippo", "richard,ricardo,riccardo,rick,ricky,richie,rikard,ryszard",
    "sam,samuel,samuele,sammy,samir", "stephen,steven,stefan,stephan,stefano,esteban,steve,stevie,stjepan,istvan,stepan", "ted,edward,eduardo,edoardo,edouard,eddie,eduard,edvard,eddy,ed,edwin",
    "victor,viktor,vittorio,vincent,vincenzo,vicente,vic,viktar", "walter,walther,gualtiero,walt,valter", "adrian,adriano,adrien,adrianus,adri", "antonio,anthony,anton,antoine,antonis,tony,antun,antonius,toni",
    "carlos,charles,carl,karl,carlo,karel,karol,charlie,carles,carles,kalle,karolis", "christian,cristian,kristian,christiaan,cristiano,kristijan", "dmitri,dmitry,dimitri,dmitriy,dimitar,dimitrios,demetri,dimitry,dmytro",
    "eric,erik,erick,enrico,eirik,erich,erick", "ernest,ernesto,ernst,erno", "gabriel,gabriele,gabor,gabi", "gary,garry,gareth", "gregory,gregor,gregorio,gregoire,grzegorz,grigori,grigory,greg,hryhoriy",
    "hugh,hugo,ugo,hugues", "igor,ihor", "jerome,jeronimo,girolamo,jerzy,hieronymus", "julian,julien,julio,julius,giulio,jules,juliano,yulian", "kevin,kevan", "laurence,lawrence,lorenzo,laurent,lorenz,lars,laurens,lorenc,vavrinec",
    "leo,leon,leonard,leonardo,leonid,leandro,leopold,leonhard,lev,lion", "louis,luis,luigi,ludovic,lewis,ludwig,lajos,lodewijk,aloysius,lou,ludovico", "marc,mark,marco,marcos,marcus,marek,marko,marcel,marcelo,markus,marcin,marius",
    "maurice,mauricio,maurizio,moritz,mauro,morris,moris", "max,maxime,maximilian,massimo,maximiliano,maxim,maksim,maksym,maks", "nathan,nathaniel,natanael", "patrick,patrice,patricio,patrik,patryk,padraig,paddy,patrizio",
    "ray,raymond,raimondo,raymund,ramon,raimund,raul", "rene,renato,renzo,renier,reinier,reynaldo", "roger,rogelio,rodger,rogerio,ruggero,rodrigo", "ron,ronald,ronaldo,rolf,roland,rolando,rowland",
    "sergei,sergey,sergio,serge,serhiy,sergej,sergiy,serhii", "simon,simone,simeon,szymon,semyon,shimon", "terry,terence,terrence,terenzio", "tim,timothy,timothee,timoteo,timo,timofey,timotheus",
    "tobias,toby,tobi,tobiasz", "vladimir,vladimiro,volodymyr,wladimir,vlad,vlado,wlodzimierz,valdemar,waldemar,vladislav,wladyslaw", "wayne,wayn", "yan,yann,jan,jann,yanis,ioannis,giannis,yiannis,yannis,ioan,jani",
    "zoltan,zolt", "abdul,abdel,abd,abdulla,abdullah,abdallah,abdelaziz", "mohamed,mohammed,muhammad,mohammad,mohamad,mehmet,muhamed,mahmoud,mahomed,mohamud,mohd,md", "ahmed,ahmad,achmed,ahmet,akhmed,ahmat",
    "ali,aly,alì,alí,alii", "hassan,hasan,hussein,husein,hossein,husain,hussain,husayn", "ibrahim,abraham,avraham,abraao,ibrahima,brahim,abrahim", "ismail,ismael,ishmael,esmail,ismaila",
    "omar,umar,omer,umer", "said,saeed,sayed,saidou,saïd", "yusuf,youssef,yousef,yosef,joseph,yussuf,youssouf,yousseff",
    "constantin,constantine,konstantin,costantino,kostas,konstantinos,constantino,kostantin,costin,kosta,kostya", "theodore,teodor,theodoros,teodoro,fyodor,feodor,fedor,todor,thodoris,theo", "athanasios,thanasis,athanasius,atanas,tanasis",
    "vasilis,vasileios,basil,vasily,vassili,vasyl,vasile,basilio,wassilios,vasiliy", "panagiotis,panayiotis,panos,panajotis,panagiotes,panayotis", "nikos,nikolaos,nicholas,nicolas",
    "giorgos,georgios,georgi,george,yorgos,jorgos,giorgis", "dimitris,dimitrios,dimitri,demetrios,dimitar,dmitri,dimitrij", "ioannis,giannis,yiannis,yannis,john,jan,ivan,ioan,johannes",
];
const SYN_SECOND = ["bobrovski,bobrovsky,bobrowski", "tchernishev,chernishev,cherniyshev,chernyshev,cernisev", "kovalenko,kovalenco", "petrov,petroff,petrow", "ivanov,ivanoff,ivanow", "mueller,muller,moller,moeller", "schmidt,schmitt,schmid,schmit,smit,smith", "meyer,meier,mayer,maier,mejer", "fischer,fisher,fiser", "schneider,snyder,schneyder", "wagner,wagener,wegner", "koch,kock,kok,cook,cooke", "hoffmann,hofmann,hoffman,hofman", "martinez,martinz,martines", "gonzalez,gonzales,gonzalez", "rodriguez,rodrigues,rodriguez", "fernandez,fernandes,fernandez", "lopez,lopes", "gomez,gomes", "perez,peres,pereira", "sanchez,sanches", "dos santos,santos", "da silva,silva,dasilva", "oliveira,olivera", "ferreira,ferrera", "alvarez,alvares", "mendez,mendes", "jimenez,jimenes,ximenez,gimenez,gimenes", "kuznetsov,kuznetsoff,kouznetsov,kuznecov", "sokolov,sokoloff,sokolow", "popov,popoff,popow", "volkov,volkoff,wolkow,volkow", "morozov,morozoff,morosov", "fedorov,fyodorov,feodorov,fedorow", "mikhailov,mihailov,mikhaylov,mihaylov,michajlov", "nielsen,nilsen,nilssen,nielssen", "andersen,anderson,andersson,anderssen", "hansen,hanssen,hanson,hansson", "jensen,jenssen,jenson,jansson,janssen,jansen,janson", "johansen,johansson,johanssen,johnson,johnsen,jonsson,jonsen", "olsen,olssen,olson,olsson", "pedersen,pedersson,petersen,peterson,petersson,pettersen,petterson", "larsen,larssen,larson,larsson", "karlsen,karlsson,karlson,carlsen,carlsson,carlson", "christensen,kristensen,christiansen,kristiansen,christianssen", "papadopoulos,papadopulos,papadopoylos", "papadakis,papadakes", "dimitriadis,dimitriades", "ioannou,iwannou,yiannou,ioanou", "georgiou,yeoryiou,georgiu", "nikolaou,nicolaou,nikolau", "konstantinou,constantinou,kostantinou"];
function parseSynonyms(text) { return text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith("#")); }
/** Levenshtein distance, or max+1 when it is larger than max */
function lev(a, b, max) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max)
        return max + 1;
    let prev = new Array(lb + 1), cur = new Array(lb + 1);
    for (let j = 0; j <= lb; j++)
        prev[j] = j;
    for (let i = 1; i <= la; i++) {
        cur[0] = i;
        let best = cur[0];
        for (let j = 1; j <= lb; j++) {
            const c = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
            cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
            if (cur[j] < best)
                best = cur[j];
        }
        if (best > max)
            return max + 1;
        [prev, cur] = [cur, prev];
    }
    return prev[lb];
}
/**
 * Possible duplicates with SIMILAR names (kept apart from the exact search): pass 1 first + second name, synonyms allowed (alex = alexander);
 * pass 2 the same common name; pass 3 full names that differ by a few letters (same nation and year of birth within the tolerance).
 * Passes 1 and 2 need a year of birth within the tolerance, or the same club (and by default the same nation). Only reads the database.
 */
async function findSimilarPeople(dir, kind, opt) {
    const tol = Math.max(0, Math.min(10, Math.floor(Number(opt.yobTolerance) || 0)));
    const maxD = Math.max(1, Math.min(2, Math.floor(Number(opt.maxDistance) || 1)));
    const db = new database_1.Database(dir);
    (0, progress_1.progress)("collect", 0, 0, true);
    const canon = (lines) => { const m = new Map(); for (const l of lines) {
        const parts = l.split(",").map(x => (0, binary_1.norm)(x)).filter(Boolean);
        for (const p of parts)
            if (!m.has(p))
                m.set(p, parts[0]);
    } return m; };
    let extra = [];
    if (opt.synonymsFile) {
        try {
            extra = parseSynonyms(node_fs_1.default.readFileSync(opt.synonymsFile, "utf8"));
        }
        catch {
            throw new binary_1.CMError("cannot read the synonyms file " + opt.synonymsFile);
        }
    }
    const cf = canon([...SYN_FIRST, ...extra]), cs = canon([...SYN_SECOND, ...extra]);
    const b = db.sbuf;
    const ps = [];
    for (let s = 0; s < db.nStaff; s++) {
        if (kind === "players" && db.po(s) < 0)
            continue;
        if (kind === "nonplayers" && !db.hasNp(s))
            continue;
        const o = db.so(s);
        ps.push({ id: s, first: (0, binary_1.norm)(db.nameText("first", b.readInt32LE(o + S.S_FIRST))), second: (0, binary_1.norm)(db.nameText("second", b.readInt32LE(o + S.S_SECOND))),
            common: (0, binary_1.norm)(db.nameText("common", b.readInt32LE(o + S.S_COMMON))), yob: b.readInt16LE(o + S.S_YOB), nation: b.readInt32LE(o + S.S_NATION1), club: b.readInt32LE(o + S.S_CLUB), dob: (0, dates_1.dateGet)(b, o + S.S_DOB) });
    }
    // union-find
    const idx = new Map();
    ps.forEach((p, i) => idx.set(p.id, i));
    const par = ps.map((_, i) => i), reasons = ps.map(() => new Set());
    const find = (x) => { while (par[x] !== x) {
        par[x] = par[par[x]];
        x = par[x];
    } return x; };
    const pass = [0, 0, 0];
    const link = (i, j, why, n) => {
        const a = find(i), c = find(j);
        pass[n]++;
        if (a === c) {
            reasons[a].add(why);
            return;
        }
        par[c] = a;
        for (const r of reasons[c])
            reasons[a].add(r);
        reasons[a].add(why);
    };
    const sameNat = opt.sameNation !== false;
    const near = (p, q) => (!sameNat || p.nation === q.nation) && ((p.yob > 0 && q.yob > 0 && Math.abs(p.yob - q.yob) <= tol) || (p.club >= 0 && p.club === q.club));
    const exactSame = (p, q) => p.first === q.first && p.second === q.second && p.dob === q.dob && p.nation === q.nation;
    const buckets = (keyOf, why, n) => {
        const m = new Map();
        ps.forEach((p, i) => { const k = keyOf(p); if (!k)
            return; const a = m.get(k); if (a)
            a.push(i);
        else
            m.set(k, [i]); });
        for (const l of m.values()) {
            if (l.length < 2 || l.length > 400)
                continue;
            for (let x = 0; x < l.length; x++)
                for (let y = x + 1; y < l.length; y++) {
                    const p = ps[l[x]], q = ps[l[y]];
                    if (near(p, q) && !exactSame(p, q))
                        link(l[x], l[y], why, n);
                }
        }
    };
    (0, progress_1.progress)("pass 1", 0, 3, true);
    buckets(p => p.first && p.second ? `${cf.get(p.first) ?? p.first}|${cs.get(p.second) ?? p.second}` : null, "name / synonym", 0);
    (0, progress_1.progress)("pass 2", 1, 3, true);
    buckets(p => p.common ? "c|" + p.common : null, "common name", 1);
    (0, progress_1.progress)("pass 3", 2, 3, true);
    // pass 3: nearly equal full names, same nation, year of birth within the tolerance
    const byNY = new Map();
    ps.forEach((p, i) => { if (p.yob <= 0 || !(p.first || p.second))
        return; const k = p.nation + "|" + p.yob; const a = byNY.get(k); if (a)
        a.push(i);
    else
        byNY.set(k, [i]); });
    const full = ps.map(p => (p.first + " " + p.second).trim());
    for (const [k, l] of byNY) {
        const [nat, yobS] = k.split("|"), yob = Number(yobS);
        for (let d = 0; d <= tol; d++) {
            const other = d === 0 ? l : byNY.get(nat + "|" + (yob + d));
            if (!other)
                continue;
            for (const i of l)
                for (const j of other) {
                    if (d === 0 && j <= i)
                        continue;
                    if (full[i] === full[j] || !full[i] || !full[j])
                        continue;
                    if (lev(full[i], full[j], maxD) <= maxD)
                        link(i, j, `similar name (${maxD === 1 ? "1 letter" : "up to 2 letters"})`, 2);
                }
        }
    }
    const comp = new Map();
    ps.forEach((_, i) => { const r = find(i); const a = comp.get(r); if (a)
        a.push(i);
    else
        comp.set(r, [i]); });
    const groups = [];
    for (const [r, l] of comp) {
        if (l.length < 2)
            continue;
        groups.push({ key: ps[l[0]].first + " " + ps[l[0]].second, reason: [...reasons[r]].join("; "), people: l.sort((x, y) => ps[x].id - ps[y].id).map(i => {
                const id = ps[i].id, o = db.so(id), cl = b.readInt32LE(o + S.S_CLUB);
                return { id, name: db.fullName(id), dob: ps[i].dob, nation: db.nationName(ps[i].nation), club: db.clubName(cl), job: S.JOB_NAMES[b.readInt8(o + S.S_JOB_CLUB)] ?? "", ca: db.po(id) >= 0 && kind === "players" ? ((0, rows_1.staffRow)(db, id, "players").ca ?? "") : "" };
            }) });
    }
    groups.sort((x, y) => x.people[0].name.localeCompare(y.people[0].name));
    const people = groups.reduce((a, g) => a + g.people.length, 0);
    let file;
    if (opt.outFile) {
        const rows = [];
        groups.forEach((g, i) => g.people.forEach(p => rows.push({ group: i + 1, why: g.reason, staff_id: p.id, name: p.name, dob: p.dob, nation1: p.nation, club: p.club, club_job: p.job, ca: p.ca })));
        await (0, tableio_1.writeTable)(opt.outFile, ["group", "why", "staff_id", "name", "dob", "nation1", "club", "club_job", "ca"], rows, ";", "Similar names");
        file = opt.outFile;
    }
    return { groups: groups.length, people, list: groups.slice(0, 20000), file, pass };
}
exports.QUALITY_KEYS = ["no_name", "stray_spaces", "no_nation", "no_dob", "yob_mismatch", "contract_order", "no_contract_end", "ca_above_pa", "no_reputation", "no_position", "squad_over_50", "squad_twice"];
/** Looks for suspicious data (read only). Optionally writes every finding to a table file. */
async function qualityReport(dir, kind, outFile) {
    const db = new database_1.Database(dir);
    (0, progress_1.progress)("collect", 0, 0, true);
    const rows = (0, rows_1.buildRows)(db, kind);
    const found = new Map();
    for (const k of exports.QUALITY_KEYS)
        found.set(k, { key: k, count: 0, examples: [] });
    const out = [], flaggedIds = new Set();
    const add = (key, r, detail = "") => {
        const q = found.get(key);
        q.count++;
        const id = Number(r.staff_id), name = db.fullName(id);
        if (q.examples.length < 3)
            q.examples.push(`${id} ${name}`);
        flaggedIds.add(id);
        if (out.length < 200000)
            out.push({ issue: key, staff_id: id, name, club: String(r.club ?? ""), detail });
    };
    const squads = new Map();
    rows.forEach((r, i) => {
        if (i % 20000 === 0)
            (0, progress_1.progress)("plan", i, rows.length);
        const names = [r.first_name, r.second_name, r.common_name].map(x => String(x ?? ""));
        if (!names.some(x => x.trim()))
            add("no_name", r);
        if (names.some(x => x !== x.trim() || /\s{2,}/.test(x)))
            add("stray_spaces", r, names.map(x => `"${x}"`).join(" "));
        if (Number(r.nation1_id) < 0)
            add("no_nation", r);
        const dob = String(r.dob ?? ""), yob = Number(r.year_of_birth);
        if (!dob)
            add("no_dob", r);
        else if (yob !== Number(dob.slice(0, 4)))
            add("yob_mismatch", r, `dob ${dob}, year_of_birth ${yob}`);
        const cs = String(r.contract_start ?? ""), ce = String(r.contract_end ?? "");
        if (cs && ce && ce < cs)
            add("contract_order", r, `${cs} -> ${ce}`);
        if (kind === "players") {
            if (Number(r.club_id) >= 0 && !ce)
                add("no_contract_end", r);
            if (Number(r.pa) > 0 && Number(r.ca) > Number(r.pa))
                add("ca_above_pa", r, `ca ${r.ca}, pa ${r.pa}`);
            if (Number(r.home_rep) <= 0 && Number(r.current_rep) <= 0 && Number(r.world_rep) <= 0)
                add("no_reputation", r);
            if (Math.max(...["gk", "sw", "d", "dm", "m", "am", "st", "wb"].map(k => Number(r[k]))) < 10)
                add("no_position", r);
            const sq = Number(r.squad_number), cl = Number(r.club_id);
            if (sq > 50)
                add("squad_over_50", r, `squad_number ${sq}`);
            if (sq > 0 && cl >= 0) {
                const k = cl + "|" + sq;
                const a = squads.get(k);
                if (a)
                    a.push(Number(r.staff_id));
                else
                    squads.set(k, [Number(r.staff_id)]);
            }
        }
    });
    if (kind === "players") {
        const byId = new Map();
        for (const r of rows)
            byId.set(Number(r.staff_id), r);
        for (const [k, ids] of squads)
            if (ids.length > 1)
                for (const id of ids)
                    add("squad_twice", byId.get(id), `squad number ${k.split("|")[1]} is used by ${ids.length} players of the club`);
    }
    let file;
    if (outFile) {
        await (0, tableio_1.writeTable)(outFile, ["issue", "staff_id", "name", "club", "detail"], out, ";", "Quality");
        file = outFile;
    }
    return { people: rows.length, issues: [...found.values()].filter(q => q.count > 0), flagged: flaggedIds.size, file };
}
