/** Attribute search fields: key, dialog label, record ('p' player / 's' staff), field, dialog tab/column */
export const ATTRIBUTES: (string | number)[][];
export const CONTRACT_OPTIONS: string[];
export const TRANSFER_STATUS_OPTIONS: string[];
export const SQUAD_STATUS_OPTIONS: string[];
export const CONTRACT_TYPE_OPTIONS: string[];
export function defaultCriteria(): {
    name: string;
    age: number[];
    nation: number;
    euNational: boolean;
    based: number;
    division: number;
    pos: {
        goalkeeper: boolean;
        defender: boolean;
        midfielder: boolean;
        attacker: boolean;
        sweeper: boolean;
        defensiveMidfielder: boolean;
        attackingMidfielder: boolean;
        wingBack: boolean;
        freeRole: boolean;
        leftSide: boolean;
        central: boolean;
        rightSide: boolean;
    };
    ability: number[];
    potential: number[];
    negativePotential: {
        minus2: boolean;
        minus1: boolean;
    };
    scoutRating: number[];
    bestRole: number[];
    roles: number[][];
    homeRep: number[];
    currentRep: number[];
    worldRep: number[];
    clubRep: number[];
    contract: number;
    bosman: boolean;
    notTransferArranged: boolean;
    nonPromotion: {
        on: boolean;
        active: boolean;
    };
    relegation: {
        on: boolean;
        active: boolean;
    };
    nonPlaying: {
        on: boolean;
        active: boolean;
    };
    minimumFee: boolean;
    releaseFee: number[];
    transferStatus: number;
    squadStatus: number;
    contractType: number;
    value: number[];
    wage: number[];
    attrs: {};
};
/**
 * Builds the list of predicates for the active criteria.
 * Behaviour notes (vs. the Delphi original): a maximum of 0 on Age / Release Fee / Value / Wage means "no upper limit"
 * (the original removed every player when only a minimum was entered).
 */
export function buildPredicates(c: any, db: any): {}[];
/** Runs the search. `onProgress(pct)` is optional. Returns an array of staff records. */
export function searchPlayers(db: any, criteria: any, { onStatus, onProgress, yieldUI }?: {}): Promise<any[]>;
