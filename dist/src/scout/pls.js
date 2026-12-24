/*
 * CM scout list (.pls) writer + CM 01/02 compatibility fix.
 *
 * writeOriginal() is a port of TScoutList.WriteList from CM Scout 2.00. The files it produces are NOT accepted by
 * CM 01/02; the old "CMScout PLSFixer32" tool patched them afterwards. applyFix() is an exact port of that tool
 * (recovered by disassembling CMScout_PLSFixer32.exe), and writeList() = writeOriginal() + applyFix().
 *
 * File layout (little endian)
 *   0x000  6   signature  9E 4A 02 00 01 04
 *   0x006  15  list name "CM Scout Search" + 86 zero bytes            (cleared by the fix)
 *   0x067  15  author name + 237 zero bytes                           (cleared by the fix)
 *   0x167  8   7E 68 00 00 FA 00 00 00                                (first 4 bytes cleared by the fix)
 *   0x16F  4   player count N
 *   0x173  N * 45  { int32 firstNameId, secondNameId, commonNameId, staffId; date(8); 20 bytes; 0xFF }
 *   end-186 186 trailer (flags, defaults)
 */
'use strict';
const HEADER_SIZE = 0x173; // 371
const RECORD_SIZE = 45;
const TRAILER_SIZE = 186;
const FIXED_OVERHEAD = HEADER_SIZE + TRAILER_SIZE; // 0x22D = 557
const COUNT_OFFSET = 0x16f;
const SIGNATURE = [0x9e, 0x4a, 0x02, 0x00];
const hex = (s) => Uint8Array.from(s.match(/../g).map((h) => parseInt(h, 16)));
// byPlsEnd / byPlsEIn from ScoutList.pas (they differ only in bytes 5..6: "interested" flag)
const TRAILERS = require('./plsTrailer');
const TRAILER_END = hex(TRAILERS.END);
const TRAILER_INTERESTED = hex(TRAILERS.INTERESTED);
const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0));
/** Port of TScoutList.WriteList. players: staff records (need FirstName/SecondName/CommonName/ID/DateOfBirth). */
function writeOriginal(players, { interested = false } = {}) {
    const n = players.length;
    const out = new Uint8Array(HEADER_SIZE + n * RECORD_SIZE + TRAILER_SIZE);
    const dv = new DataView(out.buffer);
    out.set([0x9e, 0x4a, 0x02, 0x00, 0x01, 0x04], 0);
    out.set(ascii('CM Scout Search'), 6); // 6 + 15 + 86 zero bytes
    out.set(ascii('Michael Nygreen'), 6 + 15 + 86); // + 15 + 237 zero bytes
    out.set([0x7e, 0x68, 0x00, 0x00, 0xfa, 0x00, 0x00, 0x00], 6 + 15 + 86 + 15 + 237);
    dv.setInt32(COUNT_OFFSET, n, true);
    let o = HEADER_SIZE;
    for (const s of players) {
        dv.setInt32(o, s.FirstName ? s.FirstName.ID : -1, true);
        dv.setInt32(o + 4, s.SecondName ? s.SecondName.ID : -1, true);
        dv.setInt32(o + 8, s.CommonName ? s.CommonName.ID : -1, true);
        dv.setInt32(o + 12, s.ID, true);
        dv.setUint16(o + 16, s.DateOfBirth.day, true);
        dv.setUint16(o + 18, s.DateOfBirth.year, true);
        dv.setInt32(o + 20, s.DateOfBirth.leap, true);
        out[o + 44] = 0xff;
        o += RECORD_SIZE;
    }
    out.set(interested ? TRAILER_INTERESTED : TRAILER_END, out.length - TRAILER_SIZE);
    return out;
}
/**
 * Exact port of CMScout_PLSFixer32.exe.
 * @param {Uint8Array} input   file written by CM Scout
 * @param {{keepFlag?:boolean}} opts
 *   keepFlag=false (default of the .exe): the 186 byte trailer is replaced by the "interested" trailer;
 *   keepFlag=true  (--keep-flag): the trailer is kept as is, only the compatibility byte is cleared.
 * @returns {Uint8Array} patched copy
 * @throws Error with the same messages as the original tool
 */
function applyFix(input, { keepFlag = false } = {}) {
    if (input.length < FIXED_OVERHEAD)
        throw new Error('File too small');
    for (let i = 0; i < 4; i++)
        if (input[i] !== SIGNATURE[i])
            throw new Error('Not a CM scout list (wrong signature)');
    const dvIn = new DataView(input.buffer, input.byteOffset, input.byteLength);
    const count = dvIn.getUint32(COUNT_OFFSET, true);
    if (count >= 0x80000000)
        throw new Error('Invalid player count');
    if (input.length !== count * RECORD_SIZE + FIXED_OVERHEAD)
        throw new Error('Unexpected file size');
    const out = Uint8Array.from(input);
    out[4] = 0x01;
    out[5] = 0x01; // header version bytes: 01 04 -> 01 01
    out.fill(0, 6, 6 + 0x165); // list/author names + 7E 68 00 00
    for (let i = 0; i < count; i++) {
        const o = HEADER_SIZE + i * RECORD_SIZE + 24;
        out[o] = 0xcd;
        out[o + 1] = 0x00;
        out[o + 2] = 0xd1;
        out[o + 3] = 0x07; // day 205, year 2001
        out.fill(0, o + 4, o + 20);
    }
    const tail = out.length - TRAILER_SIZE;
    if (!keepFlag) {
        out.set(TRAILER_INTERESTED, tail);
    }
    out[tail + 170] = 0; // = out[size - 16]
    return out;
}
/** What the Electron app writes: CM 01/02 compatible lists. `fixForCm0102:false` gives the legacy output. */
function writeList(players, { interested = false, fixForCm0102 = true } = {}) {
    const raw = writeOriginal(players, { interested });
    return fixForCm0102 ? applyFix(raw, { keepFlag: true }) : raw;
}
module.exports = { writeOriginal, applyFix, writeList, TRAILER_END, TRAILER_INTERESTED, HEADER_SIZE, RECORD_SIZE, TRAILER_SIZE };
