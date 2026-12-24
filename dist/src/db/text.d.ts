/** [game byte, unicode code point] for the bytes 0x80-0x9F, where Windows-1252 differs from Latin-1 */
export declare const W1252_MAP: [number, number][];
/** true when the game can display this code point */
export declare function canEncodeCp(cp: number): boolean;
export declare function decodeText(buf: Buffer, off: number, n: number): string;
/** Encodes to exactly n bytes, zero padded. The text must be shorter than n. */
export declare function encodeText(s: string, n: number): Buffer;
