import { Schema } from "../schema";
import { ExeInfo } from "../exe";
import { GameKind, GameRules, DatabaseProfile } from "../profiles";
export declare const BOSMAN_LAUNCHER = "CM 01-02 Bosman Edition.exe";
export interface GameDatabase {
    /** what the game calls it: "Data" / "3.9.68", "3.9.60", "3.9.65", or the folder name of a custom database */
    label: string;
    path: string;
    /** comes with the game (else a custom database of the user's folder) */
    builtIn: boolean;
}
export interface GameProfile {
    kind: GameKind;
    name: string;
    /** "3.9.68" for the original, the Bosman release (e.g. "0.8.10") */
    version: string | null;
    /** the folder the player installed (Bosman: the folder of the launcher) */
    folder: string;
    /** the folder of cm0102.exe (Bosman: <folder>/game) */
    gameFolder: string;
    exe: {
        file: string;
        info: ExeInfo;
    } | null;
    schema: Schema;
    schemaFrom: "game" | "library";
    rules: GameRules;
    /** the year a new game starts: the exe's (original) or null (Bosman: the player picks it) */
    startYear: number | null;
    databases: GameDatabase[];
    /** where the saved games are */
    saveFolders: string[];
    /** Bosman: the user folder (%APPDATA%\cm0102) */
    userFolder: string | null;
}
/** %APPDATA%\cm0102 (Bosman's user folder), or null when there is no APPDATA (not Windows) */
export declare function bosmanUserFolder(): string | null;
/**
 * The game of a folder: the install folder of either game, Bosman's game/ folder, or the path of an exe in them.
 * Returns null when the folder holds neither game. `userFolder` overrides Bosman's %APPDATA%\cm0102 (tests).
 */
export declare function detectGame(where: string, opts?: {
    userFolder?: string | null;
}): GameProfile | null;
/** Every folder under `root` (itself too) that holds an index.dat, up to `depth` levels down */
export declare function findDatabases(root: string, depth?: number): string[];
/** The game exes in a database folder and the folder above it (5 to 32 MB, not a known tool) */
export declare function gameExesNear(dir: string): {
    file: string;
    bytes: Uint8Array;
}[];
/** The profile of the database in a folder (see ../profiles.ts) */
export declare function databaseProfile(dir: string, schema?: Schema, opts?: {
    name?: string;
    exes?: boolean;
}): DatabaseProfile;
