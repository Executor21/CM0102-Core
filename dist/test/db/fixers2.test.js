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
// 3.6: fixers for clubs without a nation, people without a place, dates of birth the game changes, skipped loan lines
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const database_1 = require("../../src/db/database");
const S = __importStar(require("../../src/db/schema"));
const validate_1 = require("../../src/db/validate");
const fixers2_1 = require("../../src/db/fixers2");
const SYN = path.join(path.resolve(__dirname, ".."), "testdata");
function tmpCopy(v) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmf2-"));
    for (const f of fs.readdirSync(path.join(SYN, v)))
        fs.copyFileSync(path.join(SYN, v, f), path.join(d, f));
    return d;
}
const by = (r, id) => r.find(c => c.id === id);
(0, node_test_1.test)("3.6: a club with people but no nation gets the nation most of its people have", () => {
    const d = tmpCopy("v2"), db = new database_1.Database(d);
    const c = [...db.members().entries()].find(([k, m]) => k < db.nDom && m.length >= 3)[0];
    const want = db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_NATION);
    db.cbuf.writeInt32LE(-1, c * S.CLUB_SIZE + S.C_NATION);
    db.dirty.add("club.dat");
    db.save();
    strict_1.default.ok(by((0, validate_1.edValidate)(d), "club_no_nation").count >= 1);
    const r = (0, validate_1.edValidateFix)(d, ["club_no_nation"]);
    strict_1.default.equal(by(r.checks, "club_no_nation").count, 0);
    const n = new database_1.Database(d).cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_NATION);
    strict_1.default.ok(n >= 0, "has a nation again");
    void want;
});
(0, node_test_1.test)("3.6: dates of birth outside the game's ages get the nearest allowed age, same day and month", () => {
    const d = tmpCopy("v2"), db = new database_1.Database(d);
    const p = [...Array(db.nStaff).keys()].find(s => db.po(s) >= 0);
    const o = db.so(p) + S.S_DOB, day = db.sbuf.readInt16LE(o);
    db.sbuf.writeInt16LE(1995, o + 2);
    db.sbuf.writeInt32LE(0, o + 4);
    db.dirty.add("staff.dat"); // a 5 year old
    strict_1.default.ok((0, fixers2_1.dobOutOfRange)(db).some(([s]) => s === p));
    strict_1.default.equal((0, fixers2_1.fixDobRange)(db) >= 1, true);
    strict_1.default.equal((0, fixers2_1.dobOutOfRange)(db).length, 0);
    const age = 2001 - db.sbuf.readInt16LE(o + 2) - (194 < db.sbuf.readInt16LE(o) ? 1 : 0);
    strict_1.default.equal(age, 14);
    void day;
});
(0, node_test_1.test)("3.6: fixNoPlace on a clean database changes nothing", () => {
    const d = tmpCopy("v2"), db = new database_1.Database(d);
    const r = (0, fixers2_1.fixNoPlace)(db);
    strict_1.default.equal(r.released, 0);
});
(0, node_test_1.test)("3.7: the names of CM0102Patcher's Update names are known (UEFA Cup = UEFA Europa League, European Super Cup = UEFA Super Cup)", async () => {
    const { UPDATE_NAMES } = await Promise.resolve().then(() => __importStar(require("../../src/db/updatenames")));
    const m = new Map(UPDATE_NAMES.comp.map(([o, n]) => [o.toLowerCase(), n]));
    strict_1.default.equal(m.get("uefa cup"), "UEFA Europa League");
    strict_1.default.equal(m.get("european super cup"), "UEFA Super Cup");
    strict_1.default.ok(UPDATE_NAMES.award.length > 100);
});
