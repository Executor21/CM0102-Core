export interface SwapRename {
    kind: "comp" | "award";
    from: string;
    to: string;
}
export interface SwapPatch {
    id: string;
    note: string;
    bytes: {
        at: number;
        old: string;
        new: string;
    }[];
}
export interface NationSwapArgs {
    /** the nation that has the place now (name in the database) */ slot: string;
    /** the nation that takes it (name in the database); when it has a place too, the two change places */ nation: string;
    /** other names for the competitions and awards: name the original exe looks for -> name in the database */ names?: Record<string, string>;
    /** the clubs of the new nation, best first (Old Nations: clubs of several nations came together); the others follow by division and reputation */ order?: number[];
    /** set by Adapt To CM0102 (places.ts), which has just made the database */ adapt?: SwapFromAdapt;
}
/** Adapt To CM0102 knows more than the database: the source it was made from, and the changes that its exe gets */
export interface SwapFromAdapt {
    /** changes of the exe so far (there is no builder_names.json) */ renames: {
        kind: string;
        from: string;
        to: string;
    }[];
    patches: SwapPatch[];
    /** clubs of the new nation, best first */ order: number[];
    /** competitions of the new nation as they were in the source database, by name (lower case) */ own: Map<string, {
        row: Buffer;
        history: Buffer[];
    }>;
    /** club_comp.dat of the CM0102 database: a competition that the league code needs and the database lacks is made like the one here */ refComps: Buffer;
}
export interface SwapCompetition {
    from: string;
    to: string;
    isNew: boolean;
}
export interface SwapSide {
    /** the nation that had the place */ slot: string;
    nation: string; /** whose league system it is in the original game */
    place: string;
    competitions: SwapCompetition[];
    awards: SwapCompetition[];
    /** the divisions with the clubs they get, best first */ divisions: {
        name: string;
        clubs: string[];
    }[];
    /** clubs that are made because the nation has too few */ newClubs: string[];
    /** clubs of the nation left without a division */ without: number;
}
export interface NationSwapPreview {
    sides: SwapSide[];
    renames: SwapRename[]; /** every change of the exe for swaps, the earlier ones too */
    patches: SwapPatch[];
    warnings: string[];
}
export interface NationSwapResult {
    notes: string[];
    backup: string;
    renames: SwapRename[];
    patches: SwapPatch[];
}
export interface SwapNationChoice {
    nation: string; /** whose league system it plays in now, "" = it has none */
    place: string;
    clubs: number; /** the nations it can change with */
    partners: string[];
}
export interface SwapChoices {
    nations: SwapNationChoice[];
    others: {
        nation: string;
        why: string;
    }[];
    divisions: {
        name: string;
        nation: string;
        clubs: number;
    }[];
}
export interface LeagueSwapPreview {
    a: string;
    b: string;
    toB: string[];
    toA: string[];
    warnings: string[];
}
/** true for the exe changes that belong to swaps (version 2.4 wrote "swap-nation:Holland>Israel", one for each swap) */
export declare const isSwapPatch: (id: string) => boolean;
/** everything that can really be chosen in the window: nations with the nations they can change with, and divisions that can change clubs */
export declare function swapChoices(dir: string): SwapChoices;
/** what a nation swap would change (nothing is written) */
export declare function previewNationSwap(dir: string, a: NationSwapArgs): NationSwapPreview;
/** a nation takes the place of another (or both change places) in the database; the caller keeps `renames` and `patches` for the exe */
export declare function swapNations(dir: string, a: NationSwapArgs): NationSwapResult;
/** reads the database again and looks for everything the league code needs; returns what is wrong */
export declare function checkSwap(dir: string, p: NationSwapPreview, adapt?: SwapFromAdapt): string[];
/** whose place a nation has: the nation of the original game, "" = it has no league that the program knows */
export declare function placeOfNation(dir: string, nation: string): string;
/** All clubs of a nation, best first, when `joined` have just come to it. The others keep the order of their divisions; a new one goes in front of the first
 *  club that is weaker than it and has only weaker ones behind it. */
export declare function orderWith(dir: string, nation: string, joined: number[]): number[];
/** Deals the clubs of a nation into the divisions of its league again, with the sizes that the league code needs. Competitions, awards and the exe stay as they are. */
export declare function redealLeague(dir: string, nation: string, order: number[]): {
    divisions: {
        name: string;
        clubs: string[];
    }[];
    without: number;
    backup: string;
};
/** which clubs would change places between two divisions of a nation */
export declare function previewLeagueSwap(dir: string, a: string, b: string): LeagueSwapPreview;
/** the clubs of two divisions of a nation change places; the divisions keep their sizes, so the exe does not change */
export declare function swapLeagues(dir: string, a: string, b: string): {
    notes: string[];
    backup: string;
};
