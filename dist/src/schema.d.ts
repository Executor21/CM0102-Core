export declare const SUPPORTED_SCHEMA_VERSIONS: number[];
export type ScalarType = "s8" | "u8" | "s16" | "u16" | "s32" | "u32" | "s64" | "f32" | "f64";
export type FieldType = ScalarType | "text" | "date" | "link";
export interface SchemaField {
    name: string;
    offset: number;
    size: number;
    type: FieldType;
    count: number;
    target?: string;
    note?: string;
}
export interface SchemaRecord {
    size: number;
    fields: SchemaField[];
    note?: string;
}
export interface RatingField {
    name: string;
    scaled_when?: {
        equals?: number;
        below?: number;
    };
}
export interface RatingRule {
    type: string;
    ability: string;
    when_field: string;
    base: number;
    scale: number;
    raw_factor: number;
    square: number;
    times: number;
    add: number;
    min: number;
    max: number;
    scaled_ability: number;
    fields: RatingField[];
    note?: string;
}
export interface SchemaTable {
    note?: string;
    database?: {
        record: string;
        table_ids: number[];
    };
    save?: {
        record: string;
        parts: string[];
        ratings?: RatingRule;
        [k: string]: unknown;
    };
}
export interface Section {
    name: string;
    note?: string;
    value?: ScalarType;
    count?: ScalarType;
    record?: string;
    rows?: number;
    count_field?: string;
    group?: Section[];
    if_field?: string;
    if_at_least?: number;
    optional?: boolean;
}
export interface Schema {
    schema_version: number;
    editor_version?: string;
    byte_order: string;
    text_encoding: string;
    types: Record<string, {
        size: number;
        note?: string;
        parts?: SchemaField[];
    }>;
    records: Record<string, SchemaRecord>;
    tables: Record<string, SchemaTable>;
    database: {
        index_file: string;
        index_header: {
            size: number;
            fields: SchemaField[];
        };
        index_entries: number;
        index_entry: {
            size: number;
            fields: SchemaField[];
        };
        table_ids: {
            table_id: number;
            table: string;
            record: string;
            formats: number[];
        }[];
    };
    save: {
        header_size: number;
        entries_offset: number;
        max_entries: number;
        entry: {
            size: number;
            fields: SchemaField[];
        };
        stored_versions: number[];
        compressed_versions: number[];
        schema_mark: {
            part: string;
            field: string;
        };
        edited_part: {
            part: string;
        };
        own_parts: Record<string, SchemaRecord | string>;
        sectioned_parts: Record<string, {
            note?: string;
            sections: Section[];
        }>;
        [k: string]: unknown;
    };
    [k: string]: unknown;
}
export declare function scalarSize(t: ScalarType): number;
/** One field of a compiled record: `size` is the size of one element, `count` the elements. */
export interface Field {
    name: string;
    offset: number;
    type: FieldType;
    size: number;
    count: number;
    target?: string;
}
export interface RecordLayout {
    name: string;
    size: number;
    fields: Field[];
    byName: Map<string, Field>;
    /** the named record (schema.json named_records) whose fields these are, when there is one */
    namedAs?: string;
}
/** Checks a parsed schema.json and returns it typed. Throws when its version is not one this library reads. */
export declare function loadSchema(json: unknown): Schema;
/**
 * The layout of a record of the schema (records, or own_parts of a save, by name). Checks that the fields fit.
 *
 * schema.json from Bosman 0.8.10 on gives named_records: the same record with names for some of its unknown bytes
 * (nation_names_1: unknown_075 becomes several named fields). The layout takes the last (most complete) named record of
 * the record, so a table shows the named fields; the base record's field names that it split stay usable as aliases
 * (byName), so code written for an older schema.json still reads and writes the same bytes. `named: false` gives the
 * base record as it is.
 */
export declare function recordLayout(schema: Schema, name: string, opts?: {
    named?: boolean;
    dbNames?: boolean;
}): RecordLayout;
/** The rating rule of the player table (save form), or null when the schema has none. */
export declare function ratingRule(schema: Schema): RatingRule | null;
