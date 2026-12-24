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
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const schema_1 = require("../src/schema");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const schema = (0, schema_1.loadSchema)(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "schema", "schema.json"), "utf8")));
(0, node_test_1.default)("database layouts carry CM Database Tool's names and signs; the old names still reach the same bytes", () => {
    const club = (0, schema_1.recordLayout)(schema, "club", { dbNames: true });
    for (const [n, type] of [["last_position", "s8"], ["professional_status", "s8"], ["training", "s8"], ["plc", "s8"], ["cash", "s32"], ["attendance", "s32"]])
        strict_1.default.equal(club.byName.get(n).type, type, n);
    strict_1.default.equal(club.byName.get("cash").offset, 101);
    strict_1.default.equal(club.byName.get("unknown_064").offset, 100); // old name kept
    const np = (0, schema_1.recordLayout)(schema, "non_player", { dbNames: true });
    strict_1.default.equal(np.byName.get("youngsters").offset, 34);
    strict_1.default.equal(np.byName.get("formation_preferred").type, "s8");
    strict_1.default.equal(np.byName.get("unknown_0e").offset, 14);
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "player", { dbNames: true }).byName.get("squad_number").type, "s8");
    const st = (0, schema_1.recordLayout)(schema, "staff", { dbNames: true });
    for (const n of ["caps", "goals", "squad_type", "class", "valuation", "year_of_birth", "age", "b22"])
        strict_1.default.ok(st.byName.has(n), n);
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "staff_file", { dbNames: true }).byName.get("goals").offset, 35);
    // the record's size and every byte stay covered once
    for (const r of ["club", "non_player", "player", "staff", "staff_file"]) {
        const L = (0, schema_1.recordLayout)(schema, r, { dbNames: true }), base = (0, schema_1.recordLayout)(schema, r);
        strict_1.default.equal(L.size, base.size);
        let end = -1;
        for (const f of L.fields) {
            strict_1.default.ok(f.offset >= end, `${r}.${f.name} overlaps`);
            end = f.offset + f.size * f.count;
        }
    }
});
(0, node_test_1.default)("saves and plain layouts are not changed by the database names", () => {
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "club").byName.get("plc"), undefined);
    strict_1.default.equal((0, schema_1.recordLayout)(schema, "staff").byName.has("year_of_birth"), false);
});
