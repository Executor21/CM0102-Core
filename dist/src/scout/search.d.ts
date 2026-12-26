declare const _exports: {
    ATTRIBUTES: (string | number)[][];
    CONTRACT_OPTIONS: string[];
    TRANSFER_STATUS_OPTIONS: string[];
    SQUAD_STATUS_OPTIONS: string[];
    CONTRACT_TYPE_OPTIONS: string[];
    defaultCriteria: typeof defaultCriteria;
    buildPredicates: typeof buildPredicates;
    searchPlayers: typeof searchPlayers;
};
export = _exports;
declare function defaultCriteria(): {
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
declare function buildPredicates(c: any, db: any): {}[];
/** Runs the search. `onProgress(pct)` is optional. Returns an array of staff records. */
declare function searchPlayers(db: any, criteria: any, { onStatus, onProgress, yieldUI }?: {}): Promise<any[]>;
