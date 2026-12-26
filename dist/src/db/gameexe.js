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
exports.ORIGINAL_EXE_SHA256 = void 0;
exports.gameExesNear = gameExesNear;
exports.placeOf = placeOf;
exports.namesLookedUp = namesLookedUp;
exports.exeKeyNames = exeKeyNames;
// The game exe that goes with a database. Many databases come with their own exe (the retro databases such as
// CM 77-78, the Saturn patches): an exe that a modder or CM0102Patcher changed can look for other names at its start
// than the original cm0102.exe 3.9.68. The check reads the game exe(s) in the database folder and the folder above
// it. The original exe holds each name it looks up as a text "\0name\0" and its code points at that text (a 4-byte
// address). A name whose text is gone, or that no code points at any more, is no longer looked up by that exe.
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const crypto_1 = require("crypto");
/** SHA-256 of the original cm0102.exe 3.9.68 (also the cm0102.exe in the game folder of CM 01/02 Bosman Edition) */
exports.ORIGINAL_EXE_SHA256 = "0c78e7da6d0bcb4603fa179449bbe6d1b6b5e1c627a22c445d14d489bd9bff86";
const NOT_GAME = /^(cm0102patcher.*|uninst|uninstall|ip|langtool|cm 01-02 bosman edition|setup|cm0102ed.*)\.exe$/i;
/** The game exes in a database folder and the folder above it (5 to 32 MB, not a known tool). */
function gameExesNear(dir) {
    const out = [], seen = new Set();
    for (const d of [dir, path.dirname(dir)]) {
        let names = [];
        try {
            names = fs.readdirSync(d);
        }
        catch {
            continue;
        }
        for (const n of names) {
            if (!/\.exe$/i.test(n) || NOT_GAME.test(n))
                continue;
            const f = path.join(d, n);
            if (seen.has(f.toLowerCase()))
                continue;
            seen.add(f.toLowerCase());
            try {
                const st = fs.statSync(f);
                if (!st.isFile() || st.size < 5e6 || st.size > 32e6)
                    continue;
                const bytes = fs.readFileSync(f);
                out.push({ file: f, bytes, original: (0, crypto_1.createHash)("sha256").update(bytes).digest("hex") === exports.ORIGINAL_EXE_SHA256 });
            }
            catch { /* unreadable: not used */ }
        }
    }
    return out;
}
function peSections(b) {
    try {
        if (b.readUInt16LE(0) !== 0x5a4d)
            return null;
        const pe = b.readUInt32LE(0x3c);
        if (b.readUInt32LE(pe) !== 0x4550)
            return null;
        const n = b.readUInt16LE(pe + 6), opt = b.readUInt16LE(pe + 20), base = b.readUInt32LE(pe + 24 + 28), s = pe + 24 + opt;
        const secs = [];
        for (let i = 0; i < n; i++) {
            const o = s + i * 40;
            secs.push({ vsize: b.readUInt32LE(o + 8), va: b.readUInt32LE(o + 12), rawSize: b.readUInt32LE(o + 16), raw: b.readUInt32LE(o + 20) });
        }
        return { base, secs };
    }
    catch {
        return null;
    }
}
/** place in the file of a virtual address of the exe (-1: not in it) */
function placeOf(b) { const pe = peSections(b); return va => { const s = pe?.secs.find(x => va - pe.base >= x.va && va - pe.base < x.va + x.rawSize); return s ? va - pe.base - s.va + s.raw : -1; }; }
/** The names (lower case) of `wanted` that at least one of the exes still looks up: its text "\0name\0" is there and
 *  a 4-byte address in the exe points at it. An original exe looks up every name. */
function namesLookedUp(exes, wanted) {
    const low = (s) => s.toLowerCase();
    if (exes.some(e => e.original))
        return new Set(wanted.map(low));
    const found = new Set();
    for (const e of exes) {
        const pe = peSections(e.bytes), b = e.bytes;
        const vaOf = (off) => { if (!pe)
            return -1; const s = pe.secs.find(x => off >= x.raw && off < x.raw + x.rawSize); return s ? pe.base + s.va + (off - s.raw) : -1; };
        const byVa = new Map();
        for (const name of wanted) {
            if (found.has(low(name)))
                continue;
            const pat = Buffer.from("\0" + name + "\0", "latin1");
            for (let i = b.indexOf(pat); i >= 0; i = b.indexOf(pat, i + 1)) {
                const va = vaOf(i + 1);
                if (va < 0) {
                    found.add(low(name));
                    break;
                } // no PE map: count the text alone
                byVa.set(va, low(name));
            }
        }
        if (!byVa.size)
            continue;
        for (let i = 0; i + 4 <= b.length; i++) {
            const v = b.readUInt32LE(i);
            const nm = byVa.get(v);
            if (nm !== undefined)
                found.add(nm);
        }
    }
    return found;
}
/** For each key slot, the names (lower case) that the exe looks for at the places where the original exe points at the
 *  slot's names. An empty list: the exe no longer looks for that key. null: the exe is not a build of cm0102.exe 3.9.68
 *  (fewer than half of the places point at a text), so nothing can be said. */
function exeKeyNames(exe, slots, sites) {
    const b = exe.bytes, pe = peSections(b);
    if (!pe)
        return null;
    const offOf = (va) => { for (const s of pe.secs) {
        const r = va - pe.base - s.va;
        if (r >= 0 && r < s.rawSize)
            return s.raw + r;
    } return -1; };
    const textAt = (off) => {
        let e = off;
        while (e < b.length && e - off < 120 && b[e] !== 0)
            e++;
        if (e - off < 2 || e - off >= 120 || e >= b.length)
            return null;
        for (let i = off; i < e; i++)
            if (b[i] < 0x20 || b[i] === 0x7f)
                return null;
        return b.toString("latin1", off, e);
    };
    let all = 0, good = 0;
    const out = slots.map(([, names]) => {
        const got = new Set();
        for (const n of names)
            for (const site of sites[n] ?? []) {
                all++;
                if (site + 4 > b.length)
                    continue;
                const off = offOf(b.readUInt32LE(site));
                if (off < 0)
                    continue;
                const t = textAt(off);
                if (t === null)
                    continue;
                good++;
                got.add(t.toLowerCase());
            }
        return [...got];
    });
    return all && good * 2 >= all ? out : null;
}
