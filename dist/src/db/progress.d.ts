export interface Progress {
    stage: string;
    done: number;
    total: number;
}
export declare const setProgressSink: (f: ((p: Progress) => void) | null) => void;
export declare const setTraceSink: (f: ((msg: string) => void) | null) => void;
/** a line for the program's log file (what a write is doing, with the time): to find where time goes on a user's PC */
export declare function trace(msg: string): void;
/** reports progress (throttled); `force` always reports */
export declare function progress(stage: string, done: number, total: number, force?: boolean): void;
