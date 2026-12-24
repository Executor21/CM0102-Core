/** true when the game can display this code point */
export declare function canEncodeCp(cp: number): boolean;
export declare function decodeText(buf: Buffer, off: number, n: number): string;
/** Encodes to exactly n bytes, zero padded. The text must be shorter than n. */
export declare function encodeText(s: string, n: number): Buffer;
