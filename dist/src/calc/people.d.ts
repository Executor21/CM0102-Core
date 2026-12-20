import { Table } from "../table";
import { CmDate } from "./dates";
import { RatingContext } from "./ratings";
export interface Tables {
    table(name: string): Table;
}
/** "Common" or "First Second", as the game shows a name */
export declare function staffName(t: Tables, staffRow: number, order?: "first second" | "second, first"): string;
/** The player row of a staff row, or -1 */
export declare function playerRowOf(t: Tables, staffRow: number): number;
/** The age of a staff member on a date (the game's rule, dates.ts ageOn) */
export declare function staffAge(t: Tables, staffRow: number, today: CmDate): number;
/** What the rating functions need of a player row */
export declare function ratingContext(players: Table, playerRow: number): RatingContext;
