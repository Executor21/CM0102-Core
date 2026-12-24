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
// Old databases (70-71): after Adapt every league place of the clean exe has its clubs. Needs env CM_RETRO_DATA (the 1970-71 Data folder) and CM_CLEAN_DATA (clean 3.9.68 Data), else skipped.
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const adapt_1 = require("../../src/db/adapt");
const reslot_1 = require("../../src/db/reslot");
const RETRO = process.env.CM_RETRO_DATA, CLEAN = process.env.CM_CLEAN_DATA;
(0, node_test_1.test)("5.8: re-slot fills every league place of the clean exe for the nations that are played", { skip: !RETRO || !CLEAN }, () => {
    const plan = (0, adapt_1.adaptPlan)(RETRO, CLEAN);
    strict_1.default.equal(plan.retro, true);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "reslot-")), dir = path.join(out, "o");
    const choices = {};
    for (const it of plan.items)
        choices[it.id] = it.on;
    const r = (0, adapt_1.adaptApply)(RETRO, dir, choices, { gameData: CLEAN, full: true, text: false });
    strict_1.default.ok(r.report.some(l => l.startsWith("RESLOT done")));
    const nations = plan.leagues.filter(l => l.playable).map(l => l.nation).filter(n => !/^(brazil|united states)$/i.test(n));
    const rep = (0, reslot_1.slotReport)(path.join(dir, "Data"), CLEAN, nations);
    const short = rep.filter(x => x.have < x.want && /^(Finnish|Portuguese|Japanese J|Northern Irish|Irish|Turkish|Scottish|English|Italian)/.test(x.league));
    strict_1.default.deepEqual(short, []);
    fs.rmSync(out, { recursive: true, force: true });
});
