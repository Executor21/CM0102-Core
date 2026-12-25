import { Database } from "./database";
export type LoadLevel = "stop" | "warn" | "info";
export interface LoadCheck {
    id: string;
    title: string;
    items: string[];
    fix: string | null;
    info: string;
    level: LoadLevel;
}
export interface LoadContext {
    /** the database comes with its own (changed) game exe: the checks that depend on the original exe become warnings */
    ownExe?: boolean;
    exeNames?: string;
    /** number of keys the database renamed that its own exe looks for under the new name */
    renamedKeys?: number;
}
/** the ids that stop a new game and that the Builder runs before every save */
export declare const LOAD_CHECKS_BEFORE_SAVE: string[];
export declare function historyKeyProblems(db: Database): string[];
export declare function historyMoreProblems(db: Database): string[];
/** gives every competition that lacks a winner one history row (the same rule as Adapt's HISTORY step: the clubs of highest reputation of its division, nation or continent) */
export declare function fixHistoryWinners(db: Database, which: "hist_key" | "hist_more", /** year of the new rows (Import History: before the start of the game) */ year?: number): {
    added: number;
};
export declare function euroCfgClubProblems(db: Database, cfg: Buffer | null): string[];
export declare function nationalTeamProblems(db: Database): string[];
export declare function nationNoClubsProblems(db: Database): string[];
export declare function coachSlotProblems(db: Database): string[];
export declare function brazilStateProblems(db: Database): string[];
export declare function mlsProblems(db: Database): string[];
export declare function japanCupProblems(db: Database): string[];
export declare function sizeOpenNotes(db: Database): string[];
export declare function englishRepProblems(db: Database): string[];
/** raises those clubs to 1000, the reputation that Adapt gives its English fillers */
export declare function fixEnglishRep(db: Database): number;
export declare function neutralRefProblems(db: Database): string[];
/** all the load checks of the guide, in the order of the guide's table */
export declare function loadChecks(db: Database, dir: string, ctx?: LoadContext): LoadCheck[];
