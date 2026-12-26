import { Check } from "./validate";
export declare const REPORT_COLUMNS: readonly ["severity", "check", "finding", "file", "record", "field", "file_offset", "value", "table_size", "confidence", "correction", "side_effects", "explanation"];
export type ReportColumn = typeof REPORT_COLUMNS[number];
/** the words of the screen, so that the report has its language (what is missing stays English) */
export interface ReportTexts {
    columns?: Partial<Record<ReportColumn, string>>;
    checks?: Record<string, {
        title?: string;
        info?: string;
        fix?: string;
        sideEffects?: string;
    }>;
    severity?: Partial<Record<Check["level"], string>>;
    byHand?: string;
    /** the lines of a check as the screen shows them, in the order of Check.items */ items?: Record<string, string[]>;
}
export declare function edCheckReport(checks: Check[], file: string, texts?: ReportTexts): Promise<number>;
