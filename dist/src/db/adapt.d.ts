import type { KeyKind } from "./rules";
import { PlaceChoice } from "./places";
/** Old databases (65-66 to 84-85) have the nation of the time in a row of its own (West Germany, the Soviet Union: all the clubs and players) and a switched off,
 *  empty row with the modern name. [the name the exe plays, the nation of the time] */
export declare const OLD_NATIONS: [string, string][];
export interface OldNation {
    main: string; /** the nation of the database that takes them */
    old: string; /** clubs with 11 or more players */
    clubs: number;
    mainRow: number;
    oldRow: number;
}
/** the old nations of this database that can take the place of the modern one: the modern row has no players, the old one has at least 12 clubs with a squad */
export declare function findOldNations(nationB: Buffer, clubB: Buffer): OldNation[];
export type AdaptAction = "add" | "rename" | "filler" | "cannot";
export interface AdaptItem {
    id: string;
    kind: KeyKind; /** the name the exe looks for (first spelling) */
    name: string;
    alts: string[];
    action: AdaptAction;
    /** rename / filler: the row that takes the name */
    target?: {
        row: number;
        name: string;
        clubs?: number;
    };
    /** rename: how alike the words are (0-1) */ score?: number;
    nation?: string;
    reason: string;
    /** the action is done unless the user turns it off (rename: a new empty row is added instead; filler: left to CM Start Year) */
    on: boolean;
}
/** a nation whose leagues the exe can switch off: how many clubs the database has in leagues of that nation (playable when there are enough) */
/** a competition without a nation that the exe runs but that this database does not have (its row would stay empty): the exe can skip it */
export interface AdaptGlobal {
    label: string;
    name: string;
}
export interface AdaptLeague {
    nation: string; /** the nation of the time that plays these leagues (West Germany in the leagues of Germany) */
    old?: string;
    clubs: number;
    withPeople: number;
    playable: boolean;
    switches: number; /** why: ok, none (no club in any league of the nation), few (fewer than 8 clubs), nosquads (clubs but fewer than 12 with a squad) */
    reason: "ok" | "none" | "few" | "nosquads";
}
export interface AdaptTextFile {
    file: string;
    bytes: number;
    status: "copy" | "same" | "new";
}
export interface AdaptPlan {
    leagues: AdaptLeague[];
    globals: AdaptGlobal[];
    dir: string;
    items: AdaptItem[];
    keys: number;
    missing: number;
    unresolved: string[];
    text: AdaptTextFile[];
    blockers: string[];
    counts: {
        add: number;
        rename: number;
        filler: number;
        cannot: number;
    };
    /** an old database (1965 to 1980): the CM0102 row order but few of its names */
    retro: boolean;
    /** the old nations that this database can play in the place of the modern one, and whether this plan does it */
    oldNations: OldNation[];
    playOld: boolean;
    /** old databases: nations that the CM0102 exe does not play and that can take the place of one with hardly any squads (needs an exe) */
    places: PlaceChoice[];
    /** the database's own exe, when one was found next to it and its names are read: file, how many names it changed, how many rows were matched with it */
    dbExe?: {
        file: string;
        changed: number;
        matched: number;
        checked: number;
    };
}
export interface AdaptResult {
    outDir: string; /** the folder with the database files (the Data folder inside outDir) */
    dataDir: string;
    written: {
        file: string;
        bytes: number;
    }[];
    report: string[];
    added: {
        comps: number;
        awards: number;
        colours: number;
    };
    renamed: number;
    fillers: number;
    moved: number;
    nations: number; /** nations that the DB had without a continent and that are switched on */
    activated: number;
    clubs: number;
    exe?: {
        file: string;
        off: number;
        already: number;
        skipped: number;
        note: string;
    };
}
/** The club rows that index.dat counts: a few databases (October 2003, 2004T, Summer 2004, September 2005) have 1-3 extra rows after the clubs, which are not
 *  clubs (the first national team is the row after the last counted club). Adapt and Re-slot work on the counted clubs only. */
export declare function countedClubs(idx: {
    file: string;
    count: number;
}[], clubDat: Buffer): Buffer;
/** the words of a name, with the spellings that differ between the game's databases made equal */
export declare function words(s: string): Set<string>;
export declare function similarity(a: Set<string>, b: Set<string>): number;
/** dbExe: undefined = look for the exe of the database next to the folder, "" = do not read any, else the exe to read.
 *  playOld: West Germany and the Soviet Union of an old database play in the leagues of Germany and Russia */
export declare function adaptPlan(dir: string, gameData?: string, dbExe?: string, playOld?: boolean): AdaptPlan;
/** choices: item id -> true/false (rename / filler on or off); an item that is turned off becomes a new empty row (rename) or is left alone (filler) */
export declare function adaptApply(dir: string, outDir: string, choices: Record<string, boolean>, opts?: {
    gameData?: string; /** the exe of the database whose names are read ("" = none, undefined = the one next to the folder) */
    dbExe?: string;
    full?: boolean;
    text?: boolean;
    moveClubs?: boolean;
    exe?: string;
    leaguesOff?: string[];
    compsOff?: string[];
    hideLeagues?: boolean; /** with an exe: a league the exe needs that cannot be filled is switched off (the Big On-Off Switch place of that league) instead of getting empty clubs */
    offShort?: boolean; /** with an exe: the nations, competitions and awards keep the database's own names; the exe is changed to look for them */
    keepNames?: boolean; /** old databases: West Germany and the Soviet Union play in the leagues of Germany and Russia. With an exe they keep their names (the exe looks for them), without one they are called Germany and Russia */
    playOld?: boolean; /** with an exe: nations of plan.places that take their place */
    places?: string[]; /** old databases: deal the clubs into the league places of the clean exe by nation (default on) */
    reslot?: boolean;
}): AdaptResult;
