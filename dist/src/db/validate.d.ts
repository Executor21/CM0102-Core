import { LinkFinding, LinkShift } from "./linkcheck";
/** stop: the game can stop with an error (or a new game cannot start); warn: the game plays but not as you expect; info: tidy-up */
export type Level = "stop" | "warn" | "info";
export interface Check {
    id: string;
    title: string;
    count: number;
    examples: string[]; /** every finding, one line each */
    items: string[];
    fix: string | null;
    info: string;
    level: Level;
    /** the link checks (linkcheck.ts): the exact place of each wrong link, and what the fix changes besides */ links?: LinkFinding[];
    shifts?: LinkShift[];
    sideEffects?: string;
}
/** the Windows-1252 bytes of a text that was saved as UTF-8, or null */
export declare function utf8Repair(t: Buffer): Buffer | null;
export type Target = "auto" | "original" | "bosman";
export declare function bosmanFolder(dir: string): string | null;
export declare function edValidate(dir: string, target?: Target): Check[];
/** which game folder the database sits in: "bosman" when a Bosman Edition game folder is found above it */
export declare function edGameTarget(dir: string): {
    bosman: boolean;
    folder: string;
};
export declare function edValidateFix(dir: string, ids: string[], target?: Target): {
    backup: string;
    done: Record<string, number>;
    checks: Check[];
};
