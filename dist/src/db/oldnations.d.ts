export interface OldNationChoice {
    key: string;
    name: string; /** the nation that gets the name, "" = none */
    today: string;
    /** ready: not done yet; named: it has its name, but nations of today can still come to it; done: nothing to do; no: not possible */ state: "ready" | "named" | "done" | "no";
    why: string;
    parts: {
        name: string;
        clubs: number;
        people: number;
    }[];
    clubs: number; /** names of its competitions and awards that would change */
    names: {
        kind: "comp" | "award";
        from: string;
        to: string;
    }[];
    /** the nation whose place in the game suits it, when it has no league of its own */ place: string;
}
export interface OldNationArgs {
    key: string; /** the nations of today that belonged to it come to it */
    merge?: boolean; /** competitions and awards get their old names */
    rename?: boolean; /** other names: present name -> new name */
    names?: Record<string, string>;
    /** it takes the league of `place` */ league?: boolean;
}
export interface OldNationRename {
    kind: "nation" | "comp" | "award";
    from: string;
    to: string;
}
export interface OldNationResult {
    nation: string;
    renames: OldNationRename[]; /** clubs that came to it */
    joined: number[]; /** the nation that lost clubs to it (Germany, when East Germany is made) */
    source: string;
    clubs: number;
    people: number;
    cities: number;
    competitions: number;
    titles: number;
    parts: string[]; /** competitions that still belong to a nation that gave its clubs but has a place in the game */
    left: string[];
    notes: string[];
    backup: string;
}
/** every old nation and what can be done with it in this database */
export declare function oldNationChoices(dir: string): OldNationChoice[];
/** Writes one old nation, as one change of the database. `before` is called with everything that goes outside the database, before anything is written:
 *  the names that the exe has to look for, and the text of euro.cfg (null = it stays as it is). */
export declare function writeOldNation(dir: string, a: OldNationArgs, before?: (renames: OldNationRename[], euro: string | null) => void): OldNationResult;
/** the competitions of nations that have no clubs any more come to the nation that has them (after their place in the game has changed hands) */
export declare function takeCompetitions(dir: string, nation: string, parts: string[]): {
    competitions: number;
    backup: string;
};
