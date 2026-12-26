import { SwapPatch } from "./swap";
/** the place that suits an old nation, and the names of its competitions there (Old Nations of CM Database Builder) */
export declare function placeFor(nation: string): {
    slot: string;
    names: Record<string, string>;
} | null;
export interface PlaceChoice {
    nation: string; /** whose place it takes */
    slot: string; /** clubs with 11 or more people */
    clubs: number;
    slotClubs: number; /** chosen unless the user says no: the nation that loses its place has fewer than 10 squads and this one at least 10 */
    on: boolean;
}
/** the nations of an old database that can take a place */
export declare function findPlaces(nationB: Buffer, clubB: Buffer): PlaceChoice[];
/** true for a name that the league code of one of these places looks for: Adapt leaves it with the exe's own name, the swap gives it the new one */
export declare function isPlaceName(slots: string[], name: string): boolean;
/** Is this a name that a competition of a nation in one of the places gets? No other nation may keep it (the 70-71 calls a Norwegian division "Hungarian Nemzeti Bajnokság II"). */
export declare function isGivenName(slots: string[], name: string): boolean;
/** Gives the places in a database that Adapt has just written. `src` = the original database, `refComps` = club_comp.dat of the CM0102 database.
 *  `renames` = the names that the exe looks for so far; returns the names and code changes to add. */
export declare function givePlaces(dataDir: string, src: string, refComps: Buffer, chosen: PlaceChoice[], renames: {
    kind: string;
    from: string;
    to: string;
}[], report: string[]): {
    renames: {
        kind: string;
        from: string;
        to: string;
    }[];
    patches: SwapPatch[];
};
