declare const FILES: {
    readonly club: "club_comp_history.dat";
    readonly nation: "nation_comp_history.dat";
    readonly award: "staff_comp_history.dat";
};
type Kind = keyof typeof FILES;
export interface HistoryArgs {
    /** year in which the game starts: later seasons go, earlier ones are filled in. Empty: the last holders stay and only the years before them are filled in */ start?: number;
    /** also put rows right that say something else than the file (only rows that the file marks as checked, or all when it marks none) */ correct?: boolean;
    /** leave out rows that the file marks as not confirmed by a second source */ onlyChecked?: boolean;
    /** default: both */ competitions?: boolean;
    awards?: boolean;
}
export interface HistoryLine {
    name: string;
    kind: Kind; /** years moved: stored = real + shift */
    shift: number;
    added: number;
    filled: number;
    corrected: number;
    removed: number;
    before: string;
    after: string;
    changed: boolean;
}
export interface HistoryPlan {
    lines: HistoryLine[];
    added: number;
    filled: number;
    corrected: number;
    removed: number;
    people: number;
    linked: number;
    /** clubs and teams of the file that the database does not have, with the number of rows that were left out for them */ missing: {
        name: string;
        rows: number;
        competition: string;
    }[];
    /** competitions and awards of the file that the database does not have */ unknown: string[];
    /** competitions whose rows do not match those of the file: nothing was taken from it */ skipped: string[];
    /** last holders that the database does not have, and who is the last one instead */ holders: {
        competition: string;
        wanted: string;
        year: number;
        instead: string;
    }[];
    notes: string[];
}
interface FileRow {
    name: string;
    year: number;
    who: string[];
    points: number[];
    host: string; /** 1 confirmed, 0 not marked, -1 not confirmed or doubtful */
    check: number;
}
interface FileData {
    comps: FileRow[];
    awards: FileRow[];
    marked: boolean; /** rows of a list of known faults (competition|real year): only those are put right when the file has such a list */
    faults: Set<string> | null;
}
export declare function readHistoryFile(file: string): Promise<FileData>;
export declare function openAtStart(name: string, nation: string): boolean;
/** what Import History would do; nothing is written */
export declare function previewHistory(dir: string, file: string, a?: HistoryArgs): Promise<HistoryPlan>;
/** writes it, as one change */
export declare function importHistory(dir: string, file: string, a?: HistoryArgs): Promise<{
    notes: string[];
    backup: string;
    plan: HistoryPlan;
}>;
export {};
