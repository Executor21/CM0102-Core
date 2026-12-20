import { SaveContainer } from "./container";
import { Schema } from "./schema";
import { Table } from "./table";
import { ParsedPart } from "./sections";
import { CmDate } from "./calc/dates";
/** general.dat holds the game's date after 3,944 bytes (from CM Scout, which reads it there; not in schema.json) */
export declare const GAME_DATE_OFFSET = 3944;
export interface SaveOpenOptions {
    otherSchemaVersion?: "refuse" | "allow";
}
export interface SaveProblem {
    table?: string;
    part?: string;
    message: string;
}
export declare class SaveGame {
    readonly schema: Schema;
    readonly container: SaveContainer;
    readonly problems: SaveProblem[];
    /** schema version of the game that wrote the save (bosman_schema.dat), or null when the save has no such part */
    readonly savedSchemaVersion: number | null;
    /** release of the Bosman Edition that wrote the save (bosman_schema.dat), or null */
    readonly gameRelease: string | null;
    private tables;
    /** set when the save names another schema version than the schema in use and the caller allowed it */
    readonly schemaMismatch: string | null;
    private constructor();
    /** Opens a save. A Bosman save of another schema version is refused unless `otherSchemaVersion: "allow"` (read-only
     *  viewers that warn instead; then schemaMismatch says why values may be wrong). */
    static open(file: Uint8Array, schema: Schema, opts?: SaveOpenOptions): SaveGame;
    /** true for a Bosman Edition save (it has parts named bosman_*) */
    get isBosman(): boolean;
    /** true when Bosman Editor (or another app that marks its changes) has changed the save */
    get isEdited(): boolean;
    /** The names of the tables that this save holds */
    tableNames(): string[];
    /** A table of the save, by its schema.json name (player, staff, club, nation, ...) */
    table(name: string): Table;
    /** The layout of a sectioned part (contract.dat, scout_manager.dat) */
    sectioned(partName: string): ParsedPart;
    /** The contracts of contract.dat (record "contract"); edits change the part in place */
    contracts(): Table;
    /** The game's date (general.dat) */
    get gameDate(): CmDate;
    /**
     * Adds or updates bosman_edited.dat (schema.json save.edited_part), which tells the Bosman Edition game that an
     * app changed the save. Opt-in: an app decides whether it marks its saves.
     */
    markEdited(appRelease: string): void;
    /** The bytes of the save, with every change */
    toBytes(): Uint8Array;
}
