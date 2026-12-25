export type MoveWhat = "clubcomps" | "nationcomps" | "awards" | "births" | "contracts" | "careers";
export interface MoveArgs {
    years: number;
    what: MoveWhat[];
    /** whose dates: everything, a nation (competitions and awards of the nation, people who have it as their first nation), a club (its people), or one competition or award by name */
    scope: "all" | "nation" | "club" | "one";
    name?: string;
}
export interface MovePart {
    what: MoveWhat; /** records that move */
    count: number;
    of: number; /** first and last year */
    before: string;
    after: string;
    examples: {
        name: string;
        before: string;
        after: string;
    }[];
}
export interface MovePlan {
    parts: MovePart[];
    warnings: string[];
}
/** what would move; nothing is written */
export declare function previewMoveDates(dir: string, a: MoveArgs): MovePlan;
export declare function moveDates(dir: string, a: MoveArgs): {
    notes: string[];
    backup: string;
    plan: MovePlan;
};
