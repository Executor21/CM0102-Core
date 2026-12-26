/** SHA-256 of the original cm0102.exe 3.9.68 (also the cm0102.exe in the game folder of CM 01/02 Bosman Edition) */
export declare const ORIGINAL_EXE_SHA256 = "0c78e7da6d0bcb4603fa179449bbe6d1b6b5e1c627a22c445d14d489bd9bff86";
export interface GameExe {
    file: string;
    original: boolean;
    bytes: Buffer;
}
/** The game exes in a database folder and the folder above it (5 to 32 MB, not a known tool). */
export declare function gameExesNear(dir: string): GameExe[];
/** place in the file of a virtual address of the exe (-1: not in it) */
export declare function placeOf(b: Buffer): (va: number) => number;
/** The names (lower case) of `wanted` that at least one of the exes still looks up: its text "\0name\0" is there and
 *  a 4-byte address in the exe points at it. An original exe looks up every name. */
export declare function namesLookedUp(exes: GameExe[], wanted: string[]): Set<string>;
/** For each key slot, the names (lower case) that the exe looks for at the places where the original exe points at the
 *  slot's names. An empty list: the exe no longer looks for that key. null: the exe is not a build of cm0102.exe 3.9.68
 *  (fewer than half of the places point at a text), so nothing can be said. */
export declare function exeKeyNames(exe: GameExe, slots: [string, string[]][], sites: Record<string, number[]>): string[][] | null;
