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
exports.EURO_PLACES = void 0;
exports.europeanPlaces = europeanPlaces;
exports.euroPlacesPatch = euroPlacesPatch;
const config_1 = require("./config");
const S = __importStar(require("./schema"));
const NATION = S.NATION_SIZE, CLUB = S.CLUB_SIZE, low = (s) => s.trim().toLowerCase();
exports.EURO_PLACES = "euro-places";
const GAME = { two: 15, groups: 9, mid: 3, rest: 2 };
/** the clubs that each round of the Champions Cup and the UEFA Cup would get; `clubs` = clubs of the nations, best nation first */
function europeanPlaces(clubs, n = GAME) {
    const room = [16, 18, 19, 18], got = [0, 0, 0, 0];
    let uefa = 4; // the holder and three places for fair play
    clubs.forEach((have, r) => {
        const want = r < 3 ? [2, 2, 0, 0] : r < 6 ? [2, 1, 0, 0] : r < n.groups ? [1, 1, 0, 0] : r < 10 ? [1, 0, 1, 0] : r < n.two ? [0, 1, 1, 0] : r < 16 ? [0, 1, 0, 0] : r < 29 ? [0, 0, 1, 0] : [0, 0, 0, 1];
        let left = have;
        for (let k = 0; k < 4; k++)
            for (; want[k] > 0 && left > 0; want[k]--) {
                if (got[k] >= room[k]) {
                    if (k < 3)
                        want[k + 1] += want[k];
                    break;
                }
                got[k]++;
                left--;
            }
        uefa += Math.min(left, r < 6 ? 3 : r < 8 ? 4 : r < 15 ? 2 : r < 17 ? 3 : r < 21 ? n.mid : r < 48 ? n.rest : 1);
    });
    return { rounds: got, uefa };
}
/** The numbers of the exe that this database needs, null = those of the game are right. `short` says so when no numbers of ours are enough. */
function euroPlacesPatch(db) {
    const n = db.nations.length, eng = db.nations.findIndex(x => low(config_1.CONFIG.originalName("nation", x)) === "england");
    if (eng < 0)
        return { patch: null, short: false };
    const cont = (i) => db.nbuf.readInt32LE(i * NATION + 113), clubs = new Array(n).fill(0);
    for (let c = 0; c < db.nDom; c++) {
        const k = db.cbuf.readInt32LE(c * CLUB + S.C_NATION);
        if (k >= 0 && k < n)
            clubs[k]++;
    }
    const points = (i) => { let t = 0; for (let k = 0; k < 5; k++)
        t += db.nbuf.readDoubleLE(i * NATION + 224 + 8 * k); return t; };
    const list = Array.from({ length: n }, (_, i) => i).filter(i => cont(i) === cont(eng)).sort((a, b) => points(b) - points(a) || clubs[b] - clubs[a]).map(i => clubs[i]);
    const fits = (x, spare) => { const p = europeanPlaces(list, x); return p.rounds[0] >= 16 && p.rounds[1] >= 18 && p.rounds[2] >= 19 && p.rounds[3] >= 18 && p.uefa >= 118 + spare; };
    if (fits(GAME, 1))
        return { patch: null, short: false };
    const all = [];
    for (const [two, groups] of [[15, 9], [31, 12]])
        for (const [mid, rest] of [[3, 2], [3, 3], [5, 4], [5, 5]])
            all.push({ two, groups, mid, rest });
    const x = all.find(v => fits(v, 3));
    if (!x)
        return { patch: null, short: true };
    const hex = (v) => v.toString(16).padStart(2, "0"), bytes = [[0x5043ed, 9, x.groups], [0x50440f, 15, x.two], [0x503d48, 15, x.two], [0x504755, 3, x.mid], [0x503da1, 3, x.mid], [0x5045f1, 2, x.rest], [0x503dac, 2, x.rest]].filter(([, a, b]) => a !== b).map(([at, a, b]) => ({ at, old: hex(a), new: hex(b) })).sort((a, b) => a.at - b.at);
    return { patch: { id: exports.EURO_PLACES, note: `${list.filter(c => c > 0).length} nations of Europe have clubs, so they send more clubs to the European cups`, bytes }, short: false };
}
