/** CMDateToString: Delphi quirk preserved (2 + Day, minus 1 for leap years). */
export function cmDateToString(d: any): string;
/** CMAge: Byte arithmetic like the original. */
export function cmAge(today: any, born: any): number;
export function shortPosition(p: any): string;
export function fullPosition(p: any): string;
export function contractTypeToStr(t: any): string;
export function transferStatusToStr(s: any): "Unknown" | "Transfer listed by club" | "Transfer listed by request" | "Listed for loan";
export function squadStatusToStr(s: any): string;
export function squadStatusToLongStr(s: any): string;
/** Index (0..8) of the squad status, or -1 */
export function squadStatusIndex(s: any): number;
/** Transfer status index (0 club, 1 request, 2 loan) or -1 */
export function transferStatusIndex(s: any): 0 | 2 | 1 | -1;
export const SQUAD_SHORT: string[];
