import { Schema, RecordLayout } from "./schema";
import { Table } from "./table";
export interface FileSource {
    /** the bytes of a file of the folder, or null when it is not there (names as index.dat spells them) */
    read(name: string): Uint8Array | null;
}
export interface IndexEntry {
    /** position in index.dat */
    pos: number;
    file: string;
    tableId: number;
    count: number;
    offset: number;
    format: number;
}
export interface DatabaseProblem {
    file?: string;
    table?: string;
    message: string;
}
export declare class Database {
    private source;
    readonly schema: Schema;
    readonly entries: IndexEntry[];
    readonly reserveNationComps: number;
    readonly managerRows: number;
    readonly problems: DatabaseProblem[];
    private files;
    private dirty;
    private tables;
    private layouts;
    constructor(source: FileSource, schema: Schema);
    /** The bytes of a file of the folder (read once; edits to tables change these bytes) */
    file(name: string): Uint8Array;
    /** The entry for a table id: its table and record in schema.json */
    tableIdInfo(tableId: number): {
        table: string;
        record: string;
        formats: number[];
    } | null;
    /**
     * The layout of the records of an index entry. The entry's format picks the record: schema.json database_formats
     * (Bosman 0.8.10 on) names the record of a table id in a format that table_ids does not list for it (staff in
     * format 2, the Update Team databases: the 110-byte staff record with a preferences table, id 22). Without
     * database_formats (an older schema.json), or for a format it does not list, the staff layout is the one that ends
     * where the next table starts.
     */
    entryLayout(e: IndexEntry): RecordLayout;
    /** The form of the staff table: "file" (157-byte staff_file, format 1, the SI databases) or "save" (110-byte staff,
     *  format 2: Update Team databases and databases written from a save), or null without a staff table */
    get staffForm(): "file" | "save" | null;
    /** the offset of the next table in the same file, or its size */
    private nextOffset;
    /** The names of the tables that this database holds */
    tableNames(): string[];
    /** The entries of a table in row order */
    tableEntries(name: string): IndexEntry[];
    /** A table of the database by its schema.json name (player, staff, club, nation, first_name, ...) */
    table(name: string): Table;
    /** Checks that every file is there and holds what index.dat says (extra whole rows at the end are allowed) */
    check(): DatabaseProblem[];
    /** The files changed since they were read, with their new bytes */
    changedFiles(): Map<string, Uint8Array>;
    /** Call after the changed files are written */
    clearChanged(): void;
}
