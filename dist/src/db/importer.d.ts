import { Database, Member } from "./database";
export type ImportKind = "players" | "nonplayers" | "staff" | "clubs";
export type InRow = Record<string, string>;
export interface Change {
    name: string;
    old: string | number;
    new: string | number;
    apply: () => void;
}
export interface CreateSpec {
    row: InRow;
    person: "player" | "nonplayer";
    nation1: number;
    nation2: number;
    club: number;
    job: number;
    dob: string;
    first: string;
    second: string;
    common: string;
    futureSid: number;
}
export interface Plan {
    changes: {
        row: number;
        id: number;
        ch: Change[];
    }[];
    creates: {
        row: number;
        spec: CreateSpec;
    }[];
    clubEdits: {
        row: number;
        id: number;
        ch: Change[];
    }[];
    errors: string[];
    fixes: Record<string, number>;
    skipped: string[];
    rowErrors: Map<number, {
        msg: string;
        skipped: boolean;
    }[]>;
    rowFixes: Map<number, string[]>;
    touched: Set<number>;
    sim: Map<number, Member[]>;
    duplicates: DupGroup[];
    dupSkipped: number;
    unknown: Map<string, {
        label: string;
        value: string;
        rows: number[];
    }>;
}
export interface DupRow {
    row: number;
    summary: string;
    kept: boolean;
}
export interface DupGroup {
    key: string;
    reason: string;
    rows: DupRow[];
}
export interface ImportOptions {
    allowCreate: boolean;
    matchByName: boolean;
    deriveFromValue: boolean;
    /** repair incomplete rows of NEW people (missing nation / birth date / names, values outside the allowed range) */
    autoFix?: boolean;
    /** ignore the staff_id column: every row creates a new person (for filling a blank database from an export) */
    ignoreStaffId?: boolean;
    /** rows that still have an error are left out and listed, instead of blocking the whole import */
    skipInvalid?: boolean;
    fallbackNation?: string;
    defaultDob?: string;
    /** file rows (as numbered in Excel) to leave out. Undefined = automatic: of every group of duplicate rows only the first is kept */
    skipRows?: number[];
    /** replacements for names that are not in the database: key = label|normalised name (e.g. club|atl madrid), value = name in the database */
    aliases?: Record<string, string>;
}
export declare const DOB_MIN = "1920-01-01", DOB_MAX = "2020-12-31";
/** names with unknown characters on either side ("Br?ndbyernes" vs "Brondbyernes", "Weiß" vs "Weis") - must be unambiguous */
export declare function fuzzyFind(lookup: Map<string, number>, name: string): number | undefined;
export declare function editDistance(a: string, b: string, max: number): number;
export declare function repFromValue(v: number): number;
/** (name key, dob) -> staff ids, for matching sheets that have no staff_id */
export declare function personIndex(db: Database, kind: ImportKind): Map<string, number[]>;
export declare function defaultPlayer(idx: number): Buffer;
export declare function defaultNonPlayer(idx: number): Buffer;
/** Groups of rows of the file that describe the same person: same staff_id, or same name + date of birth + nation. */
export declare function findFileDuplicates(db: Database, kind: ImportKind, rows: InRow[], opt: ImportOptions): DupGroup[];
export declare function planPeople(db: Database, kind: ImportKind, rows: InRow[], opt: ImportOptions): Plan;
export declare function planClubs(db: Database, rows: InRow[]): Plan;
export declare function applyPlan(db: Database, plan: Plan): number[];
