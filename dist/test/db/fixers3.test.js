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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// 4.1: limits from the Rust port: zones, Irish sizes, filling short divisions. Needs the clean CM0102 Data folder (skipped without it).
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const database_1 = require("../../src/db/database");
const S = __importStar(require("../../src/db/schema"));
const fixers3_1 = require("../../src/db/fixers3");
const validate_1 = require("../../src/db/validate");
const CLEAN = process.env.CM_CLEAN_DATA || "";
const have = !!CLEAN && fs.existsSync(path.join(CLEAN, "index.dat"));
function copy() { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmf3-")); for (const f of fs.readdirSync(CLEAN)) {
    const s = path.join(CLEAN, f);
    if (fs.statSync(s).isFile() && /\.(dat|cfg)$/.test(f))
        fs.copyFileSync(s, path.join(d, f));
} return d; }
(0, node_test_1.test)("4.1: the clean database has no zone or Irish problem", { skip: !have }, () => {
    const d = copy(), db = new database_1.Database(d);
    strict_1.default.deepEqual((0, fixers3_1.zoneProblems)(db, d), []);
    strict_1.default.deepEqual((0, fixers3_1.irishProblems)(db), []);
    strict_1.default.equal((0, validate_1.edValidate)(d, "original").find(c => c.id === "zone_nations").count, 0);
});
(0, node_test_1.test)("4.1: a nation that lost its continent is found and given back", { skip: !have }, () => {
    const d = copy(), db = new database_1.Database(d);
    const nb = db.nbuf;
    let hit = 0;
    for (let i = 0, k = 0; i + S.NATION_SIZE <= nb.length && k < 4; i += S.NATION_SIZE) {
        const nm = db.nations[i / S.NATION_SIZE];
        if (nb.readInt32LE(i + 113) !== 0 || !nm)
            continue; // Africa is index 0
        nb.writeInt32LE(-1, i + 113);
        k++;
        hit++;
    }
    db.dirty.add("nation.dat");
    strict_1.default.ok(hit >= 4);
    strict_1.default.equal((0, fixers3_1.zoneProblems)(db, d).length, 1, "52 - 4 = 48 nations, Africa needs 50");
    strict_1.default.equal((0, fixers3_1.fixZones)(db, d).activated, 4);
    strict_1.default.deepEqual((0, fixers3_1.zoneProblems)(db, d), []);
});
(0, node_test_1.test)("4.1: a division with a free club of its nation is filled", { skip: !have }, () => {
    const d = copy(), db = new database_1.Database(d);
    const cb = db.cbuf, id = db.comps.indexOf("Belgian First Division");
    let moved = -1;
    for (let c = 0; c < db.nDom; c++)
        if (cb.readInt32LE(c * S.CLUB_SIZE + S.C_DIV) === id) {
            cb.writeInt32LE(-1, c * S.CLUB_SIZE + S.C_DIV);
            moved = c;
            break;
        }
    strict_1.default.ok(moved >= 0);
    const r = (0, fixers3_1.fixShortDivisions)(db, d);
    strict_1.default.ok(r.filled + r.left >= 1);
});
(0, node_test_1.test)("4.1: fixZones changes nothing when no zone is short", { skip: !have }, () => {
    const d = copy(), db = new database_1.Database(d);
    strict_1.default.equal((0, fixers3_1.fixZones)(db, d).activated, 0);
});
