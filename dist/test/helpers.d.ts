/** The game folder with the test saves and databases: CM_TEST_GAME, or the project's copy */
export declare const GAME: string;
export declare const HAVE_GAME: boolean;
export declare const SAVES: string[];
export declare const DATA_DIRS: string[];
export declare const FIXTURES: string;
export declare const skipNoGame: string | boolean;
export declare function tmpDir(): string;
export declare function u8(b: Buffer): Uint8Array;
export declare function same(a: Uint8Array, b: Uint8Array): boolean;
/** offsets where two equal-size arrays differ */
export declare function diffs(a: Uint8Array, b: Uint8Array): number[];
export declare function readCached(p: string): Uint8Array;
