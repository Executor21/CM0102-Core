import { RatingRule, Schema } from "../schema";
export interface RatingContext {
    currentAbility: number;
    goalkeeper: number;
}
/** The fields stored relative to the current ability in a save */
export declare function relativeFields(r: Schema | RatingRule): string[];
export declare function isRelativeField(r: Schema | RatingRule, field: string): boolean;
/** true when the field uses a tenth of the ability for this player */
export declare function isScaled(r: Schema | RatingRule, field: string, goalkeeper: number): boolean;
/** The rating of a raw byte with the ability term `a` (the current ability, or its scaled form) */
export declare function ratingFromRaw(r: Schema | RatingRule, raw: number, a: number): number;
/** The ability term of a field for this player */
export declare function abilityTerm(r: Schema | RatingRule, field: string, p: RatingContext): number;
/** The 1-20 rating of a save's attribute byte as the game shows it. A field not stored relative is returned as it is. */
export declare function playerRating(r: Schema | RatingRule, field: string, raw: number, p: RatingContext): number;
/**
 * The raw s8 byte that shows `rating` for this player, for an editor: the middle of the bytes that give that rating.
 * Returns null when no byte gives it (a very high or very low current ability can put a rating out of reach).
 */
export declare function rawForRating(r: Schema | RatingRule, field: string, rating: number, p: RatingContext): number | null;
/** The lowest and highest rating a field can show for this player */
export declare function ratingRange(r: Schema | RatingRule, field: string, p: RatingContext): [number, number];
