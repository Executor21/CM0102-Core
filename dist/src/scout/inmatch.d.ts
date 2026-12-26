declare const _exports: {
    FIELDS: string[];
    LABELS: {
        Acceleration: string;
        Aggression: string;
        Agility: string;
        Anticipation: string;
        Balance: string;
        Bravery: string;
        Corners: string;
        Crossing: string;
        Decisions: string;
        Dribbling: string;
        Finishing: string;
        FreeKicks: string;
        Handling: string;
        Heading: string;
        LongShots: string;
        Marking: string;
        Movement: string;
        OneOnOnes: string;
        PlayerPace: string;
        Passing: string;
        Penalties: string;
        Positioning: string;
        Reflexes: string;
        Stamina: string;
        Strength: string;
        Tackling: string;
        ThrowIns: string;
        Vision: string;
    };
    DEPENDENT: string[];
    dependent: typeof dependent;
    independent: typeof independent;
    value: typeof value;
    fmt: typeof fmt;
    setRelative: typeof setRelative;
};
export = _exports;
/** The app's names of the relative fields, in the order of the stored bytes (p.raw) */
declare function setRelative(list: any): void;
/**
 * In-match value of an ability dependent attribute.
 * @param {string} f CM Scout field name
 * @param {number} raw the stored (relative) byte
 * @param {number} ca current ability
 * @param {{age?:number, defensiveMidfielder?:number}} [ctx]
 */
declare function dependent(f: string, raw: number, ca: number, ctx?: {
    age?: number;
    defensiveMidfielder?: number;
}): number;
/** In-match value of an attribute that does not depend on the ability, from the number the game shows */
declare function independent(f: any, shown: any): number;
/**
 * In-match value of field `f` of a player record `p` (from a saved game), or null when it is not known (a database).
 * `age`: the player's age.
 */
declare function value(p: any, f: any, age: any): number | null;
/** One decimal, the way the columns show it */
declare const fmt: (v: any) => any;
