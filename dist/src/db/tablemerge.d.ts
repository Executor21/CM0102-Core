export type TableName = "clubs" | "nations" | "club_comps" | "nation_comps" | "stadiums" | "cities" | "officials" | "colours";
export declare const TABLES: TableName[];
export interface TableDiff {
    field: string;
    a: string;
    b: string;
}
export interface TableRow {
    key: string;
    name: string;
    status: "CHANGED" | "ONLY IN FIRST" | "ONLY IN CURRENT";
    idA: number;
    idB: number;
    diffs: TableDiff[];
}
export interface TableCompare {
    table: TableName;
    same: number;
    changed: number;
    onlyA: number;
    onlyB: number;
    rows: TableRow[];
}
/** compares the table of the other database (A) with the current one (B) */
export declare function compareTable(dirA: string, dirB: string, table: TableName): TableCompare;
export interface TableMergeResult {
    updated: number;
    fields: number;
    skipped: string[];
    backup: string;
}
/**
 * Brings the values of the other database (A) into the current one (B) for the rows with these keys (see compareTable). A club that
 * changes nation moves the nations' club counters with it; a club that changes division keeps the game's fixed league sizes.
 */
export declare function mergeTable(dirA: string, dirB: string, table: TableName, keys: string[] | "all-changed", fieldsOnly?: string[]): TableMergeResult;
