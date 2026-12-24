import { Database } from "./database";
export declare function edLogAdd(dir: string, entry: {
    action: string;
    summary: string;
    backup?: string;
    backups?: string[];
    undoes?: string;
}): string;
/** the change that "Undo" would take back: the newest logged change that is not an undo and was not undone yet,
 *  provided everything after it was undone (so its backups still describe the files as they are now) */
export declare function edUndoInfo(dir: string): {
    id: string;
    when: string;
    action: string;
    summary: string;
    backups: string[];
} | null;
/** restores the backups of that change (newest first); the files as they were are kept in a new backup */
export declare function edUndo(dir: string, id: string): {
    undone: {
        id: string;
        when: string;
        action: string;
        summary: string;
        backups: string[];
    };
    backups: string[];
};
export declare function edLog(dir: string, limit?: number): any[];
export declare function edBackups(dir: string): {
    name: string;
    when: string;
    files: string[];
    bytes: number;
    what: string[];
}[];
export declare function cityNames(dir: string, db: Database): string[];
export declare function edStadiumList(dir: string, query?: string): any[];
/** "Name — City, Nation (#id)" for every stadium, as the stadium lists show them */
export declare function stadiumLabels(dir: string, db: Database, cities?: string[]): string[];
export declare function edStadiumLookups(dir: string): {
    stadiums: string[];
    cities: string[];
};
export declare function edStadiumSave(dir: string, sid: number, f: Record<string, string>): {
    ok: boolean;
    errors: string[];
    backup: string;
};
/** the weather regions of weather.cfg in the database folder: "<n> <name>" lines; [] when the file is not there */
export declare function edWeatherRegions(dir: string): {
    id: number;
    name: string;
}[];
export declare function edCityList(dir: string): any[];
export declare function edCitySave(dir: string, cid: number, f: Record<string, string>): {
    ok: boolean;
    errors: string[];
    backup: string;
};
export declare function edAwardList(dir: string): {
    award_id: number;
    name: string;
    history: number;
}[];
export declare function edAwardGet(dir: string, aid: number): {
    award_id: number;
    name: string;
    history: any[];
};
/** names of everybody, "Name (id N)", for the person pickers */
export declare function edPeopleIndex(dir: string): string[];
export declare function edAwardSave(dir: string, aid: number, f: Record<string, string>, history?: {
    year: string | number;
    places: {
        person: string;
        value: string | number;
    }[];
}[]): {
    ok: boolean;
    errors: string[];
    backup: string;
};
export declare const OF_ATTR: [string, number][];
export declare function edOfficialList(dir: string, query?: string): any[];
export declare function edOfficialGet(dir: string, id: number): any;
export declare function edOfficialSave(dir: string, id: number, f: Record<string, string>): {
    ok: boolean;
    errors: string[];
    backup: string;
};
export declare function edColours(dir: string): {
    colour_id: number;
    name: string;
    r: number;
    g: number;
    b: number;
}[];
export declare function edColourSave(dir: string, id: number, f: Record<string, string>): {
    ok: boolean;
    errors: string[];
    backup: string;
};
/** kit colours, favourite / disliked people and rivals of a club */
export declare function edClubExtras(dir: string, cid: number): {
    kit: Record<string, number>;
    colours: {
        colour_id: number;
        name: string;
        r: number;
        g: number;
        b: number;
    }[];
    favourite: string[];
    disliked: string[];
    rivals: string[];
};
export declare function edClubExtrasSave(dir: string, cid: number, f: {
    kit?: Record<string, number>;
    favourite?: string[];
    disliked?: string[];
    rivals?: string[];
}): {
    ok: boolean;
    errors: string[];
    backup: string;
};
export declare function edClubSetStadium(dir: string, cid: number, stadium: string): {
    ok: boolean;
    errors: never[];
    backup: string;
};
export declare function edDuplicates(dir: string): {
    staff_id: number;
    name: string;
    first_name: string | number;
    second_name: string | number;
    common_name: string | number;
    dob: string | number;
    nation: string | number;
    club: string | number;
    job: string;
    ca: string | number;
    pa: string | number;
    value: string | number;
    contract_end: string | number;
    history: number;
    player: boolean;
    staff: boolean;
}[][];
/** the same side-by-side data for any groups of people (the similar-names search uses it) */
export declare function edPeopleCards(dir: string, groups: number[][]): {
    staff_id: number;
    name: string;
    first_name: string | number;
    second_name: string | number;
    common_name: string | number;
    dob: string | number;
    nation: string | number;
    club: string | number;
    job: string;
    ca: string | number;
    pa: string | number;
    value: string | number;
    contract_end: string | number;
    history: number;
    player: boolean;
    staff: boolean;
}[][];
/** keeps one person, moves the others' career history to them (if asked) and deletes the others */
export declare function edMerge(dir: string, keep: number, remove: number[], moveHistory: boolean): {
    moved: number;
    removed: number;
    remaining: number;
    historyRemoved: number;
    titlesCleared: number;
    backup: string;
};
/** many duplicate groups at once: in each group keep the person at position `which` (0 = first, 1 = second, by staff_id)
 *  and delete the others; their career history moves to the one kept when asked. One history write, one delete. */
export declare function edMergeMany(dir: string, groups: number[][], which: number, moveHistory: boolean): {
    moved: number;
    groups: number;
    skipped: number;
    removed: number;
    remaining: number;
    historyRemoved: number;
    titlesCleared: number;
    backup: string;
};
/** removes career history lines: of the given people (all their lines), or only the lines with the given indexes
 *  in the file order (`lines`, from readHistory). One backup. */
export declare function edHistoryDelete(dir: string, people: number[], onlyBadYears?: boolean): {
    ok: boolean;
    removed: number;
    backup: string;
};
