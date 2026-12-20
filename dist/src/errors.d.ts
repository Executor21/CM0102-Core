/** Every error the library throws on purpose. `code` lets an app show its own message. */
export declare class CMError extends Error {
    readonly code: string;
    constructor(message: string, code?: string);
}
