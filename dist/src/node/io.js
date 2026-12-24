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
exports.defaultSchema = defaultSchema;
exports.gameSchema = gameSchema;
exports.openSave = openSave;
exports.folderSource = folderSource;
exports.openDatabase = openDatabase;
exports.replaceFile = replaceFile;
exports.writeFileSafely = writeFileSafely;
exports.writeSave = writeSave;
exports.writeDatabase = writeDatabase;
/*
 * Files on disk (Node / Electron main process only). Every write:
 *   1. writes the new bytes to a temporary file in the same folder,
 *   2. reads that file back and checks it (the caller's check, e.g. "the save opens and holds the same parts"),
 *   3. copies the file it replaces into a backup (unless backup: false),
 *   4. puts the new file in place (rename, with retries for Windows locks by antivirus / indexer).
 * Nothing is replaced when a step fails.
 */
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const errors_1 = require("../errors");
const schema_1 = require("../schema");
const save_1 = require("../save");
const database_1 = require("../database");
const container_1 = require("../container");
/** The schema.json that comes with the library (from CM 01/02 Bosman Edition 0.8.7) */
function defaultSchema() {
    const p = path.join(__dirname, "..", "..", "..", "schema", "schema.json");
    return (0, schema_1.loadSchema)(JSON.parse(fs.readFileSync(p, "utf8")));
}
/** The schema.json of a game folder (the folder of cm0102.exe), or null when it has none */
function gameSchema(gameFolder) {
    const p = path.join(gameFolder, "schema.json");
    return fs.existsSync(p) ? (0, schema_1.loadSchema)(JSON.parse(fs.readFileSync(p, "utf8"))) : null;
}
function u8(b) { return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); }
function openSave(file, schema = defaultSchema()) {
    return save_1.SaveGame.open(u8(fs.readFileSync(file)), schema);
}
/** A FileSource over a folder; names match without regard to case (as on Windows) */
function folderSource(dir) {
    let names = null;
    return {
        read(name) {
            if (!names)
                names = new Map(fs.readdirSync(dir).map((n) => [n.toLowerCase(), n]));
            const real = names.get(name.toLowerCase());
            return real ? u8(fs.readFileSync(path.join(dir, real))) : null;
        },
    };
}
function openDatabase(dir, schema = defaultSchema()) {
    return new database_1.Database(folderSource(dir), schema);
}
function stamp() {
    const d = new Date(), p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
/** Renames over `target`, retrying while Windows holds a lock; falls back to copying in place */
function replaceFile(tmp, target) {
    let last = null;
    for (let i = 0; i < 8; i++) {
        try {
            fs.renameSync(tmp, target);
            return;
        }
        catch (e) {
            last = e;
            if (!["EPERM", "EBUSY", "EACCES"].includes(e.code))
                throw e;
            try {
                fs.chmodSync(target, 0o666);
            }
            catch { /* ignore */ }
            const t = Date.now();
            while (Date.now() - t < 150 * (i + 1)) { /* wait for the lock */ }
        }
    }
    try {
        fs.copyFileSync(tmp, target);
        fs.unlinkSync(tmp);
    }
    catch (e) {
        try {
            fs.unlinkSync(tmp);
        }
        catch { /* ignore */ }
        throw new errors_1.CMError(`cannot write ${target} (${e.code || last?.code}): close the game and any program using the file, and check that it is not read-only`, "io_locked");
    }
}
/** Writes a file safely (see the top of this file). Returns the path of the backup, or null. */
function writeFileSafely(target, bytes, opts = {}) {
    const dir = path.dirname(target);
    const tmp = prepare(target, bytes, opts.verify);
    let backup = null;
    if (opts.backup !== false && fs.existsSync(target)) {
        try {
            const bdir = opts.backup ?? path.join(dir, "backups");
            fs.mkdirSync(bdir, { recursive: true });
            const ext = path.extname(target);
            backup = path.join(bdir, `${path.basename(target, ext)} ${stamp()}${ext}`);
            for (let k = 2; fs.existsSync(backup); k++)
                backup = path.join(bdir, `${path.basename(target, ext)} ${stamp()} (${k})${ext}`);
            fs.copyFileSync(target, backup);
        }
        catch (e) {
            try {
                fs.unlinkSync(tmp);
            }
            catch { /* ignore */ }
            throw e;
        } // no backup, no write: the temporary file goes too
    }
    replaceFile(tmp, target);
    return backup;
}
/** Writes the bytes to a temporary file next to `target`, reads them back and checks them. Returns its path. */
function prepare(target, bytes, verify) {
    const tmp = path.join(path.dirname(target), `.${path.basename(target)}.${process.pid}.tmp`);
    fs.writeFileSync(tmp, bytes);
    try {
        const back = u8(fs.readFileSync(tmp));
        if (back.length !== bytes.length || !Buffer.from(back).equals(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)))
            throw new errors_1.CMError(`${target}: the file read back differs from what was written`, "io_verify");
        verify?.(back);
    }
    catch (e) {
        try {
            fs.unlinkSync(tmp);
        }
        catch { /* ignore */ }
        throw e;
    }
    return tmp;
}
/**
 * Writes a save. The check opens the written file and compares every part with the save in memory.
 * `file` may be the file it was read from (then a backup is kept) or a new file.
 */
function writeSave(save, file, opts = {}) {
    const bytes = save.toBytes();
    return writeFileSafely(file, bytes, {
        backup: opts.backup,
        verify: (written) => {
            const c = new container_1.SaveContainer(written);
            const want = save.container.realParts();
            const got = c.realParts();
            if (got.length !== want.length)
                throw new errors_1.CMError("the written save has a different number of parts", "io_verify");
            for (let i = 0; i < want.length; i++) {
                const w = want[i];
                if (got[i].name !== w.name || got[i].size !== w.size)
                    throw new errors_1.CMError(`the written save: part ${w.name} differs`, "io_verify");
                if (w.changed || w.data) {
                    const a = c.read(w.name), b = save.container.read(w.name);
                    if (!Buffer.from(a).equals(Buffer.from(b)))
                        throw new errors_1.CMError(`the written save: part ${w.name} differs`, "io_verify");
                }
            }
        },
    });
}
/**
 * Writes the changed files of a database into its folder. A backup of each file goes into
 * <folder>/backups/<date-time>/ first (unless backup: false). Returns the backup folder, or null.
 */
function writeDatabase(db, dir, opts = {}) {
    const files = db.changedFiles();
    if (!files.size)
        return null;
    const bdir = opts.backup === false ? null : opts.backup ?? path.join(dir, "backups", stamp());
    if (bdir) {
        // the whole set first, under the files' own names, so the folder can be copied back as it is
        fs.mkdirSync(bdir, { recursive: true });
        for (const name of files.keys()) {
            const p = path.join(dir, name);
            if (fs.existsSync(p))
                fs.copyFileSync(p, path.join(bdir, name));
        }
    }
    // every new file is written and read back before the first one replaces its old file
    const ready = [];
    try {
        for (const [name, bytes] of files)
            ready.push([prepare(path.join(dir, name), bytes), path.join(dir, name)]);
    }
    catch (e) {
        for (const [tmp] of ready)
            try {
                fs.unlinkSync(tmp);
            }
            catch { /* ignore */ }
        throw e;
    }
    for (const [tmp, target] of ready)
        replaceFile(tmp, target);
    db.clearChanged();
    return bdir;
}
