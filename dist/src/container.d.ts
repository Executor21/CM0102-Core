export declare const HEADER_SIZE = 268012;
export declare const ENTRIES_OFFSET = 12;
export declare const ENTRY_SIZE = 268;
export declare const MAX_PARTS = 1000;
export declare const NAME_SIZE = 260;
export interface SavePart {
    /** index in the header (-1 for a file inside a merged part) */
    index: number;
    name: string;
    /** size after decompression */
    size: number;
    /** offset in the file read (-1 for an added part) */
    offset: number;
    /** the stored bytes up to the next part (kept as they are for an unchanged part) */
    raw: Uint8Array;
    /** the decoded bytes, once read */
    data: Uint8Array | null;
    changed: boolean;
    /** the merged part that holds this file, for a virtual part */
    mergedIn: string | null;
}
export declare class SaveContainer {
    version: number;
    readonly unknown: number;
    private header;
    private list;
    private originalCompressed;
    constructor(file: Uint8Array);
    get compressed(): boolean;
    /** Store every part compressed (true) or as it is (false). Version 1 <-> 2, 3 <-> 4. */
    setCompressed(on: boolean): void;
    /** The parts in the header's order, then the files of merged parts */
    get parts(): readonly SavePart[];
    realParts(): SavePart[];
    find(name: string): SavePart | null;
    has(name: string): boolean;
    private need;
    /** The decoded bytes of a part (the same array each time: changing it and calling markChanged edits the part) */
    read(name: string): Uint8Array;
    markChanged(name: string): void;
    /** Replaces the bytes of a part (its size may change; the size of a table part must stay a whole number of rows) */
    write(name: string, data: Uint8Array): void;
    /** Adds a part after the others */
    add(name: string, data: Uint8Array): SavePart;
    /** The bytes of the saved game */
    toBytes(): Uint8Array;
    private addVirtual;
}
