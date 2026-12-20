export interface CmDate {
    day: number;
    year: number;
    leap: number;
}
export interface Ymd {
    year: number;
    month: number;
    day: number;
}
export declare function isLeapYear(y: number): boolean;
/** The date the record holds, as year / month / day. The month table follows the record's own leap flag, as the
 *  game's does. Returns null for a day outside the year (a field that holds no date). */
export declare function cmDateToYmd(d: CmDate): Ymd | null;
/** The record form of a date. Throws when the day does not exist. */
export declare function ymdToCmDate(year: number, month: number, day: number): CmDate;
export declare function isValidYmd(y: number, m: number, d: number): boolean;
/** true when the leap flag agrees with the year and the day lies in it */
export declare function isConsistentCmDate(d: CmDate): boolean;
/** -1, 0 or 1: the order of two dates (year, then day of the year, as the game compares them) */
export declare function compareCmDates(a: CmDate, b: CmDate): number;
/** "DD/MM/YYYY" (or the order you name), "" when the field holds no date */
export declare function formatCmDate(d: CmDate, order?: "dmy" | "mdy" | "ymd", sep?: string): string;
/** Reads DD/MM/YYYY, DD.MM.YYYY, DD-MM-YYYY, YYYY-MM-DD and DD.MM.YY (69-99 -> 19xx). */
export declare function parseDate(text: string): CmDate;
/**
 * Age in whole years on `today`, as the game shows it (database_get_staff_age, cm0102.exe 0x53ab90): the year
 * difference, less one when the birthday (day of the year) comes after today's day of the year; above 127 it is 127.
 * Note: the game compares days of the year, so when one of the two years is a leap year a birthday after
 * 28 February counts one day early or late.
 */
export declare function ageOn(born: CmDate, today: CmDate): number;
