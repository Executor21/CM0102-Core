declare const _exports: {
    cmDateToString: typeof cmDateToString;
    cmAge: typeof cmAge;
    shortPosition: typeof shortPosition;
    fullPosition: typeof fullPosition;
    contractTypeToStr: typeof contractTypeToStr;
    transferStatusToStr: typeof transferStatusToStr;
    squadStatusToStr: typeof squadStatusToStr;
    squadStatusToLongStr: typeof squadStatusToLongStr;
    squadStatusIndex: typeof squadStatusIndex;
    transferStatusIndex: typeof transferStatusIndex;
    SQUAD_SHORT: string[];
};
export = _exports;
/**
 * "D.M.YYYY". The month table follows the record's own leap flag, as the game's does. (The Delphi original used the table of 1900 for every
 * year, so January and February of a leap year came out a day early.) A day outside the year counts on, as in the original.
 */
declare function cmDateToString(d: any): string;
/** CMAge: Byte arithmetic like the original. */
declare function cmAge(today: any, born: any): number;
declare function shortPosition(p: any): string;
declare function fullPosition(p: any): string;
declare function contractTypeToStr(t: any): string;
declare function transferStatusToStr(s: any): "Listed for loan" | "Transfer listed by club" | "Transfer listed by request" | "Unknown";
/** Index (0..8) of the squad status, or -1 */
declare function squadStatusIndex(s: any): number;
declare const squadStatusToStr: (s: any) => string;
declare const squadStatusToLongStr: (s: any) => string;
/** Transfer status index (0 club, 1 request, 2 loan) or -1 */
declare function transferStatusIndex(s: any): -1 | 0 | 1 | 2;
