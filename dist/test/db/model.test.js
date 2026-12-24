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
// One model of the database records: the offsets, sizes and signs that CM Database Tool's code (src/db/schema.ts) uses are the ones of
// schema.json (with the overlay of src/schema.ts). If a field of the one moves, this fails.
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const schema_1 = require("../../src/schema");
const S = __importStar(require("../../src/db/schema"));
const dates_1 = require("../../src/db/dates");
const text_1 = require("../../src/db/text");
const text_2 = require("../../src/text");
const schema = (0, schema_1.loadSchema)(JSON.parse(fs.readFileSync(path.join(process.cwd(), "schema", "schema.json"), "utf8")));
const TYPE = { i: "s32", h: "s16", b: "s8", B: "u8" };
const SCHEMA_NAME = {
    ca: "current_ability", pa: "potential_ability", home_rep: "home_reputation", current_rep: "current_reputation", world_rep: "world_reputation",
    gk: "goalkeeper", sw: "sweeper", d: "defender", dm: "defensive_midfielder", m: "midfielder", am: "attacking_midfielder", st: "attacker", wb: "wing_back",
    right: "right_side", left: "left_side", fr: "free_role",
};
function check(rec, fields) {
    const L = (0, schema_1.recordLayout)(schema, rec, { dbNames: true });
    const flat = new Map(L.fields.map((f) => [f.name.replace(/_/g, ""), f]));
    for (const f of fields) {
        if (f.name.startsWith("pref_")) {
            const g = L.byName.get("staff");
            strict_1.default.equal(g.offset + 4 * S.NP_PREF_NAMES.indexOf(f.name), f.off, f.name);
            continue;
        }
        const g = L.byName.get(SCHEMA_NAME[f.name] ?? f.name) ?? flat.get(f.name);
        strict_1.default.ok(g, `${rec}.${f.name} is in schema.json`);
        strict_1.default.equal(g.offset, f.off, `${rec}.${f.name} offset`);
        strict_1.default.equal(g.type, TYPE[f.kind], `${rec}.${f.name} type`);
        strict_1.default.equal(g.count, 1);
    }
}
(0, node_test_1.default)("the field offsets and signs of the database code are those of schema.json", () => {
    check("staff", S.STAFF_FIELDS);
    check("staff_file", S.STAFF_FIELDS);
    check("player", S.PLAYER_FIELDS);
    check("non_player", S.NONPLAYER_FIELDS);
    check("club", S.CLUB_FIELDS);
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "staff").size, S.LAYOUTS.v2.size);
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "staff_file").size, S.LAYOUTS.v1.size);
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "player").size, S.PL_SIZE);
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "non_player").size, S.NP_SIZE);
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "club").size, S.CLUB_SIZE);
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "nation").size, S.NATION_SIZE);
});
(0, node_test_1.default)("the staff record constants are those of schema.json", () => {
    const L = (0, schema_1.recordLayout)(schema, "staff", { dbNames: true });
    const at = (n) => L.byName.get(n).offset;
    strict_1.default.equal(at("year_of_birth"), S.S_YOB);
    strict_1.default.equal(at("caps"), S.S_CAPS);
    strict_1.default.equal(at("goals"), S.S_GOALS);
    strict_1.default.equal(at("squad_type"), S.S_SQUAD_TYPE);
    strict_1.default.equal(at("class"), S.S_CLASS);
    strict_1.default.equal(at("valuation"), S.S_VALUATION);
    const C = (0, schema_1.recordLayout)(schema, "club", { dbNames: true });
    for (const [n, o] of [["cash", S.C_CASH], ["attendance", S.C_ATT], ["min_attendance", S.C_MINATT], ["max_attendance", S.C_MAXATT], ["training", S.C_TRAINING], ["plc", S.C_PLC], ["last_position", S.C_LASTPOS], ["professional_status", S.C_PROSTATUS]])
        strict_1.default.equal(C.byName.get(n).offset, o, n);
});
(0, node_test_1.default)("text and dates of the database code are built on the shared code and keep their results", () => {
    // text: every byte reads to the same character as the shared table and back to itself
    for (let b = 1; b < 256; b++) {
        const buf = Buffer.from([b]);
        strict_1.default.equal((0, text_1.decodeText)(buf, 0, 1), (0, text_2.decodeText)(buf, 0, 1));
        strict_1.default.equal((0, text_1.encodeText)((0, text_1.decodeText)(buf, 0, 1), 2)[0], b);
        strict_1.default.equal((0, text_2.encodeTextBytes)((0, text_1.decodeText)(buf, 0, 1))[0], b);
    }
    strict_1.default.equal((0, text_1.canEncodeCp)(0x10c), false);
    strict_1.default.equal((0, text_1.canEncodeCp)(0x8a), false);
    strict_1.default.equal((0, text_1.canEncodeCp)(0x81), true);
    strict_1.default.equal((0, text_1.canEncodeCp)(0x160), true);
    // dates: the earlier code of this file, kept here as the reference
    const refLeap = (y) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    const refGet = (day, year, leap) => {
        if (year <= 1900 || year > 9000)
            return "";
        if (leap < 0 || leap > 1)
            leap = 0;
        if (leap === 1 && !refLeap(year)) {
            leap = 0;
            if (day > 58)
                day -= 1;
        }
        else if (leap === 0 && refLeap(year)) {
            leap = 1;
            if (day > 58)
                day += 1;
        }
        day = Math.max(0, Math.min(day, leap ? 365 : 364));
        const d = new Date(Date.UTC(year, 0, 1 + day));
        return (0, dates_1.iso)(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    };
    const buf = Buffer.alloc(8);
    for (let y = 1895; y <= 9005; y += (y < 2100 ? 1 : 37)) {
        strict_1.default.equal((0, dates_1.isLeap)(y), refLeap(y));
        for (const leap of [-1, 0, 1, 2])
            for (let day = -3; day <= 368; day++) {
                buf.writeInt16LE(day, 0);
                buf.writeInt16LE(y, 2);
                buf.writeInt32LE(leap, 4);
                strict_1.default.equal((0, dates_1.dateGet)(buf, 0), refGet(day, y, leap), `${day}/${y}/${leap}`);
            }
    }
    const refDoy = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000);
    const refValid = (y, m, d) => { if (!(m >= 1 && m <= 12 && d >= 1 && y >= 1 && y <= 9999))
        return false; const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
    for (const y of [1, 4, 100, 400, 1900, 1999, 2000, 2001, 2004, 2100, 9999, 10000])
        for (let m = 0; m <= 13; m++)
            for (let d = 0; d <= 32; d++) {
                strict_1.default.equal((0, dates_1.validParts)(y, m, d), refValid(y, m, d), `${y}-${m}-${d}`);
                if (refValid(y, m, d) && y > 99)
                    strict_1.default.equal((0, dates_1.dayOfYear)(y, m, d), refDoy(y, m, d));
            }
});
