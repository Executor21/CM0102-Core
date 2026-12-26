import { Database } from "./database";
import { SwapPatch } from "./swap";
export declare const EURO_PLACES = "euro-places";
/** two = rank down to which a nation sends two clubs, groups = down to which one of them goes straight to the groups, mid / rest = UEFA Cup clubs of ranks 18-21 and 22-48 */
interface Numbers {
    two: number;
    groups: number;
    mid: number;
    rest: number;
}
/** the clubs that each round of the Champions Cup and the UEFA Cup would get; `clubs` = clubs of the nations, best nation first */
export declare function europeanPlaces(clubs: number[], n?: Numbers): {
    rounds: [number, number, number, number];
    uefa: number;
};
/** The numbers of the exe that this database needs, null = those of the game are right. `short` says so when no numbers of ours are enough. */
export declare function euroPlacesPatch(db: Database): {
    patch: SwapPatch | null;
    short: boolean;
};
export {};
