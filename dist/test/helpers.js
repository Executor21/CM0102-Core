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
exports.skipNoGame = exports.FIXTURES = exports.DATA_DIRS = exports.SAVES = exports.HAVE_GAME = exports.GAME = void 0;
exports.tmpDir = tmpDir;
exports.u8 = u8;
exports.same = same;
exports.diffs = diffs;
exports.readCached = readCached;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
/** The game folder with the test saves and databases: CM_TEST_GAME, or the project's copy */
exports.GAME = process.env.CM_TEST_GAME ?? "/mnt/project-files/Full Games Installation Folder/CM 01-02 Bosman Edition";
exports.HAVE_GAME = fs.existsSync(exports.GAME);
/** the test saves: CM_TEST_SAVES, else the .sav files of the game folder, else the project's Saves folder */
const SAVE_DIR = process.env.CM_TEST_SAVES ?? [exports.GAME, "/mnt/project-files/Saves"].find((d) => fs.existsSync(d) && fs.readdirSync(d).some((f) => f.toLowerCase().endsWith(".sav")));
exports.SAVES = SAVE_DIR ? fs.readdirSync(SAVE_DIR).filter((f) => f.toLowerCase().endsWith(".sav")).map((f) => path.join(SAVE_DIR, f)) : [];
exports.DATA_DIRS = exports.HAVE_GAME ? ["Data", "Data-3.9.60", "Data-3.9.65"].map((d) => path.join(exports.GAME, "game", d)).filter((d) => fs.existsSync(path.join(d, "index.dat"))) : [];
exports.FIXTURES = path.join(__dirname, "..", "..", "test", "fixtures");
exports.skipNoGame = exports.HAVE_GAME ? false : "test files not found (set CM_TEST_GAME)";
function tmpDir() { return fs.mkdtempSync(path.join(os.tmpdir(), "cmcore-")); }
function u8(b) { return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); }
function same(a, b) { return Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength)); }
/** offsets where two equal-size arrays differ */
function diffs(a, b) {
    const out = [];
    for (let i = 0; i < a.length; i++)
        if (a[i] !== b[i])
            out.push(i);
    return out;
}
const cache = new Map();
function readCached(p) {
    let b = cache.get(p);
    if (!b) {
        b = u8(fs.readFileSync(p));
        cache.set(p, b);
    }
    return b;
}
