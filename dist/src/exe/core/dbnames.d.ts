declare const _exports: {
    setRoomAbove: typeof setRoomAbove;
    TABLES: string[];
    LABEL: {
        club: string;
        comp: string;
        nation: string;
        award: string;
        colour: string;
        continent: string;
    };
    HOW: {
        ref: string;
        same: string;
        place: string;
        near: string;
        similar: string;
        guess: string;
    };
    SIGNATURE: string;
    pe: typeof pe;
    vaToOffset: typeof vaToOffset;
    offsetToVa: typeof offsetToVa;
    textAt: typeof textAt;
    findLabelSites: typeof findLabelSites;
    fold: typeof fold;
    plain: typeof plain;
    likeness: typeof likeness;
    align: typeof align;
    readDatabase: typeof readDatabase;
    readDatabaseWith: typeof readDatabaseWith;
    exeNames: typeof exeNames;
    analyse: typeof analyse;
    areaState: typeof areaState;
    writeNames: typeof writeNames;
    hasOurArea: typeof hasOurArea;
    nickBlock: typeof nickBlock;
    SIGNATURE2: string;
};
export = _exports;
declare const setRoomAbove: (n: any) => void;
declare function pe(b: any): {
    base: number;
    secs: {
        vsize: number;
        va: number;
        rawSize: number;
        raw: number;
    }[];
} | null;
declare function vaToOffset(b: any, va: any, info: any): any;
declare function offsetToVa(b: any, off: any, info: any): any;
declare function textAt(b: any, off: any): string | null;
declare function findLabelSites(b: any): any[];
declare const fold: (s: any) => any;
declare function plain(s: any): any;
declare function likeness(a: any, b: any): number;
declare function readDatabaseWith(file: any): {
    nationName: (id: any) => any;
};
declare function readDatabase(dir: any): {
    nationName: (id: any) => any;
};
declare function hasOurArea(b: any, N: any): boolean;
declare function nickBlock(b: any): number[] | null;
declare function exeNames(b: any, N: any): {
    slots: any;
    readable: boolean;
    ours: boolean;
};
declare function align(a: any, b: any, like: any): Map<any, any>;
declare function analyse(b: any, db: any, refs: any, N: any): {
    slots: any;
    total: any;
    missing: any;
    readable: boolean;
    ours: boolean;
    notWritable: any;
    unknown: any;
    refs: any;
    short: {};
    rows: {
        [k: string]: any;
    };
    used: {
        [k: string]: any[];
    };
};
declare function areaState(b: any, N: any): "original" | "ours";
declare function writeNames(input: any, names: any, N: any): {
    bytes: Uint8Array<ArrayBuffer>;
    places: number;
    used: number;
};
