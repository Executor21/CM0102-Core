export declare const ONOFF: [number, string, string | null][];
/** Brazil can be chosen for a new game but its Champions Cup is switched off: the game fills that cup without looking if it is there (0x42bba0, call at
 *  0x42be2a) and closes at once, with no message (played 2026-12-26). Hidden on the league selection screen (the code of Adapt, or a cleared list) it cannot happen.
 *  `at` = place in the file of a virtual address, -1 = not in it. */
export declare function brazilCupClosed(exe: Buffer, at: (va: number) => number, brazil: number): boolean;
