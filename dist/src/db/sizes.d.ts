import type { SwapPatch } from "./swap";
export interface SizeDivision {
    name: string;
    clubs: number; /** clubs that the game needs in the original exe / with the other size; null = no fixed number */
    normal: number | null;
    size: number | null; /** clubs that play in the original game */
    game: number | null;
}
export interface SizeChoice {
    place: string; /** the nation that plays in it now */
    nation: string; /** the season of the other sizes */
    season: string;
    divisions: SizeDivision[]; /** the exe that waits has the other sizes */
    on: boolean; /** why it cannot be changed, "" = it can */
    why: string;
}
export interface SizeArgs {
    place: string; /** true = sizes of 1980-81, false = sizes of the original game */
    on: boolean;
}
export interface SizeMove {
    club: string;
    from: string;
    to: string;
}
export interface SizeReport {
    place: string;
    nation: string;
    on: boolean;
    divisions: {
        name: string;
        before: number;
        after: number;
    }[];
    moves: SizeMove[];
    patch: SwapPatch;
    id: string;
}
/** true for the exe changes that belong to league sizes */
export declare const isSizePatch: (id: string) => boolean;
/** the places whose sizes are changed, from the ids of the exe changes that wait */
export declare const sizedPlaces: (ids: string[]) => string[];
/** how many clubs the league code needs in each changed division, by the name the original exe looks for (for CONFIG.divisionClubs) */
export declare function changedSizes(places: string[]): Map<string, number>;
/** the nations whose league sizes can change */
export declare function sizeChoices(dir: string): SizeChoice[];
/** what would change; nothing is written */
export declare function previewSizes(dir: string, list: SizeArgs[]): SizeReport[];
/** Moves the clubs, in one write. The caller puts the changes of the exe (`patch`) with the others, or takes them out when `on` is false. */
export declare function writeSizes(dir: string, list: SizeArgs[]): {
    reports: SizeReport[];
    backup: string;
};
