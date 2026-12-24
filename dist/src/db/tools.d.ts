import { Row } from "./rows";
export declare function repairDb(dir: string): {
    before: {
        rosters: number;
        names: number;
        nations: number;
    };
    fixed: {
        rosters: number;
        names: number;
        nations: number;
    };
    after: {
        rosters: number;
        names: number;
        nations: number;
    };
    backup: string;
};
export interface BackupInfo {
    name: string;
    path: string;
    files: string[];
    bytes: number;
    when: string;
}
export declare function listBackups(dir: string): BackupInfo[];
/** Deletes the oldest backup folders and keeps the newest `keep`. Only folders that this tool created (valid names, inside cm0102db_backup) are touched. */
export declare function pruneBackups(dir: string, keep: number): {
    deleted: number;
    freedBytes: number;
    kept: number;
};
/** Puts the files of a backup folder back. The current versions of those files are saved in a new backup first. */
export declare function restoreBackup(dir: string, name: string): {
    restored: string[];
    backup: string;
};
export declare function lookups(dir: string): {
    nations: string[];
    clubs: string[];
};
export interface BrowseResult {
    total: number;
    cols: string[];
    rows: Row[];
}
export declare function browse(dir: string, kind: "players" | "nonplayers" | "staff", query: string, offset?: number, limit?: number): BrowseResult;
export interface DbDupGroup {
    key: string;
    people: {
        id: number;
        name: string;
        dob: string;
        nation: string;
        club: string;
        job: string;
        ca: string | number;
    }[];
}
export declare function findDbDuplicates(dir: string, kind: "players" | "nonplayers" | "staff", outFile?: string): Promise<{
    groups: number;
    people: number;
    list: DbDupGroup[];
    file?: string;
}>;
export interface CompareResult {
    added: number;
    removed: number;
    changed: number;
    same: number;
    list: {
        id: number;
        name: string;
        status: string;
        summary: string;
    }[];
    file?: string;
}
export declare function compareDbs(dirA: string, dirB: string, kind: "players" | "nonplayers", outFile?: string): Promise<CompareResult>;
/**
 * Brings selected differences of another database (dirA, same lineage: the same staff_id means the same person) into the current one (dirB):
 *  - ids that exist in both and differ: the values of dirA are written to dirB (only the columns that differ);
 *  - ids that exist only in dirA: the people are added to dirB as new people.
 * Everything goes through the normal import (checks, backup, verification); nothing is written when a check fails.
 */
export declare function applyCompare(dirA: string, dirB: string, kind: "players" | "nonplayers", ids: number[], fixMode?: boolean, allNew?: boolean, allChanged?: boolean): Promise<{
    updated: number;
    created: number;
    errors: string[];
    backup: string;
    skipped: string[];
}>;
/** Writes an empty XLSX template for importing players or staff. `full` = every column, otherwise the basic ones. With a database folder the Nations and Clubs sheets are filled from it. */
export declare function makeTemplate(file: string, kind: "players" | "nonplayers", full: boolean, dir?: string, mode?: "new" | "update"): Promise<{
    columns: number;
}>;
export interface IndexReport {
    people: number;
    players: number;
    nonplayers: number;
    prefs: number;
    counts: Record<string, number>;
    examples: Record<string, string[]>;
}
/** Checks that every person points to the right player / non-player / preference record and that every record points back (the same kind of checks as CMDBSort-style index tools; a record stores its own index in its first 4 bytes). Reads only. */
export declare function checkIndexes(dir: string): IndexReport;
export interface SimilarOptions {
    yobTolerance: number;
    maxDistance: number;
    sameNation?: boolean;
    synonymsFile?: string;
    outFile?: string;
}
export interface SimilarGroup {
    key: string;
    reason: string;
    people: DbDupGroup["people"];
}
/**
 * Possible duplicates with SIMILAR names (kept apart from the exact search): pass 1 first + second name, synonyms allowed (alex = alexander);
 * pass 2 the same common name; pass 3 full names that differ by a few letters (same nation and year of birth within the tolerance).
 * Passes 1 and 2 need a year of birth within the tolerance, or the same club (and by default the same nation). Only reads the database.
 */
export declare function findSimilarPeople(dir: string, kind: "players" | "nonplayers" | "staff", opt: SimilarOptions): Promise<{
    groups: number;
    people: number;
    list: SimilarGroup[];
    file?: string;
    pass: number[];
}>;
export interface QualityIssue {
    key: string;
    count: number;
    examples: string[];
}
export declare const QUALITY_KEYS: readonly ["no_name", "stray_spaces", "no_nation", "no_dob", "yob_mismatch", "contract_order", "no_contract_end", "ca_above_pa", "no_reputation", "no_position", "squad_over_50", "squad_twice"];
/** Looks for suspicious data (read only). Optionally writes every finding to a table file. */
export declare function qualityReport(dir: string, kind: "players" | "nonplayers", outFile?: string): Promise<{
    people: number;
    issues: QualityIssue[];
    flagged: number;
    file?: string;
}>;
