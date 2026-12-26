export type DeleteKind = "clubs" | "stadia" | "cities";
export interface DeleteOptions {
    /** stadiums and cities: everything that uses the deleted ones moves to this one (without it a used one is not deleted) */
    to?: number;
    /** clubs: "free" = the people of the club stay in the database without a club (without it a club with people is not deleted) */
    people?: "free";
}
/** why something cannot be deleted. `who`: the names (at most `MAX_WHO`) out of `n` */
export interface DeleteBlock {
    code: "key" | "code" | "people" | "winner" | "euro" | "division" | "league" | "used";
    id: number;
    name: string;
    n: number;
    who: string[];
    text: string;
}
/** what loses its link, or goes with it */
export interface DeleteEffect {
    code: "freed" | "moved" | "rival" | "favourite" | "career" | "places" | "second_stadium" | "nearby" | "referee" | "euro_line" | "setup_line" | "nation_empty";
    n: number;
    text: string;
}
export interface DeletePlan {
    kind: DeleteKind;
    items: {
        id: number;
        name: string;
    }[];
    to: {
        id: number;
        name: string;
    } | null;
    blocks: DeleteBlock[];
    effects: DeleteEffect[];
}
export interface DeleteResult {
    notes: string[];
    effects: DeleteEffect[];
    deleted: number;
    backup: string;
}
export declare const MAX_WHO = 12;
/** what the delete would do and why it cannot be done; nothing is written */
export declare function planDelete(dir: string, kind: DeleteKind, ids: number[], o?: DeleteOptions): DeletePlan;
/** Deletes the rows `ids` of one table. Refused (CMError with the first reason) when `planDelete` finds a block. */
export declare function deleteRows(dir: string, kind: DeleteKind, ids: number[], o?: DeleteOptions): DeleteResult;
