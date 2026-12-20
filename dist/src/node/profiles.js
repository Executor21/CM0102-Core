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
exports.BOSMAN_LAUNCHER = void 0;
exports.bosmanUserFolder = bosmanUserFolder;
exports.detectGame = detectGame;
exports.findDatabases = findDatabases;
exports.gameExesNear = gameExesNear;
exports.databaseProfile = databaseProfile;
/*
 * Game and database profiles from the disk (Node / Electron main process). See ../profiles.ts.
 *
 *   const game = detectGame("C:/Games/CM 01-02 Bosman Edition");     // kind, version, exe, schema, databases
 *   for (const d of game.databases) console.log(d.label, databaseProfile(d.path, game.schema).games.bosman.status);
 *   findDatabases("D:/CM Databases");                                    // every folder with an index.dat
 */
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const crypto_1 = require("crypto");
const exe_1 = require("../exe");
const profiles_1 = require("../profiles");
const io_1 = require("./io");
exports.BOSMAN_LAUNCHER = "CM 01-02 Bosman Edition.exe";
const NOT_GAME = /^(cm0102patcher.*|uninst.*|uninstall|ip|langtool|cm 01-02 bosman edition|setup|cm0102ed.*|piced|piccfg)\.exe$/i;
function ci(dir, name) {
    try {
        const n = fs.readdirSync(dir).find((x) => x.toLowerCase() === name.toLowerCase());
        return n ? path.join(dir, n) : null;
    }
    catch {
        return null;
    }
}
const isDir = (p) => { try {
    return !!p && fs.statSync(p).isDirectory();
}
catch {
    return false;
} };
const isDb = (p) => !!p && isDir(p) && !!ci(p, "index.dat");
function u8(b) { return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); }
/** %APPDATA%\cm0102 (Bosman's user folder), or null when there is no APPDATA (not Windows) */
function bosmanUserFolder() {
    const base = process.env.APPDATA ?? (process.platform === "win32" ? path.join(os.homedir(), "AppData", "Roaming") : null);
    return base ? path.join(base, "cm0102") : null;
}
/** An option of Bosman's settings.txt ("name = value" lines), or null */
function bosmanOption(userFolder, name) {
    try {
        for (const line of fs.readFileSync(path.join(userFolder, "settings.txt"), "latin1").split(/\r?\n/)) {
            const m = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
            if (m && m[1].toLowerCase() === name)
                return m[2].replace(/^"(.*)"$/, "$1");
        }
    }
    catch { /* no settings */ }
    return null;
}
/**
 * The game of a folder: the install folder of either game, Bosman's game/ folder, or the path of an exe in them.
 * Returns null when the folder holds neither game. `userFolder` overrides Bosman's %APPDATA%\cm0102 (tests).
 */
function detectGame(where, opts = {}) {
    let dir = where;
    try {
        if (fs.statSync(dir).isFile())
            dir = path.dirname(dir);
    }
    catch {
        return null;
    }
    // Bosman: the launcher's folder with game/, or game/ itself
    let bosRoot = null;
    if (ci(dir, exports.BOSMAN_LAUNCHER) && isDir(ci(dir, "game")))
        bosRoot = dir;
    else if (ci(path.dirname(dir), exports.BOSMAN_LAUNCHER) && path.basename(dir).toLowerCase() === "game")
        bosRoot = path.dirname(dir);
    if (bosRoot) {
        const gameFolder = ci(bosRoot, "game");
        const launcher = ci(bosRoot, exports.BOSMAN_LAUNCHER);
        const linfo = (0, exe_1.exeInfo)(u8(fs.readFileSync(launcher)));
        const exeFile = ci(gameFolder, "cm0102.exe");
        const exe = exeFile ? { file: exeFile, info: (0, exe_1.exeInfo)(u8(fs.readFileSync(exeFile))) } : null;
        const own = (0, io_1.gameSchema)(gameFolder);
        const userFolder = opts.userFolder !== undefined ? opts.userFolder : bosmanUserFolder();
        const databases = [];
        const data = ci(gameFolder, "Data");
        if (isDb(data))
            databases.push({ label: "3.9.68", path: data, builtIn: true });
        for (const v of ["3.9.60", "3.9.65"]) {
            const p = ci(gameFolder, `Data-${v}`);
            if (isDb(p))
                databases.push({ label: v, path: p, builtIn: true });
        }
        const saveFolders = [];
        if (userFolder) {
            const opt = bosmanOption(userFolder, "save_folder");
            const saveDir = opt ? opt.replace(/^~(?=$|[\\/])/, os.homedir()) : userFolder;
            saveFolders.push(saveDir);
            const dbRoot = ci(saveDir, "Databases");
            if (dbRoot)
                for (const n of fs.readdirSync(dbRoot).sort()) {
                    const p = path.join(dbRoot, n);
                    if (isDb(p))
                        databases.push({ label: n, path: p, builtIn: false });
                }
        }
        return {
            kind: "bosman", name: profiles_1.GAME_NAMES.bosman, version: linfo.productVersion, folder: bosRoot, gameFolder, exe,
            schema: own ?? (0, io_1.defaultSchema)(), schemaFrom: own ? "game" : "library", rules: profiles_1.GAME_RULES.bosman, startYear: null,
            databases, saveFolders, userFolder,
        };
    }
    // the original: cm0102.exe with Data/
    const exeFile = ci(dir, "cm0102.exe");
    const data = ci(dir, "Data");
    if (exeFile && isDb(data)) {
        const info = (0, exe_1.exeInfo)(u8(fs.readFileSync(exeFile)));
        let version = info.kind === "original" ? "3.9.68" : null;
        if (!version) {
            try {
                const m = /Version\s+(3\.\d+\.\d+)/.exec(fs.readFileSync(ci(dir, "changes.txt") ?? "", "latin1").slice(0, 400));
                if (m)
                    version = m[1];
            }
            catch { /* no changes.txt */ }
        }
        return {
            kind: "original", name: profiles_1.GAME_NAMES.original, version, folder: dir, gameFolder: dir, exe: { file: exeFile, info },
            schema: (0, io_1.defaultSchema)(), schemaFrom: "library", rules: profiles_1.GAME_RULES.original, startYear: info.startYear,
            databases: [{ label: "Data", path: data, builtIn: true }], saveFolders: [dir], userFolder: null,
        };
    }
    return null;
}
/** Every folder under `root` (itself too) that holds an index.dat, up to `depth` levels down */
function findDatabases(root, depth = 5) {
    const out = [];
    const walk = (d, left) => {
        let ents = [];
        try {
            ents = fs.readdirSync(d, { withFileTypes: true });
        }
        catch {
            return;
        }
        if (ents.some((e) => e.isFile() && e.name.toLowerCase() === "index.dat"))
            out.push(d);
        const dirLike = (e) => e.isDirectory() || (e.isSymbolicLink() && isDir(path.join(d, e.name))); // links and junctions too
        if (left > 0)
            for (const e of ents)
                if (dirLike(e) && !/^(backups?|cm0102db_backup|cm start year backup)$/i.test(e.name))
                    walk(path.join(d, e.name), left - 1);
    };
    walk(root, depth);
    return out.sort((a, b) => a.localeCompare(b));
}
/** The game exes in a database folder and the folder above it (5 to 32 MB, not a known tool) */
function gameExesNear(dir) {
    const out = [];
    for (const d of [dir, path.dirname(dir)]) {
        let names = [];
        try {
            names = fs.readdirSync(d).sort();
        }
        catch {
            continue;
        }
        for (const n of names) {
            if (!/\.exe$/i.test(n) || NOT_GAME.test(n))
                continue;
            const f = path.join(d, n);
            try {
                const st = fs.statSync(f);
                if (!st.isFile() || st.size < 5e6 || st.size > 32e6)
                    continue;
                out.push({ file: f, bytes: u8(fs.readFileSync(f)) });
            }
            catch { /* unreadable: not used */ }
        }
        // a game folder's own Data: the exe above is the game's, not the database's own, when it is the original 3.9.68
        if (d !== dir)
            break;
    }
    return out;
}
const sha = (p) => (p ? (0, crypto_1.createHash)("sha256").update(fs.readFileSync(p)).digest("hex") : undefined);
/** The profile of the database in a folder (see ../profiles.ts) */
function databaseProfile(dir, schema = (0, io_1.defaultSchema)(), opts = {}) {
    const db = (0, io_1.openDatabase)(dir, schema);
    let marker = null;
    const mk = ci(dir, "CM Start Year.json");
    if (mk)
        try {
            marker = JSON.parse(fs.readFileSync(mk, "utf8"));
        }
        catch {
            marker = null;
        }
    return (0, profiles_1.profileDatabase)(db, schema, {
        folder: dir, name: opts.name, clubSha256: sha(ci(dir, "club.dat")), staffSha256: sha(ci(dir, "staff.dat")),
        exes: opts.exes === false ? [] : gameExesNear(dir), marker, files: fs.readdirSync(dir),
    });
}
