import { Field, RecordLayout } from "./schema";
import { TextEncoding } from "./text";
import type { CmDate } from "./calc/dates";
export type Value = number | bigint | string | CmDate;
/** Where some rows of a table live: `bytes` holds `rows` records from `offset` on. */
export interface TablePart {
    name: string;
    bytes: Uint8Array;
    offset: number;
    rows: number;
    /** called after each change of these rows */
    onChange?: () => void;
}
export declare class Table {
    readonly name: string;
    readonly layout: RecordLayout;
    readonly parts: TablePart[];
    readonly length: number;
    private starts;
    encoding: TextEncoding;
    constructor(name: string, layout: RecordLayout, parts: TablePart[]);
    field(name: string): Field;
    hasField(name: string): boolean;
    /** The part, and the byte offset in it, of a row */
    locate(row: number): {
        part: TablePart;
        at: number;
    };
    /** The bytes of a row (a view: writing it changes the table without marking it; use setBytes) */
    rowBytes(row: number): Uint8Array;
    setRowBytes(row: number, bytes: Uint8Array): void;
    /** The value of a field. A field of count > 1 gives an array, unless `index` names one element. */
    get(row: number, name: string, index?: number): any;
    /** Writes a field (one element with `index`, or all elements from an array). Checks the range of the type. */
    set(row: number, name: string, value: any, index?: number): void;
    /** The row as an object of all its fields */
    read(row: number): Record<string, any>;
    /** A link field followed to a row of `target`: the row, or -1 for no record / a value past the target table
     *  (schema.json: an app reads such values as no record and leaves them as they are). */
    link(row: number, name: string, target: Table | number, index?: number): number;
    rows(): IterableIterator<number>;
}
export declare function readValue(b: Uint8Array, o: number, f: Pick<Field, "type" | "size">, enc?: TextEncoding): Value;
export declare function writeValue(b: Uint8Array, o: number, f: Pick<Field, "type" | "size" | "name">, v: any, enc?: TextEncoding): void;
