declare const _exports: {
    writeOriginal: typeof writeOriginal;
    applyFix: typeof applyFix;
    writeList: typeof writeList;
    TRAILER_END: Uint8Array<ArrayBuffer>;
    TRAILER_INTERESTED: Uint8Array<ArrayBuffer>;
    HEADER_SIZE: number;
    RECORD_SIZE: number;
    TRAILER_SIZE: number;
};
export = _exports;
/** Port of TScoutList.WriteList. players: staff records (need FirstName/SecondName/CommonName/ID/DateOfBirth). */
declare function writeOriginal(players: any, { interested }?: {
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
declare function applyFix(input: Uint8Array, { keepFlag }?: {
    keepFlag?: boolean;
}): Uint8Array;
/** What the Electron app writes: CM 01/02 compatible lists. `fixForCm0102:false` gives the legacy output. */
declare function writeList(players: any, { interested, fixForCm0102 }?: {
    fixForCm0102?: boolean | undefined;
    interested?: boolean | undefined;
}): Uint8Array<ArrayBufferLike>;
