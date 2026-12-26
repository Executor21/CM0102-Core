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
// 2.5: the checks and the editor count from the start year of the database, and Import History takes its rows from memory too.
const node_test_1 = __importDefault(require("node:test"));
const node_assert_1 = __importDefault(require("node:assert"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const config_1 = require("../../src/db/config");
const database_1 = require("../../src/db/database");
const fixers_1 = require("../../src/db/fixers");
const validate_1 = require("../../src/db/validate");
const historyimport_1 = require("../../src/db/historyimport");
const movedates_1 = require("../../src/db/movedates");
const CLEAN = process.env.CM_CLEAN_DATA, skip = !CLEAN;
const copy = () => { const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "c25-")), "Data"); fs.cpSync(CLEAN, d, { recursive: true }); return d; };
const at = (year, f) => { const was = config_1.CONFIG.startYear; config_1.CONFIG.startYear = year; try {
    return f();
}
finally {
    config_1.CONFIG.startYear = was;
} };
(0, node_test_1.default)("the first birth year of an under-21 player follows the start year", () => { node_assert_1.default.equal((0, fixers_1.u21FirstYear)(), 1980); node_assert_1.default.equal(at(1980, fixers_1.u21FirstYear), 1959); node_assert_1.default.equal((0, fixers_1.u21FirstYear)(), 1980); });
(0, node_test_1.default)("dates moved by 21 years are right for a start in 1980, and wrong for 2001", { skip }, () => {
    const d = copy(), count = (id) => (0, validate_1.edValidate)(d).find(c => c.id === id)?.count ?? 0, dob = count("dob_range"), year = count("hist_year");
    (0, movedates_1.moveDates)(d, { years: -21, what: ["births", "contracts", "careers"], scope: "all" });
    node_assert_1.default.ok(count("dob_range") > dob + 1000);
    at(1980, () => { node_assert_1.default.ok(count("dob_range") <= dob + 5); node_assert_1.default.equal(count("hist_year"), year); });
});
(0, node_test_1.default)("rows from memory: the last holder before the start stays, a competition of nations that began later keeps one row", { skip }, () => {
    const d = copy(), row = { name: "English FA Cup", year: 1980, season: false, who: ["West Ham United", "Arsenal", ""], points: [0, 0, 0], host: "", check: 0 };
    (0, historyimport_1.importHistoryData)(d, { comps: [row], awards: [], marked: false, faults: null, bad: [] }, { start: 1980 });
    const db = new database_1.Database(d), h = fs.readFileSync(path.join(d, "club_comp_history.dat")), n = fs.readFileSync(path.join(d, "nation_comp_history.dat")), cup = db.comps.indexOf("English FA Cup"), l = [];
    for (let i = 0; i + 26 <= h.length; i += 26) {
        const y = h.readUInt16LE(i + 8);
        if (h.readInt32LE(i + 4) >= 0)
            node_assert_1.default.ok(y <= 1980 || y > 2100, String(y));
        if (h.readInt32LE(i + 4) === cup)
            l.push([y, h.readInt32LE(i + 10)]);
    }
    node_assert_1.default.equal(db.clubNames[l.sort((a, b) => b[0] - a[0])[0][1]], "West Ham United");
    const kept = new Set(), before = new Set(), was = fs.readFileSync(path.join(CLEAN, "nation_comp_history.dat"));
    for (let i = 0; i + 26 <= n.length; i += 26)
        kept.add(n.readInt32LE(i + 4));
    for (let i = 0; i + 26 <= was.length; i += 26)
        before.add(was.readInt32LE(i + 4));
    node_assert_1.default.deepEqual([...kept].sort((a, b) => a - b), [...before].sort((a, b) => a - b));
});
