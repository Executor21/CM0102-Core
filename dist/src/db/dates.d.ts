import { isLeapYear } from "../calc/dates";
export declare const isLeap: typeof isLeapYear;
export declare function iso(y: number, m: number, d: number): string;
/** Same logic as the Transfer Tool (Date::validate + Date::get). "" = no date. */
export declare function dateGet(buf: Buffer, off: number): string;
export declare function dayOfYear(y: number, m: number, d: number): number;
export declare function dateSet(buf: Buffer, off: number, isoDate: string): void;
export declare function validParts(y: number, m: number, d: number): boolean;
/** Accepts YYYY-MM-DD, DD.MM.YYYY, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YY. Returns ISO. */
export declare function parseDate(input: string): string;
