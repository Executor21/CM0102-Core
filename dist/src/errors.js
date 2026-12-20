"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CMError = void 0;
/** Every error the library throws on purpose. `code` lets an app show its own message. */
class CMError extends Error {
    constructor(message, code = "cm") {
        super(message);
        this.code = code;
        this.name = "CMError";
    }
}
exports.CMError = CMError;
