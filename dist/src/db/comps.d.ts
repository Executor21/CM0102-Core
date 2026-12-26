export interface CompBytes {
    at: number;
    old: string;
    new: string;
}
/** a change of the exe that waits for Make Game Exe; `data` is what the user chose, so that the window can show it again */
export interface CompPatch {
    id: string;
    note: string;
    bytes: CompBytes[];
    data?: unknown;
}
/** game = as the game has it; single = one game with extra time and penalties; penalties = one game with penalties at once; replay = a second game; legs = two games, away goals count; legsPlain = two games without away goals */
export type RoundFormat = "game" | "single" | "penalties" | "replay" | "legs" | "legsPlain";
export interface CupState {
    /** the cup is not played */ off?: boolean; /** another number of clubs, 0 = that of the game */
    shape?: number; /** one for each round; none = all as in the game */
    formats?: RoundFormat[];
    /** pounds for the winner and the loser of a tie, for each round */ money?: [number, number][];
    seeded?: boolean; /** the club of the lower division plays at home */
    lowerHome?: boolean;
}
export interface PlaceChoice {
    place: string; /** the nation that plays in it now */
    nation: string;
    divisions: string[]; /** up, play-off for going up, play-off for going down, down */
    game: number[][];
    options: {
        name: string;
        places: number[][];
    }[]; /** the option that waits for the exe, -1 = the game's own */
    on: number;
    why: string;
}
export interface CupRound {
    round: number;
    clubs: number;
    game: string;
    formats: RoundFormat[];
    money: [number, number];
}
export interface CupChoice {
    key: string;
    place: string;
    nation: string;
    name: string;
    groups: boolean;
    canStop: boolean; /** the draw can be changed */
    canSeed: boolean;
    shapes: {
        name: string;
        why: string; /** the money of the game is shares of a fund: `money` holds the averages */
        shares: boolean;
        rounds: CupRound[];
    }[];
    state: CupState;
    changed: boolean;
    why: string;
}
export declare const isPlacePatch: (id: string) => boolean;
export declare const isCupPatch: (id: string) => boolean;
export declare const placePatchId: (place: string) => string;
export declare const cupPatchId: (key: string) => string;
export declare function placeChoices(dir: string, patches: CompPatch[]): PlaceChoice[];
/** the option of a place that the waiting changes hold, whoever put it there (the Time Machine sets England and Italy) */
export declare function placeOn(place: string, patches: CompPatch[]): number;
/** the change of the exe for an option of a place, null = the game's own numbers */
export declare function placePatch(place: string, option: number, nation?: string): CompPatch | null;
export declare function cupStates(patches: CompPatch[]): Map<string, CupState>;
/** `sized`: the places whose League Sizes are changed */
export declare function cupChoices(dir: string, patches: CompPatch[], sized: string[]): CupChoice[];
/** The change of the exe for a cup, null = the cup of the game. Every value is checked: only what the game was seen to play comes out. */
export declare function cupPatch(key: string, state: CupState, cupName?: string): CompPatch | null;
/** The German Cup fills its list with clubs of the lower divisions first, up to a fixed number, then with all clubs of the two Bundesligas. The number has to leave exactly their places
 *  free: it follows the size of the Second Division and the size of the cup. null = as in the original exe. */
export declare function germanCupFilling(states: Map<string, CupState>, sized: string[]): CompPatch | null;
