import { Row } from "./rows";
export interface ClubListRow {
    club_id: number;
    name: string;
    nation: string;
    division: string;
    reputation: number;
    cash: number;
    players: number;
    staff: number;
}
export declare function edClubList(dir: string, query: string, filter?: {
    nation?: string;
    division?: string;
    conds?: {
        field: string;
        op: string;
        value: string;
    }[];
}, sort?: string, desc?: boolean, offset?: number, limit?: number): {
    total: number;
    rows: ClubListRow[];
};
export declare function edClubGet(dir: string, cid: number): {
    club_id: number;
    row: Row;
    stadium: {
        name: string;
        capacity: number;
        seating: number;
    } | null;
    rivals: string[];
    roster: {
        name: string;
        limit: number;
        people: {
            staff_id: number;
            name: string;
            job: string;
            player: boolean;
        }[];
    }[];
    failed: {
        staff_id: number;
        name: string;
        job: string;
    }[];
    titles: {
        competition: string;
        year: number;
        place: number;
    }[];
    meta: {
        name: string;
        lo: number;
        hi: number;
    }[];
};
export declare function edClubLookups(dir: string): {
    divisions: string[];
};
/** fields: long_name, short_name, nation, division, last_division, reserve_division, reputation, and the CLUB_FIELDS numbers */
export declare function edClubSave(dir: string, cid: number, fields: Record<string, string>): {
    ok: boolean;
    errors: string[];
    backup: string;
};
export declare function edNationList(dir: string, query?: string): any[];
export declare function edNationGet(dir: string, nid: number): any;
export declare function edNationSave(dir: string, nid: number, fields: Record<string, string>): {
    ok: boolean;
    errors: string[];
    backup: string;
};
type CompKind = "club" | "nation";
export declare function edCompList(dir: string, kind: CompKind, query?: string): any[];
interface HistEntry {
    year: number;
    winner: string;
    runner_up: string;
    third: string;
}
export declare function edCompGet(dir: string, kind: CompKind, comp: number): {
    comp_id: number;
    kind: CompKind;
    name: string;
    short_name: string;
    three: string;
    nation: string;
    reputation: number;
    history: HistEntry[];
    teams: string[];
    have: number;
    need: number;
    reserve: number;
};
export declare function edNationalTeams(dir: string): string[];
/** names, reputation and (when given) the complete new history of one competition */
export declare function edCompSave(dir: string, kind: CompKind, comp: number, fields: Record<string, string>, history?: {
    year: string | number;
    winner: string;
    runner_up: string;
    third: string;
}[]): {
    ok: boolean;
    errors: string[];
    backup: string;
};
/** two clubs exchange divisions (the way to promote / relegate between leagues that take a fixed number of clubs) */
export declare function edClubSwapDivision(dir: string, a: number, bName: string): {
    ok: boolean;
    errors: string[];
    backup: string;
    a?: undefined;
    b?: undefined;
} | {
    ok: boolean;
    errors: never[];
    backup: string;
    a: {
        club: string;
        division: string;
    };
    b: {
        club: string;
        division: string;
    };
};
export {};
