"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GAME_NAMES = exports.GAME_RULES = void 0;
exports.seasonText = seasonText;
exports.knownDatabase = knownDatabase;
exports.profileDatabase = profileDatabase;
exports.saveGameKind = saveGameKind;
const exe_1 = require("./exe");
const names_1 = require("./names");
const knownDatabases_1 = require("./data/knownDatabases");
exports.GAME_RULES = {
    original: { needsOriginalExe: false, ownStartYear: false, startYears: [2001, 2001], badLoanLinesStop: true, formatFile: false, bosmanSaves: false, schemaInGame: false },
    bosman: { needsOriginalExe: true, ownStartYear: true, startYears: [2001, 2099], badLoanLinesStop: false, formatFile: true, bosmanSaves: true, schemaInGame: true },
};
exports.GAME_NAMES = { original: "Championship Manager 01/02", bosman: "CM 01/02 Bosman Edition" };
/** "2017/18" for 2017 */
function seasonText(year) { return `${year}/${String((year + 1) % 100).padStart(2, "0")}`; }
/** The database that Bosman Edition knows by these SHA-256 (club.dat, staff.dat), or null */
function knownDatabase(clubSha256, staffSha256) {
    const c = clubSha256.toLowerCase(), s = staffSha256.toLowerCase();
    const k = knownDatabases_1.KNOWN_DATABASES.find((x) => x[5] === c && x[7] === s);
    return k ? { name: k[0], style: k[1], season: k[2], role: k[3] } : null;
}
function verdict(notes) {
    const status = notes.some((n) => n.level === "no") ? "no" : notes.some((n) => n.level === "warn") ? "warn" : "ok";
    return { status, notes };
}
function namesList(r, max = 5) {
    const names = r.missing.slice(0, max).map((m) => m.lookedFor[0] ?? m.entry.key);
    return names.join(", ") + (r.missing.length > max ? ` and ${r.missing.length - max} more` : "");
}
/** The latest year of the competition history (comp_history), or null */
function latestHistoryYear(db) {
    try {
        const t = db.table("comp_history");
        if (!t.hasField("year"))
            return null;
        let max = -1;
        for (let r = 0; r < t.length; r++) {
            const y = t.get(r, "year");
            if (y > max && y < 2200)
                max = y;
        }
        return max > 1800 ? max : null;
    }
    catch {
        return null;
    }
}
/** The profile of a database (see the top of this file). `facts` come from the disk (./node databaseProfile). */
function profileDatabase(db, schema, facts = {}) {
    const folder = facts.folder ?? null;
    const problems = [...db.problems.map((p) => p.message), ...db.check().map((p) => `${p.file}: ${p.message}`)];
    const known = facts.clubSha256 && facts.staffSha256 ? knownDatabase(facts.clubSha256, facts.staffSha256) : null;
    const name = facts.name ?? (folder ? folder.split(/[\\/]/).filter(Boolean).pop() : known?.name ?? "database");
    const counts = {};
    for (const t of ["staff", "player", "non_player", "club", "nation", "club_comp", "staff_comp", "official", "stadium", "city"]) {
        try {
            counts[t] = db.table(t).length;
        }
        catch { /* the database has no such table */ }
    }
    // the exe that comes with it: the first build of 3.9.68 (changed or original), else the first exe
    const exes = (facts.exes ?? []).map((e) => ({ file: e.file, bytes: e.bytes, info: (0, exe_1.exeInfo)(e.bytes) }));
    const own = exes.find((e) => e.info.kind === "changed") ?? exes.find((e) => e.info.kind === "original") ?? exes[0] ?? null;
    const markerYear = facts.marker?.dataYear;
    const exeYear = own?.info.startYear ?? null;
    const dataYear = typeof markerYear === "number" ? markerYear : exeYear !== null && exeYear < 2001 ? exeYear : 2001;
    let season;
    if (known?.season)
        season = { year: known.season, text: seasonText(known.season), source: "bosman" };
    else if (typeof facts.marker?.exeYear === "number")
        season = { year: facts.marker.exeYear, text: seasonText(facts.marker.exeYear), source: "marker" };
    else if (exeYear !== null)
        season = { year: exeYear, text: seasonText(exeYear), source: "exe" };
    else
        season = { year: dataYear, text: seasonText(dataYear), source: "data" };
    const fl = (facts.files ?? []).map((f) => f.toLowerCase());
    const extras = {
        playerSetup: fl.includes("player_setup.cfg"), formats: fl.includes("formats.tsv"), euroCfg: fl.includes("euro.cfg"),
        languageFiles: (facts.files ?? []).filter((f) => /\.lng$/i.test(f)),
    };
    // a save's reserve competitions are not in a database; every row counts
    const original = (0, names_1.checkNeededNames)(db, schema);
    let ownNames = null;
    if (own && own.info.kind === "changed") {
        const exeNames = (0, exe_1.exeNeededNames)(own.bytes, (0, names_1.neededNames)(schema));
        if (exeNames)
            ownNames = (0, names_1.checkNeededNames)(db, schema, { exeNames });
    }
    // ---- the original game (with the untouched cm0102.exe, or the database's own exe) ----
    const o = [];
    const hist = latestHistoryYear(db);
    if (original.missing.length) {
        if (ownNames && !ownNames.missing.length)
            o.push({ code: "own_exe", level: "warn", text: `plays only with its own exe (${baseName(own.file)}): the original cm0102.exe looks for ${original.missing.length} names this database does not have (${namesList(original)})` });
        else if (ownNames)
            // CM0102Patcher's "Update names" moves texts and code, so the names such an exe looks for cannot all be read
            o.push({ code: "own_exe_names", level: "warn", text: `plays only with its own exe (${baseName(own.file)}): the original cm0102.exe looks for ${original.missing.length} names this database does not have (${namesList(original)}); ${ownNames.missing.length} of them could not be found in the changed exe either, so this cannot be confirmed` });
        else
            o.push({ code: "names", level: "no", text: `the load stops with "index.cpp 5809": no record named ${namesList(original)}` });
    }
    else if (own && own.info.kind === "changed") {
        o.push({ code: "own_exe", level: "warn", text: `comes with its own exe (${baseName(own.file)}, start year ${own.info.startYear}); the original cm0102.exe starts it in 2001` });
    }
    if (own && own.info.kind === "other")
        o.push({ code: "own_exe_other", level: "warn", text: `comes with an exe that is not a build of cm0102.exe 3.9.68 (${baseName(own.file)}): the checks here are for cm0102.exe` });
    if (!own || own.info.kind !== "changed") {
        if (season.year !== 2001 && season.source !== "data")
            o.push({ code: "start_year", level: "warn", text: `a database of ${season.text}: the original starts every game in 2001/02, so dates and ages are those of 2001 unless the exe's start year is changed (CM Start Year)` });
    }
    if (dataYear !== 2001 && (!own || own.info.startYear !== dataYear))
        o.push({ code: "data_year", level: "no", text: `its dates are written for ${dataYear}; with an exe that starts in another year the ages are wrong` });
    if (extras.formats)
        o.push({ code: "formats_ignored", level: "ok", text: "formats.tsv is read only by Bosman Edition" });
    // ---- Bosman Edition ----
    const b = [];
    if (original.missing.length)
        b.push({ code: "names", level: "no", text: `the load stops with "index.cpp 5809" (Bosman runs the untouched cm0102.exe): no record named ${namesList(original)}` });
    if (dataYear < 2001)
        b.push({ code: "season", level: "no", text: `a database of ${seasonText(dataYear)}: Bosman starts seasons from 2001/02 on, and the dates of this data are for ${dataYear}` });
    else if (dataYear !== 2001)
        b.push({ code: "data_year", level: "no", text: `its dates are written for ${dataYear}; Bosman expects the 2001 dates of the SI data and moves them itself` });
    else if (own && own.info.kind === "changed")
        b.push({ code: "own_exe_unused", level: "warn", text: `its own exe (${baseName(own.file)}) is not used: Bosman runs its own cm0102.exe; choose the season ${season.text} on Setup Game (Custom)` });
    if (known)
        b.push({ code: "known", level: "ok", text: `Bosman knows it as "${known.name}" (${known.season ? seasonText(known.season) : "no season"})` });
    return {
        name, folder, known, season, dataYear, historyTo: hist, staffForm: db.staffForm, counts,
        exe: own ? { file: own.file, info: own.info } : null,
        extras, names: { original, ownExe: ownNames }, games: { original: verdict(o), bosman: verdict(b) }, problems,
    };
}
function baseName(p) { return p.split(/[\\/]/).pop() ?? p; }
/** Which game wrote a save */
function saveGameKind(s) { return s.isBosman ? "bosman" : "original"; }
