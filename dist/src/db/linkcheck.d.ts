import { Database } from "./database";
import { LinkTarget } from "./links";
import * as S from "./schema";
export type LinkEffect = "none" | "kept" | "box" | "unused";
export type LinkConfidence = "CONFIRMED" | "STRONGLY SUPPORTED" | "PROBABLE";
export type Target = LinkTarget | "nation" | "continent" | "colour" | "comp" | "award" | "staff" | "player" | "non_player" | "preferences" | "first_name" | "second_name" | "common_name";
/** one wrong link. `field` is a key of LINK_FIELDS; `offset` is the place in the file, `row` the number of the record in its table. */
export interface LinkFinding {
    file: string;
    row: number;
    record: string;
    field: string;
    offset: number;
    value: number;
    /** records that the target table has */ limit: number;
    effect: LinkEffect;
    confidence: LinkConfidence;
    /** the fix sets the link to "none" (false: it has to be chosen by hand) */ fixable: boolean;
    /** what the link shows or should show */ note?: string;
}
export type LinkCheckId = "links_box" | "links_kept" | "links_none" | "links_awards" | "links_awards_third" | "links_award_names" | "links_kind" | "links_two_clubs" | "links_shifted" | "links_np";
export interface LinkCheck {
    id: LinkCheckId;
    findings: LinkFinding[];
    shifts?: LinkShift[];
}
interface Place {
    at: number;
    target: Target;
    effect: LinkEffect;
    label: string; /** a record cannot do without it, so it is never cleared */
    need?: boolean;
}
/** the people, in both layouts of staff.dat */
export declare function staffPlaces(layout: S.LayoutName): Place[];
export declare const PREFS_PLACES: Place[], NP_PLACES: Place[];
/** every link outside staff.dat, for the test against the schema */
export declare const FILE_PLACES: {
    tid: number;
    file: string;
    size: number;
    places: Place[];
}[];
/**
 * CM Database Builder up to 2.9 took a city, a club or a stadium out of its table and did not move three kinds of links: the city of the
 * referees, the third place of the club competitions and the second stadium of the clubs. Every such link to a later record then names the
 * record after the right one. One such link looks as good as any other, but together they show it: in every database that we know nearly
 * all referees live in a city of their nation, nearly all second stadiums and third places belong to the nation too, and after the fault
 * most do not, until the numbers go back by one (two after two deletions...). `findShift` looks for the numbers of steps that fit best.
 */
export interface LinkShift {
    field: "official.city" | "comp_history.third" | "club.second_stadium"; /** links that are checked */
    links: number; /** links that seem moved */
    moved: number; /** the first number that seems moved, and the steps at the end of the table */
    from: number;
    steps: number;
    /** of the moved links that can be compared: in the right nation now, and after going back */ compared: number;
    fitNow: number;
    fitBack: number;
}
export declare function findShift(ids: number[], fits: (i: number, id: number) => boolean | null): Omit<LinkShift, "field"> | null;
export declare function linkChecks(db: Database): LinkCheck[];
/** Sets the wrong links of these checks to "no record" (in memory: the caller saves). Links that a record needs stay. Returns how many changed. */
export declare function fixLinks(db: Database, ids: Iterable<string>): number;
export type LinkLevel = "stop" | "warn" | "info";
export declare const LINK_TEXTS: Record<LinkCheckId, {
    title: string;
    level: LinkLevel;
    fix: string | null;
    info: string;
    sideEffects: string;
}>;
/** one line of text for a wrong link: where, which link, its number and what it shows */
export declare const findingText: (f: LinkFinding) => string;
export declare const shiftText: (s: LinkShift) => string;
export {};
