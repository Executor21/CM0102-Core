import { Database } from "./database";
export declare const GAME_YEAR = 2001;
/** born in this year or later = may play for an under-21 side */
export declare const U21_FIRST_YEAR: number;
/** the game tops a squad up to this many (0x90d469) */
export declare const FILL_TO = 15;
/** fewer than this many players that can play = match_eng 612 / 652 */
export declare const MIN_TEAM = 11;
/** nations with more people than this get no virtual under-21 players (0x90dd5d) */
export declare const NO_VIRTUAL_ABOVE = 500;
/** people (staff rows) by first nationality */
export declare function staffByNation(db: Database): Int32Array;
export interface U21Problem {
    nation: number;
    name: string;
    staff: number;
    u21: number;
}
/** nations whose under-21 side the game cannot top up (more than 500 people) and that have fewer than FILL_TO players born in 1980 or later */
export declare function u21Problems(db: Database, above?: number): U21Problem[];
export interface ReserveShort {
    club: number;
    name: string;
    nation: number;
    reserve: string;
    players: number;
}
/**
 * Clubs that have a reserve side (a reserve division, club.dat +96) and a nation, whose list holds 1 to 10 players: a reserve match
 * needs 11 who can play, and 3 of them at most over 21 (Bosman Edition faults F009, F010: "match_eng..cpp 612 / 652"; its changelog 0.6.x
 * "A reserve side with fewer than 11 fit players"). The game tops an AI club up to 15 with virtual players, so this is a warning;
 * a club with an empty list is left out (all its players are made up at the start).
 */
export declare function reserveShortProblems(db: Database): ReserveShort[];
/** Tops those lists up to FILL_TO with young players of the club's nation. */
export declare function fixReserveShort(db: Database): {
    added: number;
    clubs: number;
};
export interface DivNoNation {
    club: number;
    name: string;
    division: string;
    players: number;
    nation: number;
}
/** Clubs in a division that have no nation: the game takes everybody out of them at the load and cannot top them up (0x90db33; Bosman F084, F085). */
export declare function divNoNationProblems(db: Database, dir: string): DivNoNation[];
/** A club in a division with no nation gets the nation of its division (competition record +93). Returns how many; the rest have a division without a nation. */
export declare function fixDivNoNation(db: Database, dir: string): {
    fixed: number;
    left: number;
};
/** clubs (also national teams) whose first-team list holds the same person more than once: [club name, names] */
export declare function squadTwice(db: Database): {
    club: number;
    ids: number[];
}[];
/** keeps the first copy of everybody in a squad list (the list is closed up) and returns how many extra copies went */
export declare function dedupeSquads(db: Database): number;
export interface YouthSpec {
    nation: number;
    club: number;
    count: number;
}
/**
 * Adds young players through the normal import (checks, derived data), all in one plan: born 1981-1985 (under 21 in the game year
 * 2001), current ability 40-60, potential 70-100, a contract of three years, the names of their nation. club -1: no club.
 * Returns the new ids.
 */
export declare function addYouth(db: Database, specs: YouthSpec[], seed?: number): number[];
/** the clubs of a nation that have room (fewest players first), for new youth players */
export declare function clubsWithRoom(db: Database, nation: number, need: number): {
    club: number;
    room: number;
}[];
/**
 * Gives every nation of u21Problems the players its under-21 side lacks (up to FILL_TO), spread over the clubs of that nation with the
 * most room (at most 40 in a list). Returns the number of new players and the nations that could not be fully helped.
 */
export declare function fixU21(db: Database, above?: number): {
    added: number;
    nations: number;
    unfixed: string[];
};
/** a club that plays in a division with no nation of its own gets the nation of the division (competition record +93) */
export declare function divisionNation(db: Database, dir: string, club: number): number;
