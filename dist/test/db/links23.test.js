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
// The list of links in db/links.ts is the one of schema/schema.json.
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const links_1 = require("../../src/db/links");
const FILE = { 0: "club.dat", 1: "nat_club.dat", 4: "nation.dat", 5: "stadium.dat", 7: "officials.dat", 11: "staff_comp.dat", 12: "club_comp.dat", 16: "nation_comp.dat", 17: "staff_history.dat", 18: "staff_comp_history.dat", 19: "club_comp_history.dat", 20: "nation_comp_history.dat", 21: "city.dat" };
(0, node_test_1.test)("2.3: links.ts names every link to a stadium, city and club that the schema knows outside staff.dat", () => {
    const s = JSON.parse(fs.readFileSync(path.join(process.cwd(), "schema/schema.json"), "utf8")), show = (a) => [...a].sort();
    for (const target of ["stadium", "city", "club"]) {
        const want = [];
        for (const t of Object.values(s.tables))
            for (const id of t.database?.table_ids ?? [])
                if (FILE[id]) {
                    const r = s.records[t.database.record], at = r.fields.filter((f) => f.target === target).flatMap((f) => Array.from({ length: f.count }, (_, k) => f.offset + 4 * k));
                    if (at.length)
                        want.push(`${FILE[id]} ${r.size} ${at}`);
                }
        strict_1.default.deepEqual(show(links_1.LINKS[target].map(p => `${p.file} ${p.size} ${p.at}`)), show(want), target);
    }
    const b = Buffer.alloc(24);
    b.writeInt32LE(5, 4);
    b.writeInt32LE(9, 16);
    strict_1.default.equal((0, links_1.moveLinks)(b, { file: "", size: 12, at: [4] }, v => v > 6 ? v - 1 : v), 1);
    strict_1.default.equal(b.readInt32LE(16), 8);
    strict_1.default.equal(b.readInt32LE(4), 5);
});
