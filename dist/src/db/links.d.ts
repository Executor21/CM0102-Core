export type LinkTarget = "stadium" | "city" | "club";
export interface LinkPlace {
    file: string;
    size: number;
    at: number[];
}
export declare const LINKS: Record<LinkTarget, LinkPlace[]>;
/** Gives every link to `target` in one file its new number, in place. Returns how many changed. */
export declare function moveLinks(b: Buffer, place: LinkPlace, move: (id: number) => number): number;
