import { Schema, RecordLayout } from "./schema";
import { Table } from "./table";
export interface ParsedSection {
    name: string;
    /** byte offset of the section in the part (of its count, when it has one) */
    offset: number;
    /** for a value section: its value; for a counted section: the count */
    value?: number | bigint;
    /** records: their layout, the offset of the first and the number of rows */
    layout?: RecordLayout;
    recordsOffset?: number;
    rows?: number;
    /** a group: one list of sections per repeat */
    repeats?: ParsedSection[][];
    /** false for an optional section the part ends before, or a section whose if_field condition fails */
    present: boolean;
}
export interface ParsedPart {
    name: string;
    sections: ParsedSection[];
    end: number;
}
/** Reads the layout of a sectioned part. Throws when the bytes do not match the sections exactly. */
export declare function parseSectionedPart(schema: Schema, partName: string, bytes: Uint8Array): ParsedPart;
/** A table over the records of one section (edits change the part's bytes in place) */
export declare function sectionTable(part: ParsedPart, bytes: Uint8Array, section: ParsedSection | string, onChange?: () => void): Table;
