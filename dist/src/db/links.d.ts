import type { Database } from "./database";
import * as S from "./schema";
export type LinkEffect = "none" | "kept" | "box" | "unused";
export type Target = "stadium" | "city" | "club" | "nation" | "continent" | "colour" | "comp" | "award" | "staff" | "player" | "non_player" | "preferences" | "first_name" | "second_name" | "common_name";
export interface Place {
    at: number;
    target: Target;
    effect: LinkEffect;
    label: string; /** a record cannot do without it, so it is never cleared */
    need?: boolean;
}
export interface Tbl {
    key: string;
    tid: number;
    file: string;
    size: number;
    places: Place[];
}
/** every table outside staff.dat that holds links */
export declare const TABLES: Tbl[];
/** the people, in both layouts of staff.dat */
export declare function staffPlaces(layout: S.LayoutName): Place[];
export declare const PREFS_PLACES: Place[], NP_PLACES: Place[];
/** every link outside staff.dat, for the test against the schema */
export declare const FILE_PLACES: {
    tid: number;
    file: string;
    size: number;
    places: Place[];
}[];
export type LinkTarget = "stadium" | "city" | "club";
export interface LinkPlace {
    file: string;
    size: number;
    at: number[];
}
/** the places outside staff.dat that hold the number of a record of `target`, one entry for each file */
export declare const placesTo: (target: Target) => LinkPlace[];
export declare const LINKS: Record<LinkTarget, LinkPlace[]>;
/** the new number of a link */
export type Move = (id: number) => number;
/** `n` new rows stand before row `from` of the old table (or behind its last row). A number past the end stays past the end. */
export declare const rowsAdded: (from: number, n: number) => Move;
/** the rows `ids` are gone: a link to one of them becomes `gone`, the later ones move up. `rows` = rows of the old table: numbers past its end stay as they are. */
export declare function rowsRemoved(ids: Iterable<number>, rows: number, gone: number | Move): Move;
/** Gives every link of one kind in one file its new number, in place. Returns how many changed. */
export declare function moveLinks(b: Buffer, place: LinkPlace, move: Move, start?: number, rows?: number): number;
/** the parts of staff.dat with links to `target`: where each begins and its rows */
export declare function staffParts(target: Target, layout: S.LayoutName, t: {
    nStaff: number;
    npOff: number;
    nNp: number;
    pfOff: number;
    nPf: number;
}): {
    place: LinkPlace;
    start: number;
    rows: number;
}[];
/** a file of the database as it will be saved: what was changed in memory, else the file on the disk (a copy). null: not there */
export declare function fileOf(db: Database, file: string): Buffer | null;
/** Gives every link to `target` in the whole database its new number (in memory: the caller saves). Returns how many changed in each file.
 *  `skip`: files whose links already have their new numbers. */
export declare function moveAllLinks(db: Database, target: Target, move: Move, skip?: string[]): Record<string, number>;
/** the links to one of `ids`, by the name of the place: "club.rival" -> how many */
export declare function countLinks(db: Database, target: Target, ids: Set<number>): Map<string, number>;
