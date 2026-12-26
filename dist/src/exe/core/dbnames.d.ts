export function setRoomAbove(n: any): void;
export const TABLES: string[];
export namespace LABEL {
    let club: string;
    let comp: string;
    let nation: string;
    let award: string;
    let colour: string;
    let continent: string;
}
export namespace HOW {
    let ref: string;
    let same: string;
    let place: string;
    let near: string;
    let similar: string;
    let guess: string;
}
export const SIGNATURE: "CM Start Year names 1";
export function pe(b: any): {
    base: number;
    secs: {
        vsize: number;
        va: number;
        rawSize: number;
        raw: number;
    }[];
} | null;
export function vaToOffset(b: any, va: any, info: any): any;
export function offsetToVa(b: any, off: any, info: any): any;
export function textAt(b: any, off: any): string | null;
export function findLabelSites(b: any): any[];
export function fold(s: any): any;
export function plain(s: any): any;
export function likeness(a: any, b: any): number;
export function align(a: any, b: any, like: any): Map<any, any>;
export function readDatabase(dir: any): {
    nationName(id: any): any;
};
export function readDatabaseWith(file: any): {
    nationName(id: any): any;
};
export function exeNames(b: any, N: any): {
    slots: any;
    readable: boolean;
    ours: boolean;
};
export function analyse(b: any, db: any, refs: any, N: any): {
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
export function areaState(b: any, N: any): "original" | "ours";
export function writeNames(input: any, names: any, N: any): {
    bytes: Uint8Array<ArrayBuffer>;
    places: number;
    used: number;
};
export function hasOurArea(b: any, N: any): boolean;
export function nickBlock(b: any): number[] | null;
export const SIGNATURE2: "CM Start Year names 2";
