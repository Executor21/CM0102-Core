import { Database } from "./database";
import { Report } from "./api";
import { Row } from "./rows";
import * as S from "./schema";
export declare const HIST_FILE = "staff_history.dat", HIST_TID = 17, HIST_SIZE = 17;
export declare const COMP_HIST_FILE = "staff_comp_history.dat", COMP_HIST_TID = 18, COMP_HIST_SIZE = 58;
export interface HistRec {
    staff: number;
    year: number;
    club: number;
    loan: boolean;
    apps: number;
    goals: number;
}
export interface HistRow {
    year: number;
    club: string;
    club_id: number;
    loan: boolean;
    apps: number;
    goals: number;
    warnings: string[];
}
/** the database lists staff_history.dat in index.dat and has the file */
export declare function hasHistory(db: Database): boolean;
export declare function readHistory(dir: string): HistRec[];
/** writes the records with fresh sequential ids; an empty table keeps one placeholder record (CM tools crash on empty tables) */
export declare function encodeHistory(recs: HistRec[]): Buffer;
export type EdKind = "players" | "nonplayers";
export interface EdCond {
    field: string;
    op: ">=" | "<=" | "=" | "!=";
    value: string;
}
export interface EdFilter {
    nation?: string; /** which nationality the nation filter looks at: 1st or 2nd (default), only the 1st, only the 2nd */
    nationWhich?: "any" | "first" | "second";
    club?: string;
    position?: string;
    minAge?: number;
    maxAge?: number;
    minCa?: number;
    minPa?: number;
    job?: number;
    conds?: EdCond[];
}
export interface EdListRow {
    staff_id: number;
    name: string;
    nation: string;
    club: string;
    job: string;
    age: number | "";
    position: string;
    ca: number;
    pa: number;
    value: number;
    contract_end: string;
}
export interface EdListResult {
    total: number;
    rows: EdListRow[];
    gameYear: number;
}
export declare function edList(dir: string, kind: EdKind, query: string, filter?: EdFilter, sort?: string, desc?: boolean, offset?: number, limit?: number): EdListResult;
export interface FieldMeta {
    name: string;
    lo: number;
    hi: number;
}
export interface EdPerson {
    staff_id: number;
    name: string;
    isPlayer: boolean;
    isNonPlayer: boolean;
    base: Row;
    player: Row | null;
    nonplayer: Row | null;
    history: HistRow[];
    titles: number;
    hasHistory: boolean;
    meta: {
        player: FieldMeta[];
        nonplayer: FieldMeta[];
        staff: FieldMeta[];
        jobs: Record<number, string>;
    };
}
export declare function edGet(dir: string, sid: number): EdPerson;
export interface EdHistIn {
    year: number | string;
    club: string;
    loan: boolean;
    apps: number | string;
    goals: number | string;
}
export interface EdSaveInput {
    /** field changes of existing people: column name -> new value (as typed); names (first/second/common_name) are allowed too */
    edits?: {
        staff_id: number;
        kind: EdKind;
        fields: Record<string, string>;
    }[];
    /** new people: the same columns as an import file */
    creates?: {
        kind: EdKind;
        fields: Record<string, string>;
    }[];
    /** the complete new career history of a person (replaces the old one) */
    history?: {
        staff_id: number;
        rows: EdHistIn[];
    }[];
}
export interface EdSaveResult {
    ok: boolean;
    errors: string[];
    saved: Report[];
    newIds: number[];
    backups: string[];
}
export declare function edSave(dir: string, input: EdSaveInput): Promise<EdSaveResult>;
/** Deletes people. Everybody after them is renumbered; unlike the bulk delete of the Database Tool, the career history and the
 *  award history of the people who stay are kept (renumbered), only the deleted people's entries are removed. */
/** `history`: the career history to use instead of the file (a merge moves lines first); written in the same backup */
export declare function edDelete(dir: string, ids: number[], history?: HistRec[]): {
    removed: number;
    remaining: number;
    historyRemoved: number;
    titlesCleared: number;
    backup: string;
};
/** job codes found in the SI database that the import/export tools do not name (worked out from who holds them:
 *  e.g. 17 = journalists such as José Manuel Delgado, 3 = chief executives such as Rick Parry) */
export declare const ALL_JOBS: Record<number, string>;
export declare function edLookups(dir: string): {
    nations: string[];
    clubs: string[];
    jobs: Record<number, string>;
    meta: {
        player: FieldMeta[];
        nonplayer: FieldMeta[];
        staff: FieldMeta[];
    };
};
/** names that are in the name files but past the count in index.dat (the game never reads them) */
export declare function edNameIndexCheck(dir: string): {
    kind: S.NameKind;
    index: number;
    file: number;
    used: number;
}[];
/** name files whose index.dat count is below the rows that people use: the game does not read those names. Rows past
 *  the count that nobody uses are left alone (several community databases end a name file with one such row). */
export declare function nameIndexProblems(db: Database): {
    kind: S.NameKind;
    index: number;
    file: number;
    used: number;
}[];
/** writes the right name counts to index.dat (with a backup) */
export declare function edRepairNameIndex(dir: string): {
    fixed: number;
    backup: string;
};
/** the staff ids of every result of a search (all pages), for selecting them all at once */
export declare function edListIds(dir: string, kind: EdKind, query: string, filter?: EdFilter): number[];
/** adds a record at the end of the player (or non-player) table and points the person at it */
export declare function addRecord(db: Database, which: "pl" | "np", sid: number): number;
/** player / non-player records that no person points at (seen in edited community databases; harmless to the editor) */
export declare function orphanRecords(db: Database): {
    players: number;
    nonplayers: number;
};
export declare function edOrphans(dir: string): {
    players: number;
    nonplayers: number;
};
export interface EdJobProblem {
    staff_id: number;
    name: string;
    job: number;
    job_name: string;
    problem: string;
}
/** people whose job does not match their records (e.g. "Player" without player data) */
export declare function edJobCheck(dir: string): EdJobProblem[];
/** Changes a person's job and gives them exactly the records that job needs (player <-> staff). Data that both records have
 *  (CA, PA, reputations) is carried over; attributes of a new record start at 10. Backup, then verified from disk. */
export declare function edConvert(dir: string, sid: number, job: number): {
    backup: string;
    name: string;
    isPlayer: boolean;
    isNonPlayer: boolean;
};
export type BulkMode = "set" | "add" | "sub";
/** Sets (or raises / lowers) one field for many people at once; goes through edSave, so every check, the backup and the
 *  verification apply. Numbers that would leave their range are kept at its edge. */
export declare function edBulk(dir: string, kind: EdKind, ids: number[], field: string, mode: BulkMode, value: string): Promise<EdSaveResult & {
    changed: number;
}>;
