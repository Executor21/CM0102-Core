/** Port of TScoutList.WriteList. players: staff records (need FirstName/SecondName/CommonName/ID/DateOfBirth). */
export function writeOriginal(players: any, { interested }?: {
    interested?: boolean | undefined;
}): Uint8Array<ArrayBuffer>;
/**
 * Exact port of CMScout_PLSFixer32.exe.
 * @param {Uint8Array} input   file written by CM Scout
 * @param {{keepFlag?:boolean}} opts
 *   keepFlag=false (default of the .exe): the 186 byte trailer is replaced by the "interested" trailer;
 *   keepFlag=true  (--keep-flag): the trailer is kept as is, only the compatibility byte is cleared.
 * @returns {Uint8Array} patched copy
 * @throws Error with the same messages as the original tool
 */
export function applyFix(input: Uint8Array, { keepFlag }?: {
    keepFlag?: boolean;
}): Uint8Array;
/** What the Electron app writes: CM 01/02 compatible lists. `fixForCm0102:false` gives the legacy output. */
export function writeList(players: any, { interested, fixForCm0102 }?: {
    interested?: boolean | undefined;
    fixForCm0102?: boolean | undefined;
}): Uint8Array<ArrayBufferLike>;
export const TRAILER_END: Uint8Array<ArrayBuffer>;
export const TRAILER_INTERESTED: Uint8Array<ArrayBuffer>;
export const HEADER_SIZE: 371;
export const RECORD_SIZE: 45;
export const TRAILER_SIZE: 186;
