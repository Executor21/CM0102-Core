/** Decodes `size` bytes from `raw`. Returns the bytes and the count of raw bytes used. */
export declare function rleDecode(raw: Uint8Array, size: number): {
    data: Uint8Array;
    used: number;
};
/** The same bytes as the game's encoder: runs of up to 0x7f; a single byte below 0x81 stays as it is. */
export declare function rleEncode(data: Uint8Array): Uint8Array;
