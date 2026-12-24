"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.CMError = void 0;
exports.getK = getK;
exports.setK = setK;
exports.norm = norm;
exports.loose = loose;
exports.replaceFile = replaceFile;
function getK(kind, buf, off) {
    switch (kind) {
        case "i": return buf.readInt32LE(off);
        case "h": return buf.readInt16LE(off);
        case "b": return buf.readInt8(off);
        default: return buf.readUInt8(off);
    }
}
function setK(kind, buf, off, v) {
    switch (kind) {
        case "i":
            buf.writeInt32LE(v, off);
            break;
        case "h":
            buf.writeInt16LE(v, off);
            break;
        case "b":
            buf.writeInt8(v, off);
            break;
        default: buf.writeUInt8(v, off);
    }
}
class CMError extends Error {
    constructor(msg) { super(msg); this.name = "CMError"; }
}
exports.CMError = CMError;
const SPECIAL = { "ß": "ss", "æ": "ae", "œ": "oe", "ø": "o", "đ": "d", "ð": "d", "þ": "th", "ł": "l", "ı": "i" };
/** case-, accent- and whitespace-insensitive key (so "Atlético Sport Aviação" == "Atletico Sport Aviacao") */
function norm(s) {
    const f = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[ßæœøđðþłı]/g, c => SPECIAL[c]);
    return f.split(/\s+/).filter(Boolean).join(" ");
}
/** even looser key: letters and digits a-z0-9 only (unknown / odd characters dropped) */
function loose(s) { return norm(s).replace(/[^a-z0-9]/g, ""); }
/** Replace `target` by `tmp` robustly on Windows (antivirus/indexer locks, read-only flag, EPERM/EBUSY). */
const fsx = __importStar(require("fs"));
const progress_1 = require("./progress");
function replaceFile(tmp, target) {
    let last = null;
    for (let i = 0; i < 8; i++) {
        try {
            fsx.renameSync(tmp, target);
            return;
        }
        catch (e) {
            last = e;
            if (!["EPERM", "EBUSY", "EACCES"].includes(e.code))
                throw e;
            (0, progress_1.trace)(`replace ${target}: ${e.code}, try ${i + 2}`);
            try {
                fsx.chmodSync(target, 0o666);
            }
            catch { /* ignore */ }
            const t = Date.now();
            while (Date.now() - t < 150 * (i + 1)) { /* wait for the lock to clear */ }
        }
    }
    try { // fallback: overwrite the target in place
        fsx.copyFileSync(tmp, target);
        try {
            fsx.unlinkSync(tmp);
        }
        catch { /* ignore */ }
        return;
    }
    catch (e) {
        try {
            fsx.unlinkSync(tmp);
        }
        catch { /* ignore */ }
        throw new CMError(`Cannot write ${target} (${e.code || last?.code}). The file is locked or protected: close the CM 01/02 Editor/game and any program using this folder, check that the file is not read-only and that Windows "Controlled folder access"/antivirus is not blocking the program (the Desktop is a protected folder - try a copy of the database in another folder, e.g. C:\\CM).`);
    }
}
