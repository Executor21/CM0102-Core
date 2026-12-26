import { Database } from "./database";
export interface OldClub {
    id: number;
    name: string; /** the nation it most likely belongs to, "" = nothing says so */
    nation: string; /** what says so */
    why: "" | "titles" | "stadium" | "people";
    /** times it stands in a list of winners */ titles: number; /** the last of them, "Greek Cup 1980" */
    last: string; /** people who played for it, from the career histories */
    people: number;
    /** a club of that nation with a similar name: perhaps the same club today */ like: string;
}
/** every club without a nation, with the nation that fits */
export declare function clubsWithoutNation(dir: string): OldClub[];
/** A club without a nation gets one, in memory: the counter of the nation follows, a number that means nothing goes, and a club without reputation gets the lowest of its nation. */
export declare function wakeClub(db: Database, club: number, nation: number): void;
/** gives clubs their nation, as one change */
export declare function wakeClubs(dir: string, list: {
    club: number;
    nation: string;
}[]): {
    clubs: number;
    notes: string[];
    backup: string;
};
