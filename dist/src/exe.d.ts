import { NeededEntry } from "./names";
/** SHA-256 of the original cm0102.exe 3.9.68 (also the game/cm0102.exe that CM 01/02 Bosman Edition runs) */
export declare const ORIGINAL_EXE_SHA256 = "0c78e7da6d0bcb4603fa179449bbe6d1b6b5e1c627a22c445d14d489bd9bff86";
/** SHA-256 of cm0102_GDI.exe 3.9.68, SI's build of the same game for GDI (it ships next to cm0102.exe) */
export declare const ORIGINAL_GDI_EXE_SHA256 = "0e50572c292bdfb9de8b3e087dd29043a13bcd0985ed198c9011e5a0f694388b";
/** size of the original cm0102.exe; CM0102Patcher's "expand" makes it larger */
export declare const ORIGINAL_EXE_SIZE = 7192576;
/** file offset of the start year (u16) in cm0102.exe 3.9.68 */
export declare const START_YEAR_OFFSET = 78726;
export type ExeKind = "original" | "changed" | "bosman" | "other";
export interface ExeInfo {
    size: number;
    sha256: string;
    /** original: the untouched 3.9.68; changed: a build of 3.9.68 with patches; bosman: the Bosman Edition launcher */
    kind: ExeKind;
    /** cm0102_GDI.exe 3.9.68 (kind "original"; its code is laid out differently, so no start year is read from it) */
    gdi: boolean;
    /** CM0102Patcher expanded the exe (it is larger than the original) */
    expanded: boolean;
    /** the year a new game starts (a build of 3.9.68), else null */
    startYear: number | null;
    /** ProductName / ProductVersion of the version resource, when the exe has them */
    productName: string | null;
    productVersion: string | null;
}
/** What an exe is (see the top of this file) */
export declare function exeInfo(bytes: Uint8Array): ExeInfo;
/**
 * For each entry of `entries` (neededNames(schema)), the names that the exe looks for: null where it looks for the
 * entry's own names (the original exe, or names this file cannot place), [] where it no longer looks. Returns null for
 * an exe that is not a build of 3.9.68 (nothing can be said) and for the original (it looks for every name).
 */
export declare function exeNeededNames(bytes: Uint8Array, entries: NeededEntry[]): (string[] | null)[] | null;
