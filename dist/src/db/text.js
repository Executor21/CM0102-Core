"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.canEncodeCp = canEncodeCp;
exports.decodeText = decodeText;
exports.encodeText = encodeText;
const binary_1 = require("./binary");
const text_1 = require("../text");
// The text of the game files is Windows-1252, one byte per character: the table lives once, in ../text.ts (cm0102-core).
// This file only gives the database code its Buffer form and its messages.
/** true when the game can display this code point */
function canEncodeCp(cp) { return (0, text_1.canEncodeText)(String.fromCodePoint(cp)); }
function decodeText(buf, off, n) {
    return (0, text_1.decodeText)(buf, off, Math.min(n, buf.length - off));
}
/** Encodes to exactly n bytes, zero padded. The text must be shorter than n. */
function encodeText(s, n) {
    const out = Buffer.alloc(n);
    const chars = Array.from(s);
    if (chars.length >= n)
        throw new binary_1.CMError(`text too long (max ${n - 1} characters): "${s}"`);
    let k = 0;
    for (const ch of chars) {
        if (!(0, text_1.canEncodeText)(ch))
            throw new binary_1.CMError(`text "${s}" contains characters the game cannot display ("${ch}")`);
        out[k++] = ch === "\0" ? 0 : (0, text_1.encodeTextBytes)(ch)[0];
    }
    return out;
}
