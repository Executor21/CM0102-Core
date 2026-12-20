export type TextEncoding = "windows-1252";
/** The text at `offset`, at most `size` bytes, up to the first 0 byte. */
export declare function decodeText(bytes: Uint8Array, offset?: number, size?: number, encoding?: TextEncoding): string;
/** true when every character of `s` has a byte in the encoding */
export declare function canEncodeText(s: string, encoding?: TextEncoding): boolean;
/** The bytes of `s`, without an end byte. Throws on a character the encoding has no byte for, and on a 0 character. */
export declare function encodeTextBytes(s: string, encoding?: TextEncoding): Uint8Array;
/**
 * Writes `s` into a text field of `size` bytes: the text, then 0 bytes to the end of the field.
 * The game reads a text that fills the whole field too (saves hold such competition names), so `fill: true` allows
 * a text of exactly `size` bytes; by default the text must leave room for its end byte.
 */
export declare function writeText(bytes: Uint8Array, offset: number, size: number, s: string, opts?: {
    encoding?: TextEncoding;
    fill?: boolean;
}): void;
