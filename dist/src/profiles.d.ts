import { Schema } from "./schema";
import { Database } from "./database";
import { ExeInfo } from "./exe";
import { NeededNamesResult } from "./names";
import { KnownRole } from "./data/knownDatabases";
export type GameKind = "original" | "bosman";
export interface GameRules {
    /** the game plays only with the untouched cm0102.exe 3.9.68 (Bosman checks its SHA-256) */
    needsOriginalExe: boolean;
    /** the game itself starts other seasons than its exe's year (Bosman: 2001 to 2099) */
    ownStartYear: boolean;
    /** first and last start year a new game can take without a patch */
    startYears: [number, number];
    /** a loan line of player_setup.cfg that the game cannot sign stops the new game (else the game skips it) */
    badLoanLinesStop: boolean;
    /** reads formats.tsv (competition formats) in the database folder */
    formatFile: boolean;
    /** reads saves with bosman_* parts and writes them */
    bosmanSaves: boolean;
    /** schema.json comes with the game (game/schema.json) */
    schemaInGame: boolean;
}
export declare const GAME_RULES: Record<GameKind, GameRules>;
export declare const GAME_NAMES: Record<GameKind, string>;
/** "2017/18" for 2017 */
export declare function seasonText(year: number): string;
export interface KnownDatabase {
    /** Bosman's neutral name, e.g. "October 2017", "3.9.68" */
    name: string;
    /** "n/a", "ODB" or "SIM" */
    style: string;
    /** start year of the season the data is for, or null (the Empty database) */
    season: number | null;
    role: KnownRole;
}
/** The database that Bosman Edition knows by these SHA-256 (club.dat, staff.dat), or null */
export declare function knownDatabase(clubSha256: string, staffSha256: string): KnownDatabase | null;
export interface DatabaseFacts {
    /** the folder (for messages) and a name for the database (default: the folder's name) */
    folder?: string;
    name?: string;
    clubSha256?: string;
    staffSha256?: string;
    /** game exes that come with the database (in its folder or the folder above), as ./node gameExesNear finds them */
    exes?: {
        file: string;
        bytes: Uint8Array;
    }[];
    /** CM Start Year's marker (Data/CM Start Year.json): the year the dates of the data are for */
    marker?: {
        dataYear?: number;
        exeYear?: number;
    } | null;
    /** the names of the files in the folder */
    files?: string[];
}
export type CompatStatus = "ok" | "warn" | "no";
export interface CompatNote {
    code: string;
    level: CompatStatus;
    text: string;
}
export interface GameCompat {
    status: CompatStatus;
    notes: CompatNote[];
}
export interface DatabaseProfile {
    name: string;
    folder: string | null;
    known: KnownDatabase | null;
    /** the season the database is for: start year and where that comes from */
    season: {
        year: number;
        text: string;
        source: "bosman" | "marker" | "exe" | "data";
    };
    /** the year the dates of the data (births, contracts) are written for. The SI data and every Update Team and Bosman
     *  database keep the 2001 dates (the game or the exe moves them at a new game); the retro databases are rewritten
     *  for their own year (CM0102Patcher's "old" method) */
    dataYear: number;
    /** the latest year of the competition history, or null */
    historyTo: number | null;
    staffForm: "file" | "save" | null;
    counts: Record<string, number>;
    /** the game exe that comes with the database, if any */
    exe: {
        file: string;
        info: ExeInfo;
    } | null;
    extras: {
        playerSetup: boolean;
        formats: boolean;
        euroCfg: boolean;
        languageFiles: string[];
    };
    /** needed names with the original exe, and with the database's own exe when it has one */
    names: {
        original: NeededNamesResult;
        ownExe: NeededNamesResult | null;
    };
    games: Record<GameKind, GameCompat>;
    /** read problems of the files (index.dat counts, missing files) */
    problems: string[];
}
/** The profile of a database (see the top of this file). `facts` come from the disk (./node databaseProfile). */
export declare function profileDatabase(db: Database, schema: Schema, facts?: DatabaseFacts): DatabaseProfile;
export interface SaveFacts {
    isBosman: boolean;
    gameRelease: string | null;
    savedSchemaVersion: number | null;
}
/** Which game wrote a save */
export declare function saveGameKind(s: SaveFacts): GameKind;
