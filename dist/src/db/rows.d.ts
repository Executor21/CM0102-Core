import { Database } from "./database";
export type Row = Record<string, string | number>;
export type ExportKind = "players" | "nonplayers" | "staff" | "clubs" | "nations" | "competitions";
export declare function staffRow(db: Database, sid: number, kind: "players" | "nonplayers" | "staff"): Row;
export declare function clubRow(db: Database, cid: number): Row;
export declare function columnsFor(kind: ExportKind): string[];
export declare function buildRows(db: Database, kind: ExportKind): Row[];
