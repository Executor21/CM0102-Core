/** The attributes (CM Scout field names) that have an in-match value of their own, in the order of LABELS */
export const FIELDS: string[];
export namespace LABELS {
    let Acceleration: string;
    let Aggression: string;
    let Agility: string;
    let Anticipation: string;
    let Balance: string;
    let Bravery: string;
    let Corners: string;
    let Crossing: string;
    let Decisions: string;
    let Dribbling: string;
    let Finishing: string;
    let FreeKicks: string;
    let Handling: string;
    let Heading: string;
    let LongShots: string;
    let Marking: string;
    let Movement: string;
    let OneOnOnes: string;
    let PlayerPace: string;
    let Passing: string;
    let Penalties: string;
    let Positioning: string;
    let Reflexes: string;
    let Stamina: string;
    let Strength: string;
    let Tackling: string;
    let ThrowIns: string;
    let Vision: string;
}
/** Attributes that depend on the ability: [CM Scout field, label] in the order of the stored bytes (core RELATIVE) */
export const DEPENDENT: string[];
/**
 * In-match value of an ability dependent attribute.
 * @param {string} f CM Scout field name
 * @param {number} raw the stored (relative) byte
 * @param {number} ca current ability
 * @param {{age?:number, defensiveMidfielder?:number}} [ctx]
 */
export function dependent(f: string, raw: number, ca: number, ctx?: {
    age?: number;
    defensiveMidfielder?: number;
}): number;
/** In-match value of an attribute that does not depend on the ability, from the number the game shows */
export function independent(f: any, shown: any): number;
/**
 * In-match value of field `f` of a player record `p` (from a saved game), or null when it is not known (a database).
 * `age`: the player's age.
 */
export function value(p: any, f: any, age: any): number | null;
/** One decimal, the way the columns show it */
export function fmt(v: any): any;
/** The app's names of the relative fields, in the order of the stored bytes (p.raw) */
export function setRelative(list: any): void;
