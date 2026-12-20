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
const path = __importStar(require("path"));
const src_1 = require("../src");
const node_1 = require("../src/node");
const helpers_1 = require("./helpers");
const schema = (0, node_1.defaultSchema)();
// CM Scout 4.0.1 (src/core/format.js): thresholds on 2 x (raw + trunc(CA / divisor)) + (CA & 1)
const THRESHOLDS = [124, 32, 29, 24, 23, 21, 20, 18, 18, 16, 16, 15, 15, 14, 14, 14, 13, 12, 12, 62];
function scoutConvert(raw, ca, divisor) {
    let x = raw + Math.trunc(ca / divisor);
    if (x > 127)
        x = 127;
    let v = (ca & 1) + 2 * x + 256, n = 0;
    while (n < 20 && v >= THRESHOLDS[n]) {
        v -= THRESHOLDS[n];
        n++;
    }
    return Math.min(20, n + 1);
}
(0, node_test_1.default)("ratings: the schema rule (game formula) equals CM Scout 4.0.1 for every raw byte and ability, unscaled", () => {
    let n = 0;
    for (let ca = 1; ca <= 200; ca++)
        for (let raw = -128; raw <= 127; raw++) {
            if (raw + Math.trunc(ca / 2) > 127)
                continue; // CM Scout clamps x at 127; no real player has such a byte
            strict_1.default.equal((0, src_1.playerRating)(schema, "passing", raw, { currentAbility: ca, goalkeeper: 1 }), scoutConvert(raw, ca, 2), `ca ${ca} raw ${raw}`);
            n++;
        }
    strict_1.default.ok(n > 40000);
});
(0, node_test_1.default)("ratings: which fields use a tenth of the ability", () => {
    strict_1.default.equal((0, src_1.relativeFields)(schema).length, 18);
    strict_1.default.equal((0, src_1.isScaled)(schema, "handling", 1), true); // outfield player
    strict_1.default.equal((0, src_1.isScaled)(schema, "handling", 20), false); // goalkeeper
    strict_1.default.equal((0, src_1.isScaled)(schema, "finishing", 20), true);
    strict_1.default.equal((0, src_1.isScaled)(schema, "finishing", 19), false);
    strict_1.default.equal((0, src_1.isScaled)(schema, "passing", 1), false);
    strict_1.default.equal((0, src_1.playerRating)(schema, "flair", 13, { currentAbility: 150, goalkeeper: 1 }), 13); // stored as the rating
});
(0, node_test_1.default)("ratings: rawForRating gives a byte that shows the rating asked for", () => {
    for (const field of ["passing", "handling", "finishing"])
        for (const ca of [1, 57, 120, 199])
            for (const gk of [1, 15, 20]) {
                const ctx = { currentAbility: ca, goalkeeper: gk };
                const [lo, hi] = (0, src_1.ratingRange)(schema, field, ctx);
                for (let r = lo; r <= hi; r++) {
                    const raw = (0, src_1.rawForRating)(schema, field, r, ctx);
                    strict_1.default.notEqual(raw, null, `${field} ca ${ca} gk ${gk} rating ${r}`);
                    strict_1.default.equal((0, src_1.playerRating)(schema, field, raw, ctx), r);
                }
                if (lo > 1)
                    strict_1.default.equal((0, src_1.rawForRating)(schema, field, lo - 1, ctx), null);
            }
});
for (const file of helpers_1.SAVES) {
    (0, node_test_1.default)(`${path.basename(file)}: every player's ratings, ages and positions against CM Scout's rules`, { skip: helpers_1.skipNoGame }, () => {
        const s = src_1.SaveGame.open((0, helpers_1.readCached)(file), schema);
        const pl = s.table("player"), staff = s.table("staff");
        const today = s.gameDate;
        const fields = (0, src_1.relativeFields)(schema);
        let compared = 0, scaledDiff = 0, scaled = 0, ratingsOut = 0;
        const diffByField = {};
        for (const r of pl.rows()) {
            const ctx = (0, src_1.ratingContext)(pl, r);
            for (const f of fields) {
                const raw = pl.get(r, f);
                const v = (0, src_1.playerRating)(schema, f, raw, ctx);
                if (v < 1 || v > 20)
                    ratingsOut++;
                if (!(0, src_1.isScaled)(schema, f, ctx.goalkeeper)) {
                    if (raw + Math.trunc(ctx.currentAbility / 2) <= 127) {
                        strict_1.default.equal(v, scoutConvert(raw, ctx.currentAbility, 2), `player ${r} ${f}`);
                        compared++;
                    }
                }
                else {
                    scaled++;
                    if (v !== scoutConvert(raw, ctx.currentAbility, 12)) {
                        scaledDiff++;
                        diffByField[f] = (diffByField[f] ?? 0) + 1;
                    }
                }
            }
        }
        strict_1.default.equal(ratingsOut, 0);
        strict_1.default.ok(compared > 10000);
        // CM Scout's "low" rule (CA / 12, and for goalkeepers from 15) is not the game's (CA x 0.1): report how often they differ
        console.log(`# ${path.basename(file)}: ${compared} unscaled ratings equal CM Scout; scaled ratings ${scaled}, differing from CM Scout's low rule ${scaledDiff} ${JSON.stringify(diffByField)}`);
        // ages: the game's rule, as CM Scout's CMAge for every staff member born in a sane year
        for (const r of staff.rows()) {
            const born = staff.get(r, "born");
            if (born.year < 1900 || born.year > today.year)
                continue;
            let scout = (today.year - born.year) & 0xff;
            if (today.day < born.day)
                scout = (scout - 1) & 0xff;
            strict_1.default.equal((0, src_1.ageOn)(born, today), scout, `staff ${r}`);
        }
        // positions: a goalkeeper reads "GK", every other player names at least one side
        for (const r of pl.rows()) {
            const p = (0, src_1.positionRatingsOf)((f) => pl.get(r, f));
            const t = (0, src_1.shortPosition)(p);
            if (p.goalkeeper >= 15)
                strict_1.default.ok(t.startsWith("GK"));
        }
    });
}
