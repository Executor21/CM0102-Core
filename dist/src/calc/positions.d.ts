export interface PositionRatings {
    goalkeeper: number;
    sweeper: number;
    defender: number;
    defensive_midfielder: number;
    midfielder: number;
    attacking_midfielder: number;
    attacker: number;
    wing_back: number;
    right_side: number;
    left_side: number;
    centre: number;
    free_role: number;
}
export declare const POSITION_FIELDS: (keyof PositionRatings)[];
/** a rating of 15 or more: the player can play there */
export declare const NATURAL = 15;
/** "GK", "D/DM RC", "AM/F LC" */
export declare function shortPosition(p: PositionRatings): string;
/** "Goalkeeper", "Defender/Defensive Midfielder (Right/Central)" */
export declare function fullPosition(p: PositionRatings): string;
/** The position ratings of a row of a player table */
export declare function positionRatingsOf(get: (field: string) => number): PositionRatings;
