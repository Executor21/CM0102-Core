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
/*
 * node dist/examples/summary.js "<file.sav or Data folder>"
 * Prints the game date and the ten best players by current ability, with age, position and passing / finishing.
 */
const fs = __importStar(require("fs"));
const node_1 = require("../src/node");
const src_1 = require("../src");
const target = process.argv[2];
if (!target) {
    console.log("usage: node dist/examples/summary.js <file.sav | Data folder>");
    process.exit(1);
}
const schema = (0, node_1.defaultSchema)();
const isSave = fs.statSync(target).isFile();
const src = isSave ? (0, node_1.openSave)(target, schema) : (0, node_1.openDatabase)(target, schema);
const today = isSave ? src.gameDate : (0, src_1.ymdToCmDate)(2001, 7, 1);
console.log(isSave ? `Saved game, date ${(0, src_1.formatCmDate)(today)}` : "Database (ages on 01/07/2001)");
const staff = src.table("staff"), players = src.table("player");
const rows = [...staff.rows()].map((s) => ({ s, p: staff.link(s, "player", players) })).filter((x) => x.p >= 0);
rows.sort((a, b) => players.get(b.p, "current_ability") - players.get(a.p, "current_ability"));
for (const { s, p } of rows.slice(0, 10)) {
    const ctx = (0, src_1.ratingContext)(players, p);
    const rating = (f) => (isSave ? (0, src_1.playerRating)(schema, f, players.get(p, f), ctx) : players.get(p, f));
    console.log([
        (0, src_1.staffName)(src, s).padEnd(28), String((0, src_1.staffAge)(src, s, today)).padStart(3),
        (0, src_1.shortPosition)((0, src_1.positionRatingsOf)((f) => players.get(p, f))).padEnd(12),
        `CA ${ctx.currentAbility}`, `Pas ${rating("passing")}`, `Fin ${rating("finishing")}`,
    ].join("  "));
}
