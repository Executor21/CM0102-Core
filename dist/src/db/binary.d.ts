export type Kind = "i" | "h" | "b" | "B";
export declare function getK(kind: Kind, buf: Buffer, off: number): number;
export declare function setK(kind: Kind, buf: Buffer, off: number, v: number): void;
export declare class CMError extends Error {
    constructor(msg: string);
}
/** case-, accent- and whitespace-insensitive key (so "Atlético Sport Aviação" == "Atletico Sport Aviacao") */
export declare function norm(s: string): string;
/** even looser key: letters and digits a-z0-9 only (unknown / odd characters dropped) */
export declare function loose(s: string): string;
export declare function replaceFile(tmp: string, target: string): void;
