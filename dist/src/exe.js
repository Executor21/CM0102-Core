"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.START_YEAR_OFFSET = exports.ORIGINAL_EXE_SIZE = exports.ORIGINAL_GDI_EXE_SHA256 = exports.ORIGINAL_EXE_SHA256 = void 0;
exports.exeInfo = exeInfo;
exports.exeNeededNames = exeNeededNames;
/*
 * What a game exe is: the original cm0102.exe 3.9.68, a changed build of it (CM0102Patcher, Saturn patch, the retro
 * databases' own exes), the launcher of CM 01/02 Bosman Edition, or something else. Bytes only (renderer-safe).
 *
 * - start year: the original holds the year a new game starts as a 2-byte value at file offset 0x13386 (2001);
 *   CM0102Patcher's "Change start year" (and our CM Start Year) writes it there and at 108 other places.
 * - names: data/keysites.ts gives, for each name the original looks up at a load, the file offsets of the 4-byte
 *   addresses that point at its text. A changed build keeps those places; the text they point at now is the name
 *   that exe looks for (CM Database Tool 3.0.18 gameexe.ts). When fewer than half of them point at a text, the exe is
 *   not a build of 3.9.68 (e.g. cm9900.exe of CM 99/00) and nothing is read from it.
 */
const sha256_1 = require("./sha256");
const keysites_1 = require("./data/keysites");
/** SHA-256 of the original cm0102.exe 3.9.68 (also the game/cm0102.exe that CM 01/02 Bosman Edition runs) */
exports.ORIGINAL_EXE_SHA256 = "0c78e7da6d0bcb4603fa179449bbe6d1b6b5e1c627a22c445d14d489bd9bff86";
/** SHA-256 of cm0102_GDI.exe 3.9.68, SI's build of the same game for GDI (it ships next to cm0102.exe) */
exports.ORIGINAL_GDI_EXE_SHA256 = "0e50572c292bdfb9de8b3e087dd29043a13bcd0985ed198c9011e5a0f694388b";
/** size of the original cm0102.exe; CM0102Patcher's "expand" makes it larger */
exports.ORIGINAL_EXE_SIZE = 7192576;
/** file offset of the start year (u16) in cm0102.exe 3.9.68 */
exports.START_YEAR_OFFSET = 0x13386;
function peSections(b) {
    try {
        const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
        if (d.getUint16(0, true) !== 0x5a4d)
            return null;
        const pe = d.getUint32(0x3c, true);
        if (d.getUint32(pe, true) !== 0x4550)
            return null;
        const n = d.getUint16(pe + 6, true), opt = d.getUint16(pe + 20, true), base = d.getUint32(pe + 24 + 28, true), s = pe + 24 + opt;
        const secs = [];
        for (let i = 0; i < n; i++) {
            const o = s + i * 40;
            secs.push({ vsize: d.getUint32(o + 8, true), va: d.getUint32(o + 12, true), rawSize: d.getUint32(o + 16, true), raw: d.getUint32(o + 20, true) });
        }
        return { base, secs };
    }
    catch {
        return null;
    }
}
/** The text (latin1, 2-119 printable bytes ending in 0) at a file offset, or null */
function textAt(b, off) {
    let e = off;
    while (e < b.length && e - off < 120 && b[e] !== 0)
        e++;
    if (e - off < 2 || e - off >= 120 || e >= b.length)
        return null;
    let s = "";
    for (let i = off; i < e; i++) {
        if (b[i] < 0x20 || b[i] === 0x7f)
            return null;
        s += String.fromCharCode(b[i]);
    }
    return s;
}
/** A value of the version resource (UTF-16 key, then the value) */
function versionValue(b, key) {
    const pat = [];
    for (const ch of key + "\0")
        pat.push(ch.charCodeAt(0), 0);
    outer: for (let i = 0; i + pat.length < b.length; i++) {
        for (let k = 0; k < pat.length; k++)
            if (b[i + k] !== pat[k])
                continue outer;
        let p = i + pat.length;
        while (p % 4 && p < b.length)
            p++;
        while (p + 1 < b.length && b[p] === 0 && b[p + 1] === 0 && p < i + pat.length + 8)
            p += 2;
        let s = "";
        for (; p + 1 < b.length && (b[p] || b[p + 1]) && s.length < 64; p += 2)
            s += String.fromCharCode(b[p] | (b[p + 1] << 8));
        if (s)
            return s;
    }
    return null;
}
let siteList = null;
function sites() { return (siteList ?? (siteList = Object.entries(keysites_1.KEY_SITES))); }
/** For each name of data/keysites.ts, the text that the exe now has at those places ([] none); null: not a 3.9.68 build */
function siteTexts(b) {
    const pe = peSections(b);
    if (!pe)
        return null;
    const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const offOf = (va) => { for (const s of pe.secs) {
        const r = va - pe.base - s.va;
        if (r >= 0 && r < s.rawSize)
            return s.raw + r;
    } return -1; };
    let all = 0, good = 0;
    const out = new Map();
    for (const [name, offs] of sites()) {
        const got = new Set();
        for (const site of offs) {
            all++;
            if (site + 4 > b.length)
                continue;
            const off = offOf(d.getUint32(site, true));
            if (off < 0)
                continue;
            const t = textAt(b, off);
            if (t === null)
                continue;
            good++;
            got.add(t);
        }
        out.set(name, [...got]);
    }
    return all && good * 2 >= all ? out : null;
}
const infoCache = new WeakMap();
function analyse(b) {
    const hit = infoCache.get(b);
    if (hit)
        return hit;
    const sha256 = (0, sha256_1.sha256Hex)(b);
    const productName = versionValue(b, "ProductName"), productVersion = versionValue(b, "ProductVersion");
    let kind, st = null;
    const gdi = sha256 === exports.ORIGINAL_GDI_EXE_SHA256;
    if (sha256 === exports.ORIGINAL_EXE_SHA256 || gdi)
        kind = "original";
    else if (/bosman/i.test(productName ?? "") || /bosman/i.test(versionValue(b, "FileDescription") ?? ""))
        kind = "bosman";
    else {
        st = siteTexts(b);
        kind = st ? "changed" : "other";
    }
    let startYear = null;
    if ((kind === "original" || kind === "changed") && !gdi && b.length > exports.START_YEAR_OFFSET + 2)
        startYear = b[exports.START_YEAR_OFFSET] | (b[exports.START_YEAR_OFFSET + 1] << 8);
    const info = { size: b.length, sha256, kind, gdi, expanded: kind !== "bosman" && kind !== "other" && b.length > exports.ORIGINAL_EXE_SIZE, startYear, productName, productVersion };
    const r = { info, sites: st };
    infoCache.set(b, r);
    return r;
}
/** What an exe is (see the top of this file) */
function exeInfo(bytes) { return analyse(bytes).info; }
/**
 * For each entry of `entries` (neededNames(schema)), the names that the exe looks for: null where it looks for the
 * entry's own names (the original exe, or names this file cannot place), [] where it no longer looks. Returns null for
 * an exe that is not a build of 3.9.68 (nothing can be said) and for the original (it looks for every name).
 */
function exeNeededNames(bytes, entries) {
    const { info, sites: st } = analyse(bytes);
    if (info.kind !== "changed" || !st)
        return null; // the original looks for every name
    return entries.map((e) => {
        const placed = e.names.filter((n) => st.has(n));
        if (!placed.length)
            return null;
        const got = new Set();
        for (const n of placed)
            for (const t of st.get(n))
                got.add(t);
        // names without a place in data/keysites.ts (alternatives of the game's code) stay as they are
        if (got.size)
            for (const n of e.names)
                if (!st.has(n))
                    got.add(n);
        return [...got];
    });
}
