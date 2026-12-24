import { Database } from "./database";
export declare const SETUP_FILE = "player_setup.cfg";
/** a new game of the original starts on 14 July 2001 (create_game, game date {194, 2001}) */
export declare const GAME_START: {
    y: number;
    m: number;
    d: number;
};
export interface SetupLine {
    line: number;
    type: string;
    strs: string[];
    nums: string[];
    raw: string;
}
export interface SetupFile {
    lines: string[];
    eol: string;
    entries: SetupLine[];
}
export declare function readSetup(dir: string, buf?: Buffer): SetupFile | null;
export declare function encodeSetup(f: SetupFile): Buffer;
interface PersonIdx {
    first: (string | null)[];
    second: (string | null)[];
    common: (string | null)[];
    club: number[];
    player: boolean[];
    byClub?: Map<number, number[]>;
    clubId?: Map<string, number>;
    byName?: Record<"first" | "second" | "common", {
        key: Map<string, number[]>;
        none: number[];
    }>;
}
/** every person the game could take for these names (in table order: the game takes the first) */
export declare function findByNames(db: Database, ix: PersonIdx, first: string, common: string, last: string, club: string): number[];
export type SetupKind = "loan" | "future";
export interface SetupItem {
    line: number;
    kind: SetupKind;
    first: string;
    common: string;
    last: string;
    club: string;
    to: string;
    start: string;
    end: string;
    fee: string;
    wages: string;
    years: string;
    staff_id: number | null;
    person: string;
    problems: {
        level: "stop" | "warn";
        text: string;
    }[];
}
export declare function setupItems(db: Database, f: SetupFile): {
    items: SetupItem[];
    others: Record<string, number>;
};
export declare function edSetupList(dir: string): {
    items: SetupItem[];
    others: Record<string, number>;
    exists: boolean;
};
export interface SetupInput {
    kind: SetupKind;
    staff_id: number;
    to: string;
    start: string;
    end?: string;
    fee?: string;
    wages?: string;
    years?: string;
    /** when nobody else can be told apart by the names: give the player his full name as common name (he looks the same) */
    giveCommon?: boolean;
}
/** adds (line = null) or replaces a LOAN / FUTURE_TRANSFER line, or deletes lines; one backup */
export declare function edSetupSave(dir: string, changes: {
    line: number | null;
    input: SetupInput | null;
}[]): {
    ok: boolean;
    errors: string[];
    backup: string;
    added?: undefined;
    removed?: undefined;
} | {
    ok: boolean;
    errors: never[];
    backup: string;
    added: number;
    removed: number;
};
export {};
