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
exports.utf8Repair = utf8Repair;
exports.bosmanFolder = bosmanFolder;
exports.edValidate = edValidate;
exports.edGameTarget = edGameTarget;
exports.edValidateFix = edValidateFix;
// Database check with optional fixes (like the official editor's "Validate Database", but grouped, with examples,
// and you choose what gets fixed). Fixes are written together: one backup, then everything is checked again.
const config_1 = require("./config");
const eurocfg_1 = require("./eurocfg");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const binary_1 = require("./binary");
const progress_1 = require("./progress");
const text_1 = require("./text");
const rules_1 = require("./rules");
const gameexe_1 = require("./gameexe");
const onoff_1 = require("./onoff");
const gamekeys_1 = require("./gamekeys");
const keysites_1 = require("./keysites");
const setup_1 = require("./setup");
const database_1 = require("./database");
const rows_1 = require("./rows");
const S = __importStar(require("./schema"));
const fixers_1 = require("./fixers");
const fixers3_1 = require("./fixers3");
const fixers2_1 = require("./fixers2");
const linkcheck_1 = require("./linkcheck");
const loadchecks_1 = require("./loadchecks");
const editor_1 = require("./editor");
const LEVEL = { no_place: "stop", job_records: "warn", no_place_nat: "info", game_keys: "stop", game_keys_new: "warn", game_keys_exe: "info", division_size: "stop", division_size_exe: "warn", setup_stop: "stop", squad_twice: "stop", u21_short: "warn", reserve_short: "warn", div_no_nation: "warn", zone_nations: "stop", zone_nations_exe: "warn", irish_size: "stop",
    setup_warn: "warn", utf8_text: "warn", club_no_nation: "warn", name_index: "warn", name_runs: "warn", dob_range: "warn", derived: "warn", club_same_name: "info", brazil_cup: "warn", euro_cfg: "warn", euro_cfg_names: "stop",
    hist_orphan: "info", hist_year: "info", hist_noclub: "info", duplicates: "info", orphans: "info" };
const MAX_EX = 25;
// The new-game set-up (cm0102.exe 0x535a80, 0x53684b / 0x537c71; CM 01/02 Bosman Edition research
// 2026-10-17-season-date-shifts.md) gives a new date of birth to a player younger than 14 or older than 50, and to other
// staff younger than 29 or older than 75, by their age on the start day of the game. The age is the game's (0x53ab90):
// the years, less one when the day of the year of the birthday is after the start day. The databases keep the dates of a
// game that starts on 14 July 2001 (day 194); Bosman Edition moves the whole database to a later season and keeps every
// age, so the same ages apply to its later seasons. Its rule option players_of_any_age widens them to 10-60 and 16-90.
const AGES = { player: [14, 50], staff: [29, 75] };
const START_DAY = 194;
/** the official editor takes out what is outside 1950-2001: the same distance from another start year */
const badYear = (y) => y < config_1.CONFIG.startYear - 51 || y > config_1.CONFIG.startYear;
function gameAge(day, year) { return config_1.CONFIG.startYear - year - (START_DAY < day ? 1 : 0); }
// ---------------------------------------------------------------- names saved as UTF-8 (3.0.14)
// The game's text is Windows-1252, one byte a letter. Some community databases hold names that another program saved as
// UTF-8, two bytes a letter, so the game shows "JoÃ£o" for João (October 2017: 76 texts). Such a text is valid UTF-8
// with at least one letter of two or more bytes, and every letter of it exists in Windows-1252.
const UTF8 = new TextDecoder("utf-8", { fatal: true });
/** the Windows-1252 bytes of a text that was saved as UTF-8, or null */
function utf8Repair(t) {
    if (!t.some(b => b >= 0xc2 && b <= 0xef))
        return null;
    let u;
    try {
        u = UTF8.decode(t);
    }
    catch {
        return null;
    }
    if (Array.from(u).length === t.length)
        return null;
    try {
        const b = (0, text_1.encodeText)(u, u.length + 1);
        return b.subarray(0, u.length);
    }
    catch {
        return null;
    }
}
const TEXT_FIELDS = [
    { file: "first_names.dat", label: "first name", size: S.NAME_SIZE, fields: [[0, 51]] },
    { file: "second_names.dat", label: "second name", size: S.NAME_SIZE, fields: [[0, 51]] },
    { file: "common_names.dat", label: "common name", size: S.NAME_SIZE, fields: [[0, 51]] },
    { file: "club.dat", label: "club", size: S.CLUB_SIZE, fields: [[S.C_NAME, 51], [S.C_SHORT, 26]] },
    { file: "nat_club.dat", label: "national team", size: S.CLUB_SIZE, fields: [[S.C_NAME, 51], [S.C_SHORT, 26]] },
    { file: "nation.dat", label: "nation", size: S.NATION_SIZE, fields: [[4, 51], [56, 26], [87, 26]] },
];
function textBuf(db, file) {
    return file === "first_names.dat" ? db.names.first : file === "second_names.dat" ? db.names.second : file === "common_names.dat" ? db.names.common
        : file === "club.dat" ? db.cbuf : file === "nat_club.dat" ? db.ncbuf : db.nbuf;
}
/** every text saved as UTF-8; with fix, writes the repaired text into the database (and marks the file) */
function utf8Texts(db, fix) {
    const out = [];
    for (const tf of TEXT_FIELDS) {
        const b = textBuf(db, tf.file);
        for (let i = 0; i + tf.size <= b.length; i += tf.size)
            for (const [o, l] of tf.fields) {
                const raw = b.subarray(i + o, i + o + l), z = raw.indexOf(0), t = raw.subarray(0, z < 0 ? l : z);
                const r = utf8Repair(Buffer.from(t));
                if (!r)
                    continue;
                out.push(`${tf.label}: ${(0, text_1.decodeText)(b, i + o, l)} → ${(0, text_1.decodeText)(r, 0, r.length)}`);
                if (fix) {
                    raw.fill(0);
                    r.copy(raw, 0);
                    db.dirty.add(tf.file);
                }
            }
    }
    return out;
}
/** the same repair for the quoted names of player_setup.cfg, so its lines keep finding the people and clubs */
function utf8Setup(buf) {
    let n = 0;
    const s = buf.toString("latin1").replace(/"[^"\r\n]*"/g, q => {
        const r = utf8Repair(Buffer.from(q.slice(1, -1), "latin1"));
        if (!r)
            return q;
        n++;
        return `"${r.toString("latin1")}"`;
    });
    return { buf: n ? Buffer.from(s, "latin1") : buf, n };
}
function bosmanFolder(dir) {
    let d = path.resolve(dir);
    for (let i = 0; i < 5; i++) {
        const f = path.join(d, "schema.json");
        try {
            if (fs.statSync(f).isFile() && fs.readFileSync(f, "utf8").slice(0, 4000).includes("schema_version"))
                return d;
        }
        catch { /* not here */ }
        const up = path.dirname(d);
        if (up === d)
            break;
        d = up;
    }
    return null;
}
function resolveTarget(dir, target) { return target === "bosman" || (target === "auto" && bosmanFolder(dir)) ? "bosman" : "original"; }
function collect(dir, target = "auto") {
    const game = resolveTarget(dir, target);
    const T0 = Date.now(), step = (n, what) => { (0, progress_1.progress)("check", n, 6, true); (0, progress_1.trace)(`check: ${what} at ${Date.now() - T0} ms`); };
    step(0, "start");
    const db = new database_1.Database(dir);
    step(1, "database read");
    const name = (s) => { try {
        return db.fullName(s) || `staff ${s}`;
    }
    catch {
        return `staff ${s}`;
    } };
    const checks = [];
    const add = (id, title, items, fix, info, level) => checks.push({ id, title, count: items.length, examples: items.slice(0, MAX_EX), items, fix, info, level: level ?? LEVEL[id] ?? "info" });
    // links to records that do not exist or do not fit
    let box = false;
    for (const c of (0, linkcheck_1.linkChecks)(db)) {
        const t = linkcheck_1.LINK_TEXTS[c.id], items = c.shifts ? c.shifts.map(linkcheck_1.shiftText) : c.findings.map(linkcheck_1.findingText), fixable = c.findings.some(f => f.fixable);
        add(c.id, t.title, items, fixable ? t.fix : null, t.info, t.level);
        Object.assign(checks[checks.length - 1], { links: c.findings, sideEffects: t.sideEffects, ...(c.shifts ? { shifts: c.shifts } : {}) });
        if (c.id === "links_box" && c.findings.length)
            box = true;
    }
    if (box)
        return { db, checks }; // the checks below follow these links
    // career history
    if ((0, editor_1.hasHistory)(db)) {
        const h = (0, editor_1.readHistory)(dir);
        const orphan = h.filter(r => r.staff < 0 || r.staff >= db.nStaff);
        add("hist_orphan", "Career history lines that belong to nobody", orphan.map(r => `${r.year} ${db.clubName(r.club) || "-"} (staff ${r.staff})`), "Remove them", "Lines whose person does not exist. The game never shows them.");
        const year = h.filter(r => r.staff >= 0 && r.staff < db.nStaff && badYear(r.year));
        add("hist_year", `Career history lines with a year before ${config_1.CONFIG.startYear - 51} or from ${config_1.CONFIG.startYear + 1} on`, year.map(r => `${name(r.staff)}: ${r.year} ${db.clubName(r.club) || "-"}`), "Remove them", "The official editor removes these when validating.");
        const noclub = h.filter(r => r.staff >= 0 && r.staff < db.nStaff && !badYear(r.year) && (r.club < 0 || !db.clubName(r.club)));
        add("hist_noclub", "Career history lines without a club", noclub.map(r => `${name(r.staff)}: ${r.year}`), "Remove them", "A season with no club, or with a club that is not in the database.");
    }
    step(2, "career history");
    // people and their records / places
    const jobRec = [], dobBad = [], dupMap = new Map();
    for (let s = 0; s < db.nStaff; s++) {
        const o = db.so(s), job = db.sbuf.readInt8(o + S.S_JOB_CLUB), pl = db.po(s) >= 0, np = db.hasNp(s);
        if ((job >= 11 && job <= 15 && !pl) || (job >= 12 && job <= 15 && !np))
            jobRec.push(`${name(s)}: ${editor_1.ALL_JOBS[job] ?? job} without ${!pl ? "player" : "staff"} data`);
        const r = (0, rows_1.staffRow)(db, s, "staff"), dob = String(r.dob);
        if (dob) {
            const a = gameAge(db.sbuf.readInt16LE(o + S.S_DOB), db.sbuf.readInt16LE(o + S.S_DOB + 2));
            const bad = (pl && (a < AGES.player[0] || a > AGES.player[1])) || (!pl && np && (a < AGES.staff[0] || a > AGES.staff[1]));
            if (bad)
                dobBad.push(`${name(s)} (${pl ? "player" : "staff"}, ${a}): ${dob.split("-").reverse().join("/")}`);
            const k = name(s).toLowerCase() + "|" + dob;
            if (!dupMap.has(k))
                dupMap.set(k, []);
            dupMap.get(k).push(s);
        }
    }
    add("job_records", "People whose job needs data they do not have", jobRec, "Give them the missing player / staff data", "E.g. a Player without player data: the game then makes up its own (random date of birth, attributes). The fix adds the data (attributes start at 10).");
    add("dob_range", "Dates of birth the game will change", dobBad, "Give them the nearest age the game accepts", "At a new game the game gives a new, random date of birth to a player younger than 14 or older than 50 and to other staff younger than 29 or older than 75 (their age on the first day, shown in brackets). This holds for the later seasons of CM 01/02 Bosman Edition too: it moves the whole database and keeps every age. With its rule option players_of_any_age, players of 10 to 60 and staff of 16 to 90 keep their dates. Change them in the editor if they matter.");
    const dups = [...dupMap.values()].filter(v => v.length > 1);
    add("duplicates", "Possible duplicates (same name and date of birth)", dups.map(v => `${name(v[0])}: staff_id ${v.join(", ")}`), null, "Look at them and delete the extra one if it is the same person.");
    const mem = db.members(), noPlace = [], noPlaceNat = [];
    for (const [c, m] of mem) {
        const jobOf = new Map(m);
        for (const s of database_1.Database.buildRoster(m).failed)
            if ((jobOf.get(s) ?? 0) >= 1 && (jobOf.get(s) ?? 0) <= 15)
                (c < db.nDom ? noPlace : noPlaceNat).push(`${db.clubName(c)}: ${name(s)} (${editor_1.ALL_JOBS[jobOf.get(s) ?? -1] ?? jobOf.get(s)})`);
    }
    add("no_place", "People with a club job but no place at the club", noPlace, "Make them plain players, or let them leave the club", "The club's places for that job are full (5 coaches, 7 scouts, 3 physios, 1 manager...). The game can stop with an error. Free a place or change their job / club.");
    add("no_place_nat", "National teams with more staff than places", noPlaceNat, null, "The SI database already has some of these and the game plays with them; the extra people are simply not used by the national team.");
    step(3, "people and club places");
    // counters and lists the game reads
    const names = [];
    for (const p of (0, editor_1.nameIndexProblems)(db))
        names.push(`${p.kind} names: index.dat ${p.index}, file ${p.file} - ${p.used} people use the names past ${p.index}`);
    add("name_index", "Names the game does not read (index.dat count too small)", names, "Correct the counts", "Players with those names do not show up in the game.");
    const KIND = { first: "first names", second: "second names", common: "common names" };
    add("name_runs", "Nations whose new players would get foreign names", ["first", "second", "common"].flatMap(k => db.splitNames(k).sort((a, b) => b.total - a.total)
        .map(p => `${db.nations[p.nation]}: ${p.total} ${KIND[k]}, the game uses only ${p.used}`)), "Put the names of each nation together", "The game gives the new players of a nation the names that stand together in the name tables, and it keeps only the last group of each nation. When a tool added a name of the nation at the end of the table, only that one is left, and with 10 or fewer first names or 100 or fewer second names the game takes names of other nations. CM Database Tool up to 6.6 and CM Database Builder up to 2.6 did this too. The fix keeps the big group of each nation and takes the nation off the loose rows. Nobody's name changes. Fault found by maxevans60 (CM 01/02 Bosman Edition).");
    const d = db.derivedProblems();
    add("derived", "Club lists and counters that do not match the people", [
        ...(d.rosters ? [`${d.rosters} clubs whose list of people differs`] : []), ...(d.names ? [`${d.names} name usage counters`] : []), ...(d.nations ? [`${d.nations} nation counters`] : [])
    ], "Recount them", "The club lists (who has which place), how many people use each name, and the clubs / people per nation, worked out again from the people. The SI database already has some of these.");
    const o = (0, editor_1.orphanRecords)(db);
    add("orphans", "Player / staff data that belongs to nobody", [...(o.players ? [`${o.players} player records`] : []), ...(o.nonplayers ? [`${o.nonplayers} staff records`] : [])], null, "Probably left by another tool. The editor leaves them alone.");
    step(4, "counters and lists");
    // what the game itself looks for at its start (found in cm0102.exe)
    const recNames = (f, size) => { const b = db.extra.get(f) ?? readOpt(dir, f); const out = []; if (b)
        for (let i = 0; i + size <= b.length; i += size)
            out.push((0, text_1.decodeText)(b, i + 4, 51)); return out; };
    // the exe that comes with the database (in its folder or the folder above): a changed exe looks for other names
    // (with several exes, the names of each are put together: a key that one of them looks for counts)
    const exes = (0, gameexe_1.gameExesNear)(dir), ownExes = exes.filter(e => !e.original), exeNames = ownExes.map(e => path.basename(e.file)).join(", ");
    let exeSlots = null;
    if (ownExes.length && !exes.some(e => e.original)) {
        const per = ownExes.map(e => (0, gameexe_1.exeKeyNames)(e, gamekeys_1.KEY_SLOTS, keysites_1.KEY_SITES)).filter((x) => x !== null);
        if (per.length)
            exeSlots = gamekeys_1.KEY_SLOTS.map((_, i) => [...new Set(per.flatMap(p => p[i]))]);
    }
    const g = (0, rules_1.gameRuleProblems)(db, { nation: db.nations, comp: [...db.comps, ...recNames("nation_comp.dat", S.COMP_SIZE)], club: db.clubNames,
        award: recNames("staff_comp.dat", 101), colour: recNames("colour.dat", 58), continent: recNames("continent.dat", 198) }, exeSlots);
    add("game_keys_exe", `Names of the original cm0102.exe that ${exeNames || "the exe beside this database"} does not look for`, g.notInExe, null, `This database comes with its own game exe (${exeNames}). That exe no longer holds these names, so it does not look for them and the database needs none of them. Only the original cm0102.exe 3.9.68 and Bosman Edition would miss them.`);
    // A database with the new names of CM0102Patcher "Update names" (Holland -> Netherlands, German First Division ->
    // German Bundesliga ...; the March 2018 update and later) is made for a cm0102.exe that the patcher changed to look
    // for those names. Its keys are then no reason to stop: only the original cm0102.exe (and Bosman Edition, which
    // reads its names) would miss them. The patcher always renames Holland, so that is the sign.
    const lowNations = new Set(db.nations.map(n => n.trim().toLowerCase()));
    const newNames = !lowNations.has("holland") && lowNations.has("netherlands");
    add(newNames ? "game_keys_new" : "game_keys", newNames ? "Names of the original cm0102.exe that this database renamed" : "Names the game looks for but cannot find", g.missing, null, newNames
        ? "This database uses the new names of CM0102Patcher (\"Update names\"), e.g. Netherlands instead of Holland. Play it with a cm0102.exe patched by CM0102Patcher with \"Update names\": that exe looks for the new names, and these are fine. The original cm0102.exe 3.9.68 and Bosman Edition look for the old names and show \"Unable to find the ... index\" for each."
        : "At every start the game looks up some nations, competitions, clubs, awards and colours by their long name. When one is missing it stops with \"Unable to find the ... index\". Give the record its old name back (see the change log or a backup).");
    // the 17 names that the game's code (not its load) finds records by (Bosman Edition schema, needed_names "code")
    const haveNames = { nation: db.nations, comp: [...db.comps, ...recNames("nation_comp.dat", S.COMP_SIZE)], club: db.clubNames, award: recNames("staff_comp.dat", 101), colour: recNames("colour.dat", 58), continent: recNames("continent.dat", 198) };
    add("game_code_names", "Names the game's code looks for (no box at the start)", (0, rules_1.codeNameProblems)(haveNames), null, "17 records that the game's code finds by their long name (Godoy Cruz, Elgin City, Peterhead, C.P. Mérida, the four Northern Irish Groups, the Turkish writers' cup, two Belgian awards, five colours). The game starts without them and shows no box, but the code that uses them can fail, and Bosman Edition refuses a delete or rename of such a record. Many community databases lack some of them.");
    // a switch of the Big On-Off Switch that closes the game
    const brazil = db.nations.findIndex(n => config_1.CONFIG.originalName("nation", n.trim()).toLowerCase() === "brazil");
    add("brazil_cup", "Game exes that close when Brazil is chosen", ownExes.filter(e => (0, onoff_1.brazilCupClosed)(e.bytes, (0, gameexe_1.placeOf)(e.bytes), brazil)).map(e => `${path.basename(e.file)}: the Brazilian Champions Cup is switched off and Brazil can be chosen for a new game`), null, "The exe beside this database has the Brazilian Champions Cup switched off (Big On-Off Switch). When Brazil is one of the leagues of a new game, the game fills that cup without looking if it is there, and closes at once with no message (played in the game). Do not choose Brazil with this exe. The cure is a new exe: in Adapt To CM0102 leave Brazil on, or switch it off with \"Also Hide The Switched-Off Leagues\" ticked, so that it cannot be chosen.");
    const ownExe = exeSlots !== null;
    add(ownExe ? "division_size_exe" : "division_size", "Divisions with fewer clubs than the game needs", g.short, "Move in free clubs of the same nation", ownExe
        ? `Some leagues of the original cm0102.exe 3.9.68 are made for a fixed number of clubs. This database comes with its own exe (${exeNames}), which can have other league sizes, so this is only a warning: if a new game stops with an error, move clubs into the division.` :
        "Some leagues are made for a fixed number of clubs (Greek National A Division 14, English Premier Division 20...). A new game stops with an error when the division has fewer. Move clubs into it.");
    // what else stops the game, from its code (faults F001/F002, F117, F118 of the CM 01/02 Bosman Edition register)
    const twice = [], noNation = [], seen = new Map();
    for (let c = 0; c < db.nDom; c++) {
        const m = mem.get(c) ?? [];
        if (m.length && db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_NATION) < 0)
            noNation.push(`${db.clubNames[c]}: ${m.map(([x]) => name(x)).slice(0, 5).join(", ")}${m.length > 5 ? ` (+${m.length - 5})` : ""}`);
        seen.set(db.clubNames[c], (seen.get(db.clubNames[c]) ?? 0) + 1);
    }
    for (const t of (0, fixers_1.squadTwice)(db))
        twice.push(`${db.clubName(t.club)}: ${t.ids.map(name).join(", ")}`);
    add("squad_twice", "Players twice in one club's squad", twice, "Keep one place each", "A player in two squad places of the same club (or national team) stops the game when the club picks its team (match_man.cpp 1225). The original game's own code puts a person into a squad without looking whether he is there (0x4cbd20, 0x53bd10, 0x7a6f10; Rust rewrite DEFEITOS_DO_ORIGINAL), and a loan to the club's own B side does the same. The fix keeps the first place of each player and closes up the list; a player who is in the squad list of a club that is not his is put right by \"Club lists and counters\".");
    add("club_no_nation", "People at clubs without a nation", noNation, "Give the club a nation", "The game takes everybody out of a club that has no nation when it loads the database, so they start the game without a club. Give the club a nation or move them.");
    add("club_same_name", "Clubs with the same name", [...seen].filter(([, n]) => n > 1).map(([k, n]) => `${k} (${n})`), null, "The game finds clubs by name in player_setup.cfg and for its own key clubs, and then takes the first. The SI database already has some of these.");
    add("utf8_text", "Names saved as UTF-8 (the game shows \"JoÃ£o\")", utf8Texts(db, false), "Repair them", "The game reads one byte a letter (Windows-1252). These names were saved by another program as UTF-8, two bytes a letter, so the game shows them wrong (JoÃ£o for João). The repair writes them the way the game reads them, and the same names in player_setup.cfg too, so its lines still find the people and clubs.");
    // Fixers (3.0.19): sides that cannot be filled up when the game needs them (match_eng 612 / 652, virtual_staff 195)
    const u21 = (0, fixers_1.u21Problems)(db);
    add("u21_short", `Nations whose under-21 side lacks players (born ${(0, fixers_1.u21FirstYear)()} or later)`, u21.map(p => `${p.name}: ${p.u21} players born ${(0, fixers_1.u21FirstYear)()}+ (${p.staff} people)`), "Add young players", `The under-21 side of a nation picks players of the nation born in the year 21 before the game year (${(0, fixers_1.u21FirstYear)()}) or later. The game makes up virtual players for a side with fewer than ${fixers_1.FILL_TO}, except for a nation with more than ${fixers_1.NO_VIRTUAL_ABOVE} people (0x90dd5d): such a side stays short, and a match with fewer than 11 who can play stops with "virtual_staff..cpp 195", "match_eng..cpp 612" or "match_eng..cpp 652". The SI database has some of these nations (a game rarely plays them); a start year moved without moving the dates (CM Start Year "only" mode) makes it every big nation. The fix adds young players (born 1981-1985, ability 40-60) to clubs of the nation, up to ${fixers_1.FILL_TO}, with the nation's own names; they are made up, so check them in Players.`);
    const rs = (0, fixers_1.reserveShortProblems)(db);
    add("reserve_short", "Clubs with a reserve side and fewer than 11 players in their list", rs.map(p => `${p.name} (${p.reserve}): ${p.players} players`), `Fill the lists up to ${fixers_1.FILL_TO}`, `A reserve match needs 11 players who can play, at most 3 of them over 21 (Bosman Edition faults F009, F010: "match_eng..cpp 612 / 652"). The game tops up an AI club with virtual players, so this matters mostly for the club you manage and for Bosman Edition games that run many seasons. A club with an empty list is not listed (the game makes up all its players). The fix adds young players of the club's nation up to ${fixers_1.FILL_TO}.`);
    const dn = (0, fixers_1.divNoNationProblems)(db, dir);
    add("div_no_nation", "Clubs in a division that have no nation", dn.map(p => `${p.name} (${p.division})${p.players ? `, ${p.players} people` : ""}${p.nation >= 0 ? ` → ${db.nations[p.nation]}` : " (its division has no nation either)"}`), "Give them the nation of their division (or of most of their people)", "The game takes everybody out of a club with no nation at the load, and it cannot top the club up with virtual players (0x90db33), so a fixture with it can stop with \"virtual_staff..cpp 195\" (Bosman Edition faults F084, F085). The fix gives the club the nation of its division (club competition record, offset 93).");
    // 4.1: limits read from the Rust port of cm0102.exe (nations per continent for the qualifiers, Irish league sizes)
    const zp = (0, fixers3_1.zoneProblems)(db, dir);
    add(ownExe ? "zone_nations_exe" : "zone_nations", "Continents with fewer nations than the qualifiers need", zp, "Give the nations without a continent their continent back", "The World Cup and European Championship qualifiers collect the nations of a continent and stop with an error box when there are too few (Africa 50, Asia 44, Oceania 10 without New Caledonia and Papua New Guinea, Europe 51; North and Central America 25 Caribbean + 10 others): wc_african_cup..cpp 85 and the like. Old databases keep some nations as empty rows with no continent (Angola, Eritrea... in 1970/71). The fix gives the ones the clean CM0102 database knows their continent and the fields that go with it. Read from the code of the Rust port of cm0102.exe, not tried in the game by us." + (ownExe ? ` This database comes with its own exe (${exeNames}), which can count differently, so this is only a warning.` : ""));
    add("irish_size", "Irish leagues with a size the game cannot build", (0, fixers3_1.irishProblems)(db), null, "The Irish Premier Division is built only with 10 or 12 clubs and the Irish First Division only with 9 to 12 (ire_prm, ire_first in the Rust port). Move clubs between the divisions. Read from code, not tried in the game by us.");
    // euro.cfg: the European competitions' set-up, read by the game from the Data folder. Every database ships its own
    // (1984/85 stops at "Initialising game data" without the right one). Bosman Edition keeps one in its game Data folder.
    add("euro_cfg", "No euro.cfg in the database folder", game === "bosman" || fs.existsSync(path.join(dir, "euro.cfg")) ? [] : ["euro.cfg is missing next to index.dat"], null, "Each database comes with its own euro.cfg (the set-up of the European competitions), which goes into the game's Data folder with the database. Without it, or with the euro.cfg of another database, a new game can stop at \"Initialising game data\" (seen on the 1984/85 database). Copy the euro.cfg of THIS database next to its .dat files. Some older databases are meant to be played without one, so this is only a warning.");
    // euro.cfg headers the game cannot find: it loops forever at the start with no message (eurocfg.ts)
    {
        const cfg = db.extra.get("euro.cfg") ?? readOpt(dir, "euro.cfg"), bad = [];
        if (cfg) {
            const r = (0, eurocfg_1.filterEuroCfg)(cfg.toString("latin1"), (0, eurocfg_1.euroNations)(db.nbuf, db.cbuf, i => db.nations[i] ?? ""));
            for (const d of r.dropped)
                bad.push(`${d.header}: ${d.why}`);
        }
        add("euro_cfg_names", "euro.cfg headers the game cannot find", bad, "Remove those headers", "At the start the game reads euro.cfg: for each *Nation header it takes the first European nation whose name is in the line. A header with no such nation, or with a nation that has no clubs, makes it read the next line (a club) as a header and loop forever at the start, with no message (\"stuck at Player initialisation\"; uefa_seeding.rs of the Rust port). The fix removes those headers and the club lists under them (only the order of the clubs in the European cups changes). Read from code and seen in the game on a database with renamed nations.");
    }
    // 6.1: the load checks of the guide (loadchecks.ts, shared with the Database Builder)
    for (const c of (0, loadchecks_1.loadChecks)(db, dir, { ownExe, exeNames, renamedKeys: g.renamed }))
        add(c.id, c.title, c.items, c.fix, c.info, c.level);
    step(5, "names the game looks for, clubs");
    const sf = (0, setup_1.readSetup)(dir, db.extra.get(setup_1.SETUP_FILE) ?? undefined);
    if (sf) {
        const { items } = (0, setup_1.setupItems)(db, sf);
        const line = (it, lv) => `line ${it.line + 1}: ${it.kind === "loan" ? "loan" : "future transfer"} ${[it.common, `${it.first} ${it.last}`.trim()].filter(Boolean).join(" / ")} → ${it.to} — ${it.problems.filter(p => p.level === lv).map(p => p.text).join("; ")}`;
        add("setup_stop", game === "bosman" ? "Loans that stop the original game (Bosman Edition skips them)" : "Loans that stop the game", items.filter(i => i.problems.some(p => p.level === "stop")).map(i => line(i, "stop")), "Remove those lines", (game === "bosman" ? "This database is in a CM 01/02 Bosman Edition folder, and Bosman Edition skips these lines itself, so they do not stop it - they are information. The original cm0102.exe and its patched versions would stop. " : "") + "LOAN lines of player_setup.cfg that the game signs when a new game starts: a loan to the player's own club (he is twice in its squad: match_man.cpp 1225 when the club picks its team), to a club without a nation, or of someone who is not a player (he ends up with a contract and no club: Database.cpp 17353 later). Found by CM 01/02 Bosman Edition (faults F117, F118), which skips such lines itself since 0.8.x; the original cm0102.exe and its patched versions do not. Lines the game skips anyway are only warnings.", game === "bosman" ? "info" : "stop");
        add("setup_warn", "Loans / future transfers the game skips or gives to someone else", items.filter(i => i.problems.length && !i.problems.some(p => p.level === "stop")).map(i => line(i, "warn")), (0, fixers2_1.skippedSetupLines)(db, dir).size ? "Remove the lines the game skips, name the club on the others" : null, "Fix them in “Loans & transfers”. The fix removes the lines that the game skips anyway (nobody found, unknown club, wrong dates): they do nothing. Lines that the game obeys in another way than meant (two people with the name, a name that fits many) stay for you to look at.");
    }
    step(6, "loans and transfers");
    return { db, checks };
}
function readOpt(dir, f) { const p = path.join(dir, f); return fs.existsSync(p) ? fs.readFileSync(p) : null; }
function edValidate(dir, target = "auto") { return collect(dir, target).checks; }
/** which game folder the database sits in: "bosman" when a Bosman Edition game folder is found above it */
function edGameTarget(dir) { const f = bosmanFolder(dir); return { bosman: !!f, folder: f ?? "" }; }
function edValidateFix(dir, ids, target = "auto") {
    {
        const j = (0, database_1.readJournal)(dir);
        if (j)
            throw new binary_1.CMError(`an earlier write to this database was interrupted - restore the backup ${j.backup} first`);
    }
    const want = new Set(ids);
    const db = new database_1.Database(dir);
    if (db.problems.length)
        throw new binary_1.CMError("the database is damaged: " + db.problems.join("; "));
    const done = {};
    if ([...want].some(id => id.startsWith("links_"))) {
        done.links = (0, linkcheck_1.fixLinks)(db, want);
        if (want.has("links_two_clubs"))
            db.resetMembers();
    }
    if ((0, editor_1.hasHistory)(db) && (want.has("hist_orphan") || want.has("hist_year") || want.has("hist_noclub"))) {
        const h = (0, editor_1.readHistory)(dir), ok = (r) => {
            const exists = r.staff >= 0 && r.staff < db.nStaff;
            if (!exists)
                return !want.has("hist_orphan");
            if (badYear(r.year))
                return !want.has("hist_year");
            if (r.club < 0 || !db.clubName(r.club))
                return !want.has("hist_noclub");
            return true;
        };
        const keep = h.filter(ok);
        done.history = h.length - keep.length;
        if (done.history) {
            const b = (0, editor_1.encodeHistory)(keep);
            db.extra.set(editor_1.HIST_FILE, b);
            db.setIndex(editor_1.HIST_TID, b.length / 17, 0);
        }
    }
    if (want.has("job_records")) {
        let n = 0;
        for (let s = 0; s < db.nStaff; s++) {
            const job = db.sbuf.readInt8(db.so(s) + S.S_JOB_CLUB);
            if (job >= 11 && job <= 15 && db.po(s) < 0) {
                (0, editor_1.addRecord)(db, "pl", s);
                n++;
            }
            if (job >= 12 && job <= 15 && !db.hasNp(s)) {
                (0, editor_1.addRecord)(db, "np", s);
                n++;
            }
        }
        if (n) {
            db.dirty.add("staff.dat");
            db.resetMembers();
        }
        done.records = n;
    }
    if (want.has("squad_twice")) {
        done.squads = (0, fixers_1.dedupeSquads)(db);
    }
    if (want.has("div_no_nation")) {
        const r = (0, fixers_1.fixDivNoNation)(db, dir);
        done.nations = r.fixed;
        if (!want.has("club_no_nation")) {
            const r2 = (0, fixers2_1.fixClubNation)(db, dir);
            done.nations += r2.fixed;
        }
    }
    if (want.has("club_no_nation")) {
        const r = (0, fixers2_1.fixClubNation)(db, dir);
        done.club_nations = r.fixed;
        if (r.left)
            done.club_nations_left = r.left;
    }
    if (want.has("no_place")) {
        const r = (0, fixers2_1.fixNoPlace)(db);
        done.demoted = r.demoted;
        done.released = r.released;
    }
    if (want.has("dob_range")) {
        done.birth_dates = (0, fixers2_1.fixDobRange)(db);
    }
    if (want.has("setup_warn")) {
        done.setup_skipped = (0, fixers2_1.fixSetupSkipped)(db, dir);
    }
    if (want.has("derived") || want.has("squad_twice") || want.has("div_no_nation") || want.has("club_no_nation") || want.has("no_place")) {
        const r = db.repairDerived();
        done.recounted = r.rosters + r.names + r.nations;
    }
    if (want.has("division_size") || want.has("division_size_exe")) {
        const r = (0, fixers3_1.fixShortDivisions)(db, dir);
        done.divisions_filled = r.filled;
        if (r.left)
            done.clubs_still_missing = r.left;
    }
    if (want.has("zone_nations") || want.has("zone_nations_exe")) {
        const r = (0, fixers3_1.fixZones)(db, dir);
        done.nations_activated = r.activated;
    }
    if (want.has("euro_cfg_names")) {
        const cfg = db.extra.get("euro.cfg") ?? readOpt(dir, "euro.cfg");
        if (cfg) {
            const r = (0, eurocfg_1.filterEuroCfg)(cfg.toString("latin1"), (0, eurocfg_1.euroNations)(db.nbuf, db.cbuf, i => db.nations[i] ?? ""));
            if (r.dropped.length) {
                db.extra.set("euro.cfg", Buffer.from(r.text, "latin1"));
                done.euro_cfg_headers = r.dropped.length;
            }
        }
    }
    if (want.has("hist_key")) {
        done.history_rows = (0, loadchecks_1.fixHistoryWinners)(db, "hist_key").added;
    }
    if (want.has("hist_more")) {
        done.history_rows = (done.history_rows ?? 0) + (0, loadchecks_1.fixHistoryWinners)(db, "hist_more").added;
    }
    if (want.has("eng_rep")) {
        done.english_reputation = (0, loadchecks_1.fixEnglishRep)(db);
    }
    if (want.has("coach_slots") && !want.has("derived")) {
        const r = db.repairDerived();
        done.recounted = r.rosters + r.names + r.nations;
    }
    if (want.has("u21_short")) {
        const r = (0, fixers_1.fixU21)(db);
        done.youths_u21 = r.added;
    }
    if (want.has("reserve_short")) {
        const r = (0, fixers_1.fixReserveShort)(db);
        done.youths_reserve = r.added;
    }
    if (want.has("setup_stop")) {
        const sf = (0, setup_1.readSetup)(dir, db.extra.get(setup_1.SETUP_FILE) ?? undefined);
        if (sf) {
            const bad = new Set((0, setup_1.setupItems)(db, sf).items.filter(i => i.problems.some(p => p.level === "stop")).map(i => i.line));
            if (bad.size) {
                db.extra.set(setup_1.SETUP_FILE, (0, setup_1.encodeSetup)({ ...sf, lines: sf.lines.filter((_, i) => !bad.has(i)) }));
                done.setup = bad.size;
            }
        }
    }
    if (want.has("utf8_text")) {
        done.texts = utf8Texts(db, true).length;
        const sb = db.extra.get(setup_1.SETUP_FILE) ?? readOpt(dir, setup_1.SETUP_FILE);
        if (sb) {
            const r = utf8Setup(sb);
            if (r.n) {
                db.extra.set(setup_1.SETUP_FILE, r.buf);
                done.setupTexts = r.n;
            }
        }
    }
    if (want.has("name_runs")) {
        done.name_runs = db.repairNames();
    }
    // name_index: save() writes the right name counts every time
    (0, progress_1.trace)(`fix: ${[...want].join(", ")}: changes made, saving`);
    const backup = db.save() ?? "";
    (0, progress_1.trace)("fix: saved, checking again");
    const after = collect(dir, target).checks;
    (0, progress_1.trace)("fix: done");
    for (const id of want) {
        const c = after.find(x => x.id === id);
        if (c && ["u21_short", "reserve_short", "division_size", "division_size_exe", "zone_nations", "zone_nations_exe", "euro_cfg_names", "div_no_nation", "club_no_nation", "no_place", "setup_warn", "dob_range", "hist_key", "hist_more", "eng_rep", "coach_slots", "links_kept", "links_awards"].includes(id)) {
            if (c.count)
                done[id + "_left"] = c.count;
            continue;
        }
        if (c && c.fix && c.count)
            throw new binary_1.CMError(`verification failed: "${c.title}" still has ${c.count} - restore the backup ${backup}!`);
    }
    return { backup, done, checks: after };
}
