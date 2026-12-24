import { Database } from "./database";
export declare const NATION_REGION = 117;
export interface Zone {
    id: string;
    label: string;
    continent: string;
    need: number;
    have: number;
    exclude?: string[];
    code: string;
}
/** zones that have fewer nations than the qualifiers need, and the Concacaf region counts (6 Caribbean >= 25, 7 others >= 10) */
export declare function zoneProblems(db: Database, dir: string): string[];
/** gives nations that have no continent (kept as empty rows by old databases) the continent and the fields that go with it from the clean CM0102 database, for the zones that are short */
export declare function fixZones(db: Database, dir: string): {
    activated: number;
};
/** Irish leagues: the Premier Division only works with 10 or 12 clubs, the First Division with 9 to 12 (ire_prm, ire_first) */
export declare function irishProblems(db: Database): string[];
/** divisions with fewer clubs than the game's league needs: clubs of the same nation that play in no division and have no people move in */
export declare function fixShortDivisions(db: Database, dir: string): {
    filled: number;
    left: number;
};
