import { Database } from "./database";
export interface BlankOptions {
    eraseStaff: boolean;
    eraseHistory: boolean;
    /** together with eraseStaff: keep every person that is a player (with their staff record, if any) and remove only the people who are just staff */
    keepPlayers?: boolean;
    eraseOfficials?: boolean;
}
export declare const templateFile: (name: string) => Buffer;
interface Entry {
    name: string;
    tid: number;
    count: number;
    offset: number;
    version: number;
}
export declare function readIndex(b: Buffer): {
    head: Buffer;
    entries: Entry[];
};
export declare function writeIndex(head: Buffer, entries: Entry[]): Buffer;
/** keeps the people for whom keep() is true; the rest are removed and everybody is renumbered (staff.dat only; the history files must be reset by the caller) */
export declare function compactPeople(dir: string, keep: (db: Database, sid: number) => boolean, backup: boolean, remapFav: boolean, keepJournal?: boolean): {
    kept: number;
    removed: number;
    backup: string;
};
/** Deletes people from a database. The remaining people get new staff numbers; the career / competition history files (which refer to the old numbers) are replaced by placeholders. A backup is made first. */
export declare function deletePeople(dir: string, ids: number[]): {
    removed: number;
    remaining: number;
    backup: string;
};
export declare function createBlank(srcDir: string, outDir: string, opt: BlankOptions): {
    files: number;
    summary: string[];
};
export {};
