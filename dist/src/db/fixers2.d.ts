import { Database } from "./database";
/** nation of a club without one: its division's nation, else the nation most of its people have */
export declare function guessClubNation(db: Database, dir: string, c: number): number;
/** clubs with no nation get one (see guessClubNation). Returns how many were fixed and how many stay (nobody to tell the nation from) */
export declare function fixClubNation(db: Database, dir: string): {
    fixed: number;
    left: number;
};
/**
 * People with a club job but no place at the club: a Player/Manager, Player/Assistant or Player/Coach whose job place is taken
 * becomes a plain player; whoever still has no place (squad of 50 full, second manager, sixth coach ...) leaves the club
 * (free agent, his job stays). Returns the numbers.
 */
export declare function fixNoPlace(db: Database): {
    demoted: number;
    released: number;
};
/** the people whose age at the start of the game is outside what the game accepts: [staff id, wanted age] */
export declare function dobOutOfRange(db: Database): [number, number][];
/** gives them the nearest age the game accepts (same day and month). The game's own age sum (day of the year after the start day,
 *  leap years numbered with their extra day) can put a birthday on the start day itself one year older, so the result is tried. */
export declare function fixDobRange(db: Database): number;
export declare function setupFixes(db: Database, dir: string): {
    remove: Set<number>;
    club: Map<number, string>;
};
export declare function skippedSetupLines(db: Database, dir: string): Set<number>;
export declare function fixSetupSkipped(db: Database, dir: string): number;
