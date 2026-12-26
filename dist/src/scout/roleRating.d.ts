declare const _exports: {
    ROLES: string[][];
    ATTRS: (string | number)[][];
    DEFAULT_LIMIT: number;
    DEFAULT_WEIGHTS: {
        GK: number[];
        D: number[];
        WB: number[];
        DM: number[];
        M: number[];
        W: number[];
        AM: number[];
        F: number[];
        S: number[];
    };
    setSettings: typeof setSettings;
    getSettings: typeof getSettings;
    defaults: typeof defaults;
    normalize: typeof normalize;
    compute: typeof compute;
    bestValue: typeof bestValue;
    bestText: typeof bestText;
    fmt: typeof fmt;
    setDecimalSeparator: typeof setDecimalSeparator;
    eligibleRoles: typeof eligibleRoles;
};
export = _exports;
declare function normalize(s: any): {
    limit: number;
    weights: any;
};
declare function setSettings(s: any): void;
declare function getSettings(): any;
declare function defaults(): {
    limit: number;
    weights: any;
};
declare function eligibleRoles(p: any): boolean[];
/** Returns {ratings:[one number 0-100 per role], eligible:[one bool per role], best:index or -1, bestValue} (cached per player and settings version). */
declare function compute(staff: any): any;
declare const bestValue: (staff: any) => any;
declare const setDecimalSeparator: (s: any) => void;
declare const fmt: (v: any) => any;
declare function bestText(staff: any): string;
