import * as S from "./schema";
export interface Table {
    pos: number;
    name: string;
    tid: number;
    count: number;
    offset: number;
    version: number;
}
export type Member = [number, number];
export declare class Database {
    dir: string;
    index: Buffer;
    tables: Table[];
    byTid: Map<number, Table>;
    problems: string[];
    badFiles: Set<string>;
    layout: "v1" | "v2";
    L: S.Layout;
    sbuf: Buffer;
    tail: Buffer;
    nStaff: number;
    nNp: number;
    nPl: number;
    nPf: number;
    nbuf: Buffer;
    cbuf: Buffer;
    ncbuf: Buffer;
    nDom: number;
    nNat: number;
    names: Record<S.NameKind, Buffer>;
    nameList: Record<S.NameKind, string[]>;
    nations: string[];
    nationId: Map<string, number>;
    clubNames: string[];
    clubShort: string[];
    clubId: Map<string, number>;
    comps: string[];
    compId: Map<string, number>;
    dirty: Set<string>;
    /** other whole files to write on save() (same backup / journal / atomic replace), e.g. staff_history.dat from the editor */
    extra: Map<string, Buffer<ArrayBufferLike>>;
    private _members;
    constructor(dir: string);
    p(n: string): string;
    readFile(n: string): Buffer;
    private need;
    private validate;
    private loadStaff;
    get npOff(): number;
    get plOff(): number;
    get pfOff(): number;
    so(sid: number): number;
    /** offset of the 12 preference numbers of a person (favourite clubs 3, disliked clubs 3, favourite people 3, disliked people 3), or -1. The original
     *  database (157-byte people) keeps them inside the person's record; the databases of the Updater have a table of their own. */
    prefsOff(sid: number): number;
    /** offset of the player record of a staff member, or -1 */
    po(sid: number): number;
    /** offset of the non-player record of a staff member, or -1 */
    nOff(sid: number): number;
    hasNp(sid: number): boolean;
    private readNames;
    nameText(k: S.NameKind, idx: number): string;
    clubName(cid: number): string;
    nationName(i: number): string;
    compName(i: number): string;
    clubBuf(cid: number): [Buffer, number] | null;
    fullName(sid: number): string;
    members(): Map<number, Member[]>;
    resetMembers(): void;
    /** returns the 71 roster slots and the staff ids that did not fit */
    static buildRoster(members: Member[]): {
        slots: number[];
        failed: number[];
    };
    rosterSlots(cid: number): number[];
    /** Minimal roster edit: drop people who left (squad list closed up, order kept), place newcomers in the first free slot. */
    updateRoster(cid: number, members: Member[]): void;
    /** the roster section of a slot */
    static section(i: number): string;
    static sectionsHeld(slots: number[]): Map<number, Set<string>>;
    /** do the sections a person holds match what his job takes? */
    static sectionsFit(job: number, held: Set<string>): boolean;
    writeRoster(cid: number, slots: number[]): void;
    private derivedCounts;
    /** the club's stored list differs from what its people take: someone missing or extra, or someone in the places of another job */
    rosterDiffers(cid: number, members: Member[]): boolean;
    derivedProblems(): {
        rosters: number;
        names: number;
        nations: number;
    };
    /** Recomputes the club rosters (minimal edit) and the nation counters from the people (name weights are left alone). Call save() afterwards. */
    repairDerived(): {
        rosters: number;
        names: number;
        nations: number;
    };
    private nameMap;
    private nameBack;
    nameIndex(kind: S.NameKind, text: string, nation: number): number | null;
    /** appends one name record; the table grows in large steps (Buffer.concat for every new name copied the whole table each time) */
    private appendName;
    private nameNations;
    private rowNation;
    /** the runs of rows of each nation, in table order, as the game counts them (rows without a nation do not end a run) */
    nameRuns(kind: S.NameKind): Map<number, number[][]>;
    /** nations whose names are in several places of the table, so that the game uses only a small part of them */
    splitNames(kind: S.NameKind): {
        nation: number;
        runs: number[][];
        longest: number;
        total: number;
        used: number;
    }[];
    private writeNameNation;
    /** Puts the names of such nations right: the longest run keeps the nation and the other rows lose it. When no run has half of the names
     *  they are copied into one new run. No row moves, so everybody keeps his name. Returns the number of nations (per table). */
    repairNames(): number;
    private addName;
    /** copies rows to the end of the table as names of one nation, each text once */
    private copyNames;
    /** Gives a nation without names of its own the first and second names of another one, with their weights, in one run (East Germany gets those of Germany),
     *  so that the game can name its new players. People keep their name rows. Returns the number of new rows. */
    copyNationNames(from: number, to: number): number;
    /** Before many people are added: a nation that has no names yet, or fewer than it gets now (a new nation), gets them in one run. */
    reserveNames(want: {
        kind: S.NameKind;
        text: string;
        nation: number;
    }[]): void;
    /** Gives a name row another nation when that leaves the names of every nation together, else no nation (-1). Returns what was written. */
    setNameNation(kind: S.NameKind, i: number, nation: number): number;
    getName(kind: S.NameKind, text: string, nation: number): number;
    /** one person fewer uses this name: nothing to change, the name row keeps its weight (see derivedCounts) */
    dropName(_kind: S.NameKind, _idx: number): void;
    bumpNation(nid: number, delta: number): void;
    setIndex(tid: number, count?: number, offset?: number): void;
    syncIndex(): void;
    /** Writes only changed files (atomically). Returns the backup folder or null when nothing changed. */
    /** Builder: checked before every write (throws when the change would make the game stop at its start); `after` runs when the write is done */
    static guard: ((db: Database) => void) | null;
    static after: ((db: Database) => void) | null;
    save(backup?: boolean, keepJournal?: boolean): string | null;
}
/** marker file that exists while a write is in progress (or was interrupted) */
export declare const JOURNAL = "cm0102db_writing.json";
export declare function readJournal(dir: string): {
    backup: string;
    started: string;
    files: string[];
} | null;
export declare function clearJournal(dir: string): void;
