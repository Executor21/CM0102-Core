import { Row } from "./rows";
import { InRow } from "./importer";
export declare const DATE_COLS: Set<string>;
/** ISO (YYYY-MM-DD) -> DD/MM/YYYY; anything else is returned unchanged */
export declare function dmy(v: string): string;
/** how the last CSV file was read; the import adds a note when it was not UTF-8 */
export declare let lastCsvEncoding: string;
/** UTF-8 (with or without BOM) when valid; otherwise an ANSI file (Excel "CSV") is read as Windows-1253 (Greek) or Windows-1252 (Western), whichever gives more letters of that script */
export declare function decodeCsv(buf: Buffer): string;
export type Delimiter = ";" | "," | "\t";
export declare function parseCsv(text: string): string[][];
export declare function readTable(path: string, onRows?: (n: number) => void): Promise<{
    cols: string[];
    rows: InRow[];
}>;
export interface ColGroup {
    key: string;
    color: string;
    level: number;
}
/** which block of columns a column belongs to (header colour + Excel outline level, so blocks can be collapsed) */
export declare function groupOf(c: string): ColGroup;
export interface RowStyle {
    fill?: string;
    cells?: Set<string>;
}
export interface WriteOptions {
    onProgress?: (done: number, total: number) => void;
    rowStyle?: (index: number) => RowStyle | undefined;
    sheets?: {
        name: string;
        cols: string[];
        rows: Row[];
    }[];
}
export declare function writeTable(path: string, cols: string[], rows: Row[], delimiter?: Delimiter, sheetName?: string, opts?: WriteOptions): Promise<void>;
