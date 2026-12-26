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
// 2.7: Brazil can be chosen while its Champions Cup is switched off: Adapt and the check tell. Needs CM_CLEAN_DATA and the original cm0102.exe in the folder above it.
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const adapt_1 = require("../../src/db/adapt");
const validate_1 = require("../../src/db/validate");
const CLEAN = process.env.CM_CLEAN_DATA || "", EXE = path.join(CLEAN, "..", "cm0102.exe");
(0, node_test_1.test)("2.7: Brazil off but not hidden is told by Adapt and by the check; hidden or on it is not", { skip: !CLEAN || !fs.existsSync(EXE) }, () => {
    for (const [leaguesOff, hideLeagues, bad] of [[["Brazil"], false, true], [["Brazil"], true, false], [["Greece"], false, false]]) {
        const out = fs.mkdtempSync(path.join(os.tmpdir(), "cmbr-")), r = (0, adapt_1.adaptApply)(CLEAN, out, {}, { gameData: CLEAN, exe: EXE, leaguesOff: [...leaguesOff], hideLeagues, full: true });
        strict_1.default.equal(r.report.some(l => l.startsWith("WARNING: the Brazilian Champions Cup")), bad);
        const c = (0, validate_1.edValidate)(path.join(out, "Data")).find(x => x.id === "brazil_cup");
        strict_1.default.equal(c.count, bad ? 1 : 0);
        strict_1.default.equal(c.level, "warn");
        fs.rmSync(out, { recursive: true, force: true });
    }
});
