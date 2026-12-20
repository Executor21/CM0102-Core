import { Schema } from "./schema";
import type { Tables } from "./calc/people";
export type NeededWhy = "load" | "code" | "season_save" | string;
export interface NeededEntry {
    /** the table of schema.json (club, nation, club_comp, staff_comp, continent, colour) */
    table: string;
    /** the key id of the game (an address, e.g. "0x9d00a4") */
    key: string;
    /** the hashes of the names; one row with any of them is enough */
    hashes: string[];
    /** the names as text (from cm0102.exe 3.9.68) */
    names: string[];
    why: NeededWhy[];
}
/** The hash that schema.json needed_names uses for a name */
export declare function neededNameHash(name: string): string;
/** The text of a needed-name hash, or the hash itself when it is not known */
export declare function neededNameText(hash: string): string;
/** Every entry of schema.json needed_names; [] when the schema has none (schema.json before Bosman 0.8.10) */
export declare function neededNames(schema: Schema): NeededEntry[];
export interface MissingName {
    entry: NeededEntry;
    /** the names the game looks for: the entry's own, or those of the exe in use */
    lookedFor: string[];
}
export interface NeededNamesResult {
    /** entries checked (those of the asked reasons) */
    checked: number;
    /** entries with no row of their names: the load (why "load") stops with "index.cpp 5809" */
    missing: MissingName[];
    /** entries that the exe in use no longer looks for */
    notLookedFor: NeededEntry[];
    /** entries that the exe looks for by another name than the original's, and that the data has */
    renamed: {
        entry: NeededEntry;
        lookedFor: string[];
    }[];
}
/**
 * Checks that the data has a row for every needed name. `why` picks the reasons (default: "load", the names whose
 * absence stops a load). `exeNames` (exeNeededNames of the exe in use, same order as neededNames(schema)) replaces the
 * original names by those that exe looks for; null or left out: the original cm0102.exe 3.9.68.
 */
export declare function checkNeededNames(t: Tables, schema: Schema, opts?: {
    why?: NeededWhy[];
    exeNames?: (string[] | null)[] | null;
    skipRows?: Record<string, (row: number) => boolean>;
}): NeededNamesResult;
