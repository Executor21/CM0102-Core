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
exports.GAME_START = exports.SETUP_FILE = void 0;
exports.readSetup = readSetup;
exports.encodeSetup = encodeSetup;
exports.findByNames = findByNames;
exports.setupItems = setupItems;
exports.edSetupList = edSetupList;
exports.edSetupSave = edSetupSave;
// player_setup.cfg: the loans, future transfers, injuries and retirements the game applies when a new game starts.
// What the game does with a line was read in cm0102.exe 3.9.68 (player_setup_apply_line 0x7a3a10) with the help of the
// CM 01/02 Bosman Edition source (src/recomp_rt/win/player_setup.c, original_faults.c, docs/faults):
//   "LOAN" "First" "Common" "Last" "Club" "Loan club" d m yyyy d m yyyy
//   "FUTURE_TRANSFER" "First" "Common" "Last" "Club" "New club" d m yyyy fee wages contract_years
// - the person is found by staff_find_by_names 0x7a50f0: a name is compared (case matters, first 25 letters) only when
//   the line gives it and the person has it; with a club, only people of that club; without a club the FIRST person of
//   the whole table with those names, whatever his job (fault F118: a coach of the same name gets the loan).
// - years must be 1980..2010 or the line is skipped (0x7a4f97, 0x7a4cac).
// - a loan is signed only when its start is on or before the game date and its end on or after it (add_config_loan 0x8bf400).
// - a loan to the player's own club puts him twice in one squad: match_man..cpp 1225 (fault F117).
// - a loan to a club with no nation leaves him with a contract and no club: Database..cpp 17353 (fault F118).
// - a future transfer to a club that is not in the database shows "Player config (CFG_FUTURE_TRANSFER) - '...' not found".
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const binary_1 = require("./binary");
const database_1 = require("./database");
const text_1 = require("./text");
const S = __importStar(require("./schema"));
exports.SETUP_FILE = "player_setup.cfg";
/** a new game of the original starts on 14 July 2001 (create_game, game date {194, 2001}) */
exports.GAME_START = { y: 2001, m: 7, d: 14 };
function readSetup(dir, buf) {
    const p = path.join(dir, exports.SETUP_FILE);
    const b = buf ?? (fs.existsSync(p) ? fs.readFileSync(p) : null);
    if (!b)
        return null;
    const text = (0, text_1.decodeText)(b, 0, b.length), eol = text.includes("\r\n") ? "\r\n" : "\n";
    const lines = text.split(/\r?\n/), entries = [];
    lines.forEach((raw, i) => {
        const t = raw.trim();
        if (!t.startsWith('"'))
            return;
        const strs = [];
        let rest = t;
        const re = /^"([^"]*)"\s*/;
        for (let m = re.exec(rest); m; m = re.exec(rest)) {
            strs.push(m[1]);
            rest = rest.slice(m[0].length);
        }
        entries.push({ line: i, type: strs[0] ?? "", strs: strs.slice(1), nums: rest.split(/\s+/).filter(Boolean), raw });
    });
    return { lines, eol, entries };
}
function encodeSetup(f) {
    const text = f.lines.join(f.eol);
    // one buffer for the whole file: a buffer per character (900,000 of them for a large file) made the program
    // stop for minutes on Windows at the next large read, when the memory of all those small buffers was reclaimed
    const n = Array.from(text).length;
    return (0, text_1.encodeText)(text, n + 1).subarray(0, n);
}
function personIndex(db) {
    const o = { first: [], second: [], common: [], club: [], player: [] };
    for (let s = 0; s < db.nStaff; s++) {
        const so = db.so(s), b = db.sbuf;
        const nm = (k, off) => { const id = b.readInt32LE(so + off); return id < 0 ? null : db.nameText(k, id); };
        o.first.push(nm("first", S.S_FIRST));
        o.second.push(nm("second", S.S_SECOND));
        o.common.push(nm("common", S.S_COMMON));
        o.club.push(b.readInt32LE(so + S.S_CLUB));
        o.player.push(db.po(s) >= 0);
    }
    return o;
}
const eq25 = (a, b) => a.slice(0, 25) === b.slice(0, 25);
/** every person the game could take for these names (in table order: the game takes the first) */
function findByNames(db, ix, first, common, last, club) {
    if (!first && !common && !last)
        return [];
    const cid = club ? clubIdExact(db, club, ix) : -1;
    if (club && cid < 0)
        return [];
    // the people that can match: those of the club, or those of the given name (or without that name) that are fewest
    let cand;
    if (club) {
        if (!ix.byClub) {
            ix.byClub = new Map();
            ix.club.forEach((c, s) => { const l = ix.byClub.get(c); if (l)
                l.push(s);
            else
                ix.byClub.set(c, [s]); });
        }
        cand = ix.byClub.get(cid) ?? [];
    }
    else {
        if (!ix.byName) {
            const mk = (arr) => {
                const key = new Map(), none = [];
                arr.forEach((v, s) => { if (v === null) {
                    none.push(s);
                    return;
                } const k = v.slice(0, 25), l = key.get(k); if (l)
                    l.push(s);
                else
                    key.set(k, [s]); });
                return { key, none };
            };
            ix.byName = { first: mk(ix.first), second: mk(ix.second), common: mk(ix.common) };
        }
        let best = null;
        for (const [k, v] of [["first", first], ["common", common], ["second", last]]) {
            if (!v)
                continue;
            const b = ix.byName[k], hit = b.key.get(v.slice(0, 25)) ?? [];
            if (!best || hit.length + b.none.length < best.length)
                best = b.none.length ? [...hit, ...b.none].sort((x, y) => x - y) : hit;
        }
        cand = best ?? [];
    }
    const out = [];
    for (const s of cand) {
        if (club && ix.club[s] !== cid)
            continue;
        if (first && ix.first[s] !== null && !eq25(first, ix.first[s]))
            continue;
        if (common && ix.common[s] !== null && !eq25(common, ix.common[s]))
            continue;
        if (last && ix.second[s] !== null && !eq25(last, ix.second[s]))
            continue;
        out.push(s);
    }
    return out;
}
/** the game compares club names exactly (case included) and takes the first club of that name */
function clubIdExact(db, name, ix) {
    if (!ix)
        return db.clubNames.findIndex(n => n.slice(0, 51) === name);
    if (!ix.clubId) {
        ix.clubId = new Map();
        db.clubNames.forEach((n, i) => { const k = n.slice(0, 51); if (!ix.clubId.has(k))
            ix.clubId.set(k, i); });
    }
    return ix.clubId.get(name) ?? -1;
}
const dmy = (d, m, y) => `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
const dnum = (d, m, y) => y * 10000 + m * 100 + d;
const START = dnum(exports.GAME_START.d, exports.GAME_START.m, exports.GAME_START.y);
function setupItems(db, f) {
    const ix = personIndex(db), items = [], others = {};
    for (const e of f.entries) {
        const kind = e.type === "LOAN" ? "loan" : e.type === "FUTURE_TRANSFER" ? "future" : null;
        if (!kind) {
            others[e.type] = (others[e.type] ?? 0) + 1;
            continue;
        }
        const [first = "", common = "", last = "", club = "", to = ""] = e.strs, n = e.nums;
        const it = { line: e.line, kind, first, common, last, club, to, start: "", end: "", fee: "", wages: "", years: "", staff_id: null, person: "", problems: [] };
        const P = (level, text) => it.problems.push({ level, text });
        const num = (i) => Number.parseInt(n[i] ?? "", 10); // the game reads them with sscanf, so "2002\"" is 2002
        // dates
        if (kind === "loan") {
            it.start = n.length >= 3 ? dmy(String(num(0)), String(num(1)), String(num(2))) : "";
            it.end = n.length >= 6 ? dmy(String(num(3)), String(num(4)), String(num(5))) : "";
            if (n.length < 6 || [0, 1, 2, 3, 4, 5].some(i => !Number.isInteger(num(i))))
                P("warn", "the line needs a start and an end date - the game skips it");
            else {
                if ([num(2), num(5)].some(y => y < 1980 || y > 2010))
                    P("warn", "years must be 1980-2010 - the game skips the line");
                const a = dnum(num(0), num(1), num(2)), b = dnum(num(3), num(4), num(5));
                if (b < a)
                    P("warn", "the loan ends before it starts");
                else if (a > START || b < START)
                    P("warn", "the game signs a loan only when it is running on the start day of a new game (14/07/2001) - this one is skipped");
            }
        }
        else {
            it.start = n.length >= 3 ? dmy(String(num(0)), String(num(1)), String(num(2))) : "";
            it.fee = n[3] ?? "";
            it.wages = n[4] ?? "";
            it.years = n[5] ?? "";
            if (n.length < 6 || [0, 1, 2, 3, 4, 5].some(i => !Number.isInteger(num(i))))
                P("warn", "the line needs a date, a fee, wages and contract years - the game skips it");
            else {
                if (num(2) < 1980 || num(2) > 2010)
                    P("warn", "the year must be 1980-2010 - the game skips the line");
                if (dnum(num(0), num(1), num(2)) <= START)
                    P("warn", "the date is not after the start of the game (14/07/2001)");
            }
        }
        // the person
        const found = findByNames(db, ix, first, common, last, club);
        const shown = [common, first && last ? `${first} ${last}` : first || last].filter(Boolean).join(" / ");
        if (!found.length)
            P("warn", `the game finds nobody called ${shown || "(no name)"}${club ? ` at ${club}` : ""} - the line does nothing`);
        else {
            const s = found[0];
            it.staff_id = s;
            it.person = db.fullName(s);
            if (!ix.player[s])
                P("stop", `the game takes ${db.fullName(s)} (staff_id ${s}), who is not a player${club ? "" : " (no club on the line, so the first person with that name)"} - he loses his club in the game (Database.cpp 17353)`);
            else {
                const exact = (x) => (!first || eq25(first, ix.first[x] ?? "")) && (!common || eq25(common, ix.common[x] ?? "")) && (!last || eq25(last, ix.second[x] ?? ""));
                const meant = found.find(exact);
                if (!exact(s))
                    P("warn", `the game takes ${db.fullName(s)} (staff_id ${s}), who has no ${ix.first[s] === null ? "first" : ix.second[s] === null ? "last" : "common"} name, so every name fits him - not ${meant !== undefined ? `${db.fullName(meant)} (staff_id ${meant})` : "the player you mean"}. Put the club of the player on the line`);
                else if (found.filter(exact).length > 1 && !club)
                    P("warn", `${found.filter(exact).length} people are called ${shown} - the game takes the first (staff_id ${s}). Put his club on the line`);
            }
        }
        // the clubs
        if (club && clubIdExact(db, club, ix) < 0)
            P("warn", `club "${club}" is not in the database`);
        const toId = to ? clubIdExact(db, to, ix) : -1;
        if (!to)
            P("warn", kind === "loan" ? "no loan club" : "no new club");
        else if (toId < 0)
            P(kind === "future" ? "stop" : "warn", `club "${to}" is not in the database${kind === "future" ? " - the game shows an error box" : " - the line does nothing"}`);
        else {
            if (it.staff_id !== null && ix.club[it.staff_id] === toId)
                P("stop", kind === "loan" ? `${it.person} is already at ${to} - a loan to his own club puts him twice in its squad (match_man.cpp 1225)` : `${it.person} is already at ${to}`);
            if (kind === "loan" && db.cbuf.readInt32LE(toId * S.CLUB_SIZE + S.C_NATION) < 0)
                P("stop", `${to} has no nation - the loaned player is left without a club (Database.cpp 17353)`);
        }
        // What is known to stop the game comes from LOAN lines that the game signs (CM 01/02 Bosman Edition fault register
        // F117, F118: a loan to the player's own club, of a non-player, or to a club with no nation). A line that the game
        // skips (dates, years, nobody found, unknown club) does nothing, and no stop is known for FUTURE_TRANSFER lines
        // other than an unknown club: those stay warnings.
        const skipped = it.problems.some(p => p.level === "warn" && /skips|skipped|does nothing|needs a start|needs a date/.test(p.text));
        for (const p of it.problems)
            if (p.level === "stop" && (skipped || (kind === "future" && !/not in the database/.test(p.text)))) {
                p.level = "warn";
                if (skipped)
                    p.text += " (the game skips this line anyway)";
                else
                    p.text = p.text.replace(/ \(Database\.cpp 17353\)$/, "") + " (not known to stop the game for a future transfer)";
            }
        items.push(it);
    }
    return { items, others };
}
// ---------------------------------------------------------------- reading and writing from the editor
function noJournal(dir) { const j = (0, database_1.readJournal)(dir); if (j)
    throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`); }
function edSetupList(dir) {
    const db = new database_1.Database(dir), f = readSetup(dir);
    if (!f)
        return { exists: false, items: [], others: {} };
    return { exists: true, ...setupItems(db, f) };
}
const q = (s) => `"${s.replace(/"/g, "")}"`;
function parseDmy(s, what) {
    const m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(String(s ?? "").trim());
    if (!m)
        throw new binary_1.CMError(`${what}: write the date as DD/MM/YYYY`);
    const d = +m[1], mo = +m[2], y = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate())
        throw new binary_1.CMError(`${what}: not a real date`);
    if (y < 1980 || y > 2010)
        throw new binary_1.CMError(`${what}: the game reads only the years 1980-2010`);
    return [d, mo, y];
}
/** builds the text of one line; the names and club are taken from the database so the game finds the right person */
function buildLine(db, inp, ix = personIndex(db)) {
    if (!(Number.isInteger(inp.staff_id) && inp.staff_id >= 0 && inp.staff_id < db.nStaff))
        throw new binary_1.CMError("choose a player");
    const s = inp.staff_id, so = db.so(s), b = db.sbuf;
    if (db.po(s) < 0)
        throw new binary_1.CMError(`${db.fullName(s)} is not a player`);
    let first = db.nameText("first", b.readInt32LE(so + S.S_FIRST)), last = db.nameText("second", b.readInt32LE(so + S.S_SECOND)), common = db.nameText("common", b.readInt32LE(so + S.S_COMMON));
    const own = b.readInt32LE(so + S.S_CLUB), club = own >= 0 && own < db.nDom ? db.clubNames[own] : "";
    if (!club)
        throw new binary_1.CMError(`${db.fullName(s)} has no club - only a player of a club can be loaned or sold`);
    // The game takes the FIRST person of the club whose names fit the line, and a name the line gives is compared only
    // when the person has that name. When someone earlier in the table fits too (e.g. a coach of the same club with the
    // same names), fill a name that our player does not have (so it fits him whatever it says) and that the other has.
    const takes = (f, c, l) => findByNames(db, ix, f, c, l, club)[0];
    if (takes(first, common, last) !== s) {
        const mine = { first: ix.first[s], common: ix.common[s], second: ix.second[s] };
        const words = [...new Set([db.fullName(s), last, first, common].filter(w => w && w.trim()))];
        let done = false;
        for (const k of ["common", "first", "second"]) {
            if (done || mine[k] !== null)
                continue;
            for (const w of words) {
                const f = k === "first" ? w : first, c = k === "common" ? w : common, l = k === "second" ? w : last;
                if (takes(f, c, l) === s) {
                    first = f;
                    common = c;
                    last = l;
                    done = true;
                    break;
                }
            }
        }
        // Nobody in the SI databases lacks a common name (those without one point to the empty name), so a common name on
        // the line leaves out everyone whose common name differs. With the user's consent the player gets his own full
        // name as common name: the game shows him exactly as before, and the line then finds only him.
        if (!done && inp.giveCommon && !common) {
            const full = `${first} ${last}`.trim();
            if (full && full.length <= 50) {
                const idx = db.getName("common", full, b.readInt32LE(so + S.S_NATION1));
                const old = b.readInt32LE(so + S.S_COMMON);
                b.writeInt32LE(idx, so + S.S_COMMON);
                ix.common[s] = full;
                if (takes(first, full, last) === s) {
                    common = full;
                    done = true;
                    db.dirty.add("staff.dat");
                }
                else {
                    b.writeInt32LE(old, so + S.S_COMMON);
                    ix.common[s] = old < 0 ? null : db.nameText("common", old);
                }
            }
        }
        if (!done) {
            const other = takes(first, common, last);
            throw new binary_1.CMError(`the game would take ${other !== undefined ? `${db.fullName(other)} (staff_id ${other})` : "somebody else"} instead of ${db.fullName(s)} (staff_id ${s}): same names at ${club}, and no name tells them apart. Change a name of one of them in the editor first, or delete the line${!common && !inp.giveCommon ? " (or let the tool give him his full name as common name)" : ""}`);
        }
    }
    const to = String(inp.to ?? "").trim(), toId = clubIdExact(db, to);
    if (toId < 0)
        throw new binary_1.CMError(`club "${to}" is not in the database`);
    if (toId === own)
        throw new binary_1.CMError(`${db.fullName(s)} is already at ${to}`);
    const [d1, m1, y1] = parseDmy(inp.start, inp.kind === "loan" ? "start" : "date");
    if (inp.kind === "loan") {
        if (db.cbuf.readInt32LE(toId * S.CLUB_SIZE + S.C_NATION) < 0)
            throw new binary_1.CMError(`${to} has no nation - a loan there stops the game (Database.cpp 17353)`);
        const [d2, m2, y2] = parseDmy(inp.end ?? "", "end");
        if (dnum(d2, m2, y2) < dnum(d1, m1, y1))
            throw new binary_1.CMError("the loan ends before it starts");
        return `${q("LOAN")} ${q(first)} ${q(common)} ${q(last)} ${q(club)} ${q(to)} ${String(d1).padStart(2, "0")} ${String(m1).padStart(2, "0")} ${y1} ${String(d2).padStart(2, "0")} ${String(m2).padStart(2, "0")} ${y2}`;
    }
    const int = (v, what, lo, hi) => { const n = Number(String(v ?? "").trim()); if (!Number.isInteger(n) || n < lo || n > hi)
        throw new binary_1.CMError(`${what} must be a whole number ${lo}-${hi}`); return n; };
    const fee = int(inp.fee, "the fee (-1 = the game decides)", -1, 2147483647), wages = int(inp.wages, "the wages (-1 = the game decides)", -1, 2147483647), years = int(inp.years, "the contract years", 1, 10);
    return `${q("FUTURE_TRANSFER")} ${q(first)} ${q(common)} ${q(last)} ${q(club)} ${q(to)} ${String(d1).padStart(2, "0")} ${String(m1).padStart(2, "0")} ${y1} ${fee} ${wages} ${years}`;
}
/** adds (line = null) or replaces a LOAN / FUTURE_TRANSFER line, or deletes lines; one backup */
function edSetupSave(dir, changes) {
    noJournal(dir);
    const db = new database_1.Database(dir);
    if (db.problems.length)
        throw new binary_1.CMError("the database is damaged: " + db.problems.join("; "));
    const f = readSetup(dir) ?? { lines: [], eol: "\r\n", entries: [] };
    const byLine = new Map(f.entries.map(e => [e.line, e]));
    const errors = [], drop = new Set(), add = [], ix = personIndex(db);
    changes.forEach((c, i) => {
        try {
            if (c.line !== null) {
                const e = byLine.get(c.line);
                if (!e || (e.type !== "LOAN" && e.type !== "FUTURE_TRANSFER"))
                    throw new binary_1.CMError(`line ${c.line + 1} is not a loan or future transfer`);
                if (c.input)
                    f.lines[c.line] = buildLine(db, c.input, ix);
                else
                    drop.add(c.line);
            }
            else if (c.input)
                add.push(buildLine(db, c.input, ix));
        }
        catch (e) {
            errors.push(changes.length > 1 ? `#${i + 1}: ${e.message}` : e.message);
        }
    });
    if (errors.length)
        return { ok: false, errors, backup: "" };
    let lines = f.lines.filter((_, i) => !drop.has(i));
    if (add.length) {
        // new lines go after the last loan / future transfer line (or at the end)
        let at = -1;
        lines.forEach((l, i) => { if (/^\s*"(LOAN|FUTURE_TRANSFER)"/.test(l))
            at = i; });
        while (lines.length && lines[lines.length - 1] === "" && at < 0)
            lines.pop();
        if (at < 0)
            lines.push(...add);
        else
            lines.splice(at + 1, 0, ...add);
    }
    const buf = encodeSetup({ lines, eol: f.eol, entries: [] });
    db.extra.set(exports.SETUP_FILE, buf);
    const backup = db.save() ?? "";
    if (!fs.readFileSync(path.join(dir, exports.SETUP_FILE)).equals(buf))
        throw new binary_1.CMError(`verification failed - restore the backup ${backup}!`);
    return { ok: true, errors: [], backup, added: add.length, removed: drop.size };
}
