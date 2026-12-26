declare const _exports: {
    scoutPlayer: typeof scoutPlayer;
    bestRating: typeof bestRating;
    scoutRatingDbl: typeof scoutRatingDbl;
    scoutRating: typeof scoutRating;
    fixed2: typeof fixed2;
    setDecimalSeparator: typeof setDecimalSeparator;
};
export = _exports;
declare function scoutPlayer(staff: any): void;
/** Returns {value, label} where label is G/D/DM/M/AM/W/A or ? */
declare function bestRating(staff: any): {
    value: number;
    label: string;
};
declare const scoutRatingDbl: (staff: any) => number;
declare function setDecimalSeparator(s: any): void;
declare const fixed2: (v: any) => any;
declare function scoutRating(staff: any): string;
