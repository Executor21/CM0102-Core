import { Database } from "./database";
import { ImportKind, ImportOptions, Plan, DupGroup } from "./importer";
import { ExportKind } from "./rows";
import { Delimiter } from "./tableio";
export { setProgressSink, setTraceSink } from "./progress";
import { createBlank, BlankOptions } from "./blank";
export * from "./tools";
export * from "./editor";
export * from "./world";
export * from "./validate";
export { edCheckReport } from "./checkreport";
export * from "./tablemerge";
export { addYouth } from "./fixers";
export * from "./deletes";
export * from "./extras";
export { deletePeople } from "./blank";
export { createBlank, BlankOptions, ImportKind, ImportOptions, ExportKind, Delimiter };
export interface DbInfo {
    dir: string;
    layout: "v1" | "v2";
    staff: number;
    players: number;
    nonPlayers: number;
    clubs: number;
    nationClubs: number;
    nations: number;
    competitions: number;
    problems: string[];
    derived: {
        rosters: number;
        names: number;
        nations: number;
    };
    canCreatePeople: boolean;
    /** an earlier write was interrupted: the folder may hold a mix of old and new files; restore this backup */
    interrupted?: {
        backup: string;
        started: string;
    };
}
export declare function dbInfo(dir: string): DbInfo;
export interface ExportFilter {
    nation?: string;
    club?: string;
    pureStaff?: boolean;
}
export declare function exportTable(dir: string, kind: ExportKind, file: string, delimiter?: Delimiter, filter?: ExportFilter): Promise<number>;
export interface Report {
    ok: boolean;
    applied: boolean;
    rowsRead: number;
    rowsToChange: number;
    rowsToCreate: number;
    fieldsToChange: number;
    errors: string[];
    changes: {
        row: number;
        id: number;
        title: string;
        fields: {
            name: string;
            old: string | number;
            new: string | number;
        }[];
    }[];
    creates: {
        row: number;
        title: string;
        nation: string;
        club: string;
        job: string;
    }[];
    backup?: string;
    verified?: string;
    newIds?: number[];
    notes: string[];
    ignoredColumns: string[];
    fixes: {
        what: string;
        count: number;
    }[];
    skipped: string[];
    rowsSkipped: number;
    duplicates: DupGroup[];
    dupSkipped: number;
    unknown: {
        key: string;
        label: string;
        value: string;
        count: number;
        rows: number[];
        suggestions: string[];
    }[];
}
/** the closest names of the database for a name that was not found (clubs / nations) */
export declare function suggestNames(db: Database, label: string, value: string): string[];
export declare function buildReport(db: Database, kind: ImportKind, plan: Plan, rowsRead: number): Report;
export declare function dropImportSession(): void;
export declare function importFile(dir: string, kind: ImportKind, file: string, opt: ImportOptions, apply: boolean): Promise<Report>;
export type PeopleMode = "new" | "merge" | "update";
/**
 * Players / non-players from a table (a DB Tool export) into a database.
 *  merge  - people that are already in the database (same name and date of birth; a staff_id is trusted only when it points at that same person)
 *           are updated, the others are created: importing a full export into a database that has the people already adds nobody twice
 *  new    - every row is a new person (for a database without them)
 *  update - only people with a staff_id that exists are changed
 */
export declare function importPeople(dir: string, kind: "players" | "nonplayers", file: string, mode: PeopleMode, apply: boolean): Promise<Report>;
/** Applies a checked plan, saves (with backup) and re-reads everything from disk to verify it. `extra` runs on the database right before saving
 *  (the editor uses it for name and history edits) and returns its own check, run on the re-read database. */
export declare function applyAndVerify(dir: string, kind: ImportKind, db: Database, plan: Plan, rep: Report, extra?: (db: Database, ids: number[]) => ((db2: Database) => void) | void): Report;
/** Writes the import file back as XLSX with the problems marked: red rows = errors, orange = left out, yellow = repaired automatically. */
export declare function exportAnnotated(dir: string, kind: ImportKind, file: string, opt: ImportOptions, outFile: string, onlyProblems?: boolean): Promise<{
    rows: number;
    errors: number;
    fixed: number;
    skipped: number;
}>;
export * from "./setup";
export * from "./adapt";
export * from "./historyimport";
export * from "./historytemplate";
export * from "./movedates";
export * from "./oldnations";
export * from "./oldclubs";
export * from "./europlaces";
export * from "./sizes";
export * from "./comps";
