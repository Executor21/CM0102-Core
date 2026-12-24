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
exports.slotId = void 0;
exports.readExeNames = readExeNames;
exports.findDbExe = findDbExe;
// The names that a database's OWN exe looks for. The makers of Saturn and of the old databases (1965 to 1985) changed the names in
// their cm0102.exe ("German First Division" -> "German Bundesliga", Russia -> USSR) and renamed the rows of their database to match.
// For every name the clean exe 3.9.68 looks for (gamekeys.ts) keysites.ts lists the places of the exe that point at its text; in an exe
// that a maker changed the same places hold another text: that text is the name this exe looks for in the same place, so the row of
// the database that has it is the thing that the clean exe looks for under the old name. Only text is read: no code is copied or changed.
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const gamekeys_1 = require("./gamekeys");
const keysites_1 = require("./keysites");
const low = (s) => String(s ?? "").trim().toLowerCase();
const u32 = (b, o) => b.readUInt32LE(o);
function pe(b) {
    if (b.length < 0x400 || b[0] !== 0x4d || b[1] !== 0x5a)
        return null;
    const p = u32(b, 0x3c);
    if (p + 0x100 > b.length || u32(b, p) !== 0x4550)
        return null;
    const count = b.readUInt16LE(p + 6), optSize = b.readUInt16LE(p + 20), base = u32(b, p + 24 + 28), secs = [];
    for (let i = 0; i < count; i++) {
        const t = p + 24 + optSize + i * 40;
        secs.push({ vsize: u32(b, t + 8), va: u32(b, t + 12), rawSize: u32(b, t + 16), raw: u32(b, t + 20) });
    }
    return { base, secs };
}
function vaToOffset(b, va, x) {
    for (const s of x.secs) {
        const r = va - x.base - s.va;
        if (r >= 0 && r < s.rawSize)
            return s.raw + r;
    }
    return -1;
}
// a name text (Windows-1252 as latin1 code points), or null
function textAt(b, off) {
    if (off < 0)
        return null;
    let e = off;
    while (e < b.length && e - off < 120 && b[e] !== 0)
        e++;
    if (e - off < 1 || e - off >= 120 || e >= b.length)
        return null;
    for (let i = off; i < e; i++)
        if (b[i] < 0x20 || b[i] === 0x7f)
            return null;
    return b.toString("latin1", off, e);
}
/** A slot's id as adapt.ts makes it (the kind and the first spelling). */
const slotId = (kind, alts) => kind + ":" + low(alts[0]);
exports.slotId = slotId;
function readExeNames(exe) {
    const b = Buffer.isBuffer(exe) ? exe : fs.readFileSync(exe);
    const none = { readable: false, changed: new Map(), count: 0 };
    const x = pe(b);
    if (!x)
        return none;
    let all = 0, known = 0;
    const allNames = new Set();
    for (const [, alts] of gamekeys_1.KEY_SLOTS)
        for (const a of alts)
            allNames.add(low(a));
    const changed = new Map(), seen = new Set();
    for (const [kind, alts] of gamekeys_1.KEY_SLOTS) {
        const sig = kind + "\u0001" + alts.join("\u0001");
        if (seen.has(sig))
            continue;
        seen.add(sig);
        const now = new Set();
        let diff = false;
        for (const n of alts)
            for (const site of keysites_1.KEY_SITES[n] ?? []) {
                if (site + 4 > b.length)
                    continue;
                all++;
                const t = textAt(b, vaToOffset(b, u32(b, site), x));
                if (t === null)
                    continue;
                if (allNames.has(low(t)))
                    known++;
                now.add(t);
                if (!alts.some(a => low(a) === low(t)))
                    diff = true;
            }
        if (diff)
            changed.set((0, exports.slotId)(kind, alts), [...now]);
    }
    // the places must hold names of the game: a different engine (CM 99/00) or moved code gives texts that are not names at all
    const readable = all > 0 && known * 2 >= all;
    return { readable, changed: readable ? changed : new Map(), count: readable ? changed.size : 0 };
}
/** The exe that belongs to a database folder (Data): in the folder itself, its parent (game\Data) or the parent's parent. The one with
 * the most changed names; null when none changed names (the clean exe, or an exe of another engine). */
function findDbExe(dir) {
    const seen = new Set();
    let best = null;
    const dirs = [dir, path.dirname(dir), path.dirname(path.dirname(dir))];
    for (const d of dirs) {
        let list = [];
        try {
            list = fs.readdirSync(d);
        }
        catch {
            continue;
        }
        for (const f of list) {
            if (!/\.exe$/i.test(f) || /patcher|uninstall|langtool|piced|piccfg|^ip\.exe$|setup/i.test(f))
                continue;
            const file = path.join(d, f);
            if (seen.has(file))
                continue;
            seen.add(file);
            try {
                const st = fs.statSync(file);
                if (!st.isFile() || st.size < 5e6 || st.size > 40e6)
                    continue;
                const names = readExeNames(file);
                if (names.count > 0 && (!best || names.count > best.names.count))
                    best = { file, names };
            }
            catch { /* not readable */ }
        }
    }
    return best;
}
