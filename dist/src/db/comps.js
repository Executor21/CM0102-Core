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
exports.cupPatchId = exports.placePatchId = exports.isCupPatch = exports.isPlacePatch = void 0;
exports.placeChoices = placeChoices;
exports.placeOn = placeOn;
exports.placePatch = placePatch;
exports.cupStates = cupStates;
exports.cupChoices = cupChoices;
exports.cupPatch = cupPatch;
exports.germanCupFilling = germanCupFilling;
// Promotion And Relegation, and Cups: the rules of a league system and of a cup, changed in the game exe.
//
// Nothing of this is in the database: the league classes write the numbers of clubs that go up and down themselves, and every cup makes the list of its rounds in a function
// of its own. compsdata.json holds the changes (file offsets of the original 3.9.68 exe, old and new bytes):
//  - places: for each league system the sets of numbers that were played for several seasons. One set or another, never single numbers: what goes down from a division has to
//    come up from the one below, and play-offs, cups and the divisions that are not played count with fixed numbers.
//  - cups: the function that makes the rounds, written again in its own place as a short loop that reads the rounds from a table of 49 bytes a round. With the rounds of the
//    game the result is the same in every byte for the seasons 1950 to 2060. Here other values go into the table.
// No section is added and no empty space is used. What the game does with a round: Knowledge file, sections 55 and 56. Loop, table and dates are our own work. Credits: maxevans60's function map
// (CC BY 4.0) and the Bosman Edition source for what the league and cup code reads; Lucas Pacheco and contributors' CM0102 Rust (MIT).
const binary_1 = require("./binary");
const database_1 = require("./database");
const config_1 = require("./config");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const text_1 = require("./text");
const S = __importStar(require("./schema"));
const sizes_1 = require("./sizes");
const DATA = __importStar(require("./compsdata.json"));
const D = (DATA.default ?? DATA);
const CO = 107, ROW = 49, PLACES = "places:", CUP = "cup:", FILL = "cup-filling:Germany";
// the row of a round
const R_ID = 0, R_DRAW = 4, R_FIRST = 6, R_DECIDER = 8, R_SECOND = 10, R_VENUE = 12, R_TIES = 19, R_REPLAYS = 25, R_LEGS = 26, R_DAYS = 27, R_WIN = 32, R_LOSE = 36;
const LOWER_HOME = 1, SEEDED = 0x400, KEEP = 0x700;
const isPlacePatch = (id) => id.startsWith(PLACES);
exports.isPlacePatch = isPlacePatch;
const isCupPatch = (id) => id.startsWith(CUP) || id === FILL;
exports.isCupPatch = isCupPatch;
const placePatchId = (place) => PLACES + place;
exports.placePatchId = placePatchId;
const cupPatchId = (key) => CUP + key;
exports.cupPatchId = cupPatchId;
// ---------------------------------------------------------------- the database: who plays in a place
class Names {
    constructor(dir) {
        this.rows = new Map();
        this.db = new database_1.Database(dir);
        const f = path.join(dir, "club_comp.dat");
        if (!fs.existsSync(f))
            throw new binary_1.CMError("club_comp.dat is not in the database folder");
        this.cc = fs.readFileSync(f);
        for (let i = 0; (i + 1) * CO <= this.cc.length; i++) {
            const n = (0, binary_1.norm)(config_1.CONFIG.originalName("comp", (0, text_1.decodeText)(this.cc, i * CO + 4, 51)));
            if (!this.rows.has(n))
                this.rows.set(n, i);
        }
    }
    id(name) { return this.rows.get((0, binary_1.norm)(name)) ?? -1; }
    name(name) { const i = this.id(name); return i < 0 ? name : (0, text_1.decodeText)(this.cc, i * CO + 4, 51); }
    nation(name) { const i = this.id(name); return i < 0 ? -1 : this.cc.readInt32LE(i * CO + 93); }
    nationName(name, or) { const n = this.nation(name); return n >= 0 && n < this.db.nations.length ? this.db.nationName(n) : or; }
    missing(names) { const n = names.find(x => this.id(x) < 0); return n ? `the database does not have the competition "${n}"` : ""; }
}
// ---------------------------------------------------------------- promotion and relegation
function placeChoices(dir, patches) {
    const w = new Names(dir);
    return Object.entries(D.places).map(([place, p]) => ({
        place, nation: w.nationName(p.divisions[0], place), divisions: p.divisions.map(d => w.name(d)), game: p.game, options: p.options.map(o => ({ name: o.name, places: o.places })), on: placeOn(place, patches), why: w.missing(p.divisions),
    }));
}
/** the option of a place that the waiting changes hold, whoever put it there (the Time Machine sets England and Italy) */
function placeOn(place, patches) {
    const spread = (l) => l.flatMap(b => [...Buffer.from(b.new, "hex")].map((v, i) => [b.at + i, v])), have = new Map(patches.flatMap(p => spread(p.bytes))), o = D.places[place].options; // byte by byte: another change can cut the same bytes into other pieces
    const fits = o.map((x, i) => [i, x.bytes.length]).filter(([i]) => o[i].bytes.every(b => { const was = Buffer.from(b.old, "hex"); return spread([b]).every(([at, v], k) => have.get(at) === v || (v === was[k] && !have.has(at))); }));
    return fits.length ? fits.sort((a, b) => b[1] - a[1])[0][0] : -1;
}
/** the change of the exe for an option of a place, null = the game's own numbers */
function placePatch(place, option, nation = place) {
    const p = D.places[place];
    if (!p)
        throw new binary_1.CMError(`promotion and relegation of "${place}" cannot change`);
    if (option < 0)
        return null;
    const o = p.options[option];
    if (!o)
        throw new binary_1.CMError(`"${place}" has no such rules`);
    return { id: PLACES + place, note: `${nation}: ${o.name}, ${o.places[0][3]} go down from the first division`, bytes: o.bytes, data: { option } };
}
// ---------------------------------------------------------------- cups
const rowOf = (s, i) => s.table + i * ROW, body = (s) => Buffer.from(s.new, "hex");
const label = (id, i, of) => (of === 1 ? -4 : id === 150 ? -3 : id === 130 ? -2 : id === 120 ? -1 : i + 1);
/** days to the second game: a midweek day for games of the weekend, the same day of another week for the others. 0 = no room before the next round */
function gapFor(kind, round) {
    const room = Math.min(round[2], 10) - 3, wide = round[2] - 3, week = round[3] >= 5; // the last round has no next one, but the season ends
    const last = round[2] === 99, days = kind === "legs" ? (last ? [7] : [14, 7]) : week ? (last ? [7, 4] : [10, 4, 7]) : last ? [7] : [7, 14];
    return days.find(d => d <= (last ? room : wide)) ?? 0;
}
const formatsOf = (round) => ["game", "single", "penalties", ...(gapFor("replay", round) ? ["replay"] : []), ...(gapFor("legs", round) ? ["legs", "legsPlain"] : [])];
/** what the game itself plays, in one word for the window */
function gameFormat(b, r) {
    const first = b.readUInt16LE(r + R_FIRST), rep = b[r + R_REPLAYS], legs = b[r + R_LEGS];
    return legs === 2 ? (b.readUInt16LE(r + R_DECIDER) & 4 ? "legsPlain" : "legs") : rep > 1 ? "replays" : rep === 1 ? "replay" : first & 2 ? "single" : "penalties";
}
/** The pounds that the game pays in a round: a fixed sum, or a share of what is left of the cup's fund (Cup::pay_round_prize_money 0x522240). Every tie that pays a share makes the fund
 *  smaller for the next one, so these are the averages of the round. The knock-out rounds after groups have no fund: there a share is nothing. */
function gameMoney(c, s) {
    const b = body(s), n = s.rounds.length;
    let fund = c.groups ? 0 : c.fund, shares = false;
    const money = s.rounds.map((_, i) => {
        const r = rowOf(s, i), ties = Math.max(1, b.readInt16LE(r + R_TIES)), win = b.readInt32LE(r + R_WIN), lose = b.readInt32LE(r + R_LOSE);
        let w = 0, l = 0;
        for (let k = 0; k < ties; k++) {
            let x = win, y = lose;
            if (win === -1) {
                x = Math.trunc(Math.trunc(fund / (n - i)) / ties);
                if (lose === -1) {
                    y = Math.trunc(x / 4);
                    x = Math.trunc((x * 3) / 4);
                }
            }
            if (y === -1)
                y = 0;
            fund -= x + y;
            w += x;
            l += y;
        }
        if (win === -1 && fund)
            shares = true;
        return [Math.max(0, Math.round(w / ties)), Math.max(0, Math.round(l / ties))];
    });
    return { money, shares };
}
const changed = (s) => !!(s.off || s.shape || s.formats?.some(f => f !== "game") || s.money || s.seeded !== undefined || s.lowerHome !== undefined);
const germanSizes = (sized) => { const m = (0, sizes_1.changedSizes)(sized), of = (d, n) => m.get((0, binary_1.norm)(d)) ?? n; return of("German First Division", 18) + of("German Second Division", 18); };
/** clubs of the lower divisions that the German Cup can take */
function germanLower(w) {
    const nat = w.nation("German First Division"), low = w.id("A Lower Division");
    let n = 0;
    for (let c = 0; c < w.db.nDom; c++) {
        const o = c * S.CLUB_SIZE;
        if (w.db.cbuf.readInt32LE(o + S.C_NATION) === nat && w.db.cbuf.readInt32LE(o + S.C_DIV) === low && !/(\s(b|ii|iii|2|3|c)|reserves?|\su-?\d\d|amateure?)$/i.test(w.db.clubNames[c].trim()))
            n++;
    }
    return n;
}
function cupStates(patches) { const m = new Map(); for (const p of patches)
    if (p.id.startsWith(CUP) && D.cups[p.id.slice(CUP.length)])
        m.set(p.id.slice(CUP.length), (p.data ?? {})); return m; }
/** `sized`: the places whose League Sizes are changed */
function cupChoices(dir, patches, sized) {
    const w = new Names(dir), on = cupStates(patches), teams = germanSizes(sized);
    return Object.entries(D.cups).map(([key, c]) => ({
        key, place: c.place, nation: w.nationName(c.name, c.place), name: w.name(c.name), groups: c.groups, canStop: c.off !== undefined, canSeed: c.shapes[0].rounds.length > 1,
        shapes: c.shapes.map((s, k) => {
            const b = body(s), { money, shares } = gameMoney(c, s);
            let why = "";
            if (k && key === "GerCup") {
                const need = s.rounds[0][1] - teams, have = germanLower(w);
                if (have < need)
                    why = `The cup needs ${need} clubs of the lower divisions, and the database has ${have}.`;
            }
            return { name: s.name, why, shares, rounds: s.rounds.map((r, i) => ({ round: label(r[0], i, s.rounds.length), clubs: r[1], game: gameFormat(b, rowOf(s, i)), formats: formatsOf(r), money: money[i] })) };
        }),
        state: on.get(key) ?? {}, changed: on.has(key), why: w.missing([c.name]),
    }));
}
const WORDS = { game: "", single: "one game with extra time and penalties", penalties: "one game with penalties at once", replay: "replay", legs: "two games", legsPlain: "two games without away goals" };
/** The change of the exe for a cup, null = the cup of the game. Every value is checked: only what the game was seen to play comes out. */
function cupPatch(key, state, cupName) {
    const c = D.cups[key];
    if (!c)
        throw new binary_1.CMError(`the cup "${key}" cannot change`);
    const name = cupName ?? c.name;
    if (!changed(state))
        return null;
    if (state.off) {
        if (c.off === undefined)
            throw new binary_1.CMError(`${name} cannot be taken out: its winner plays in other cups`);
        return { id: CUP + key, note: `${name}: not played`, bytes: [{ at: c.off, old: "74", new: "eb" }], data: { off: true } };
    }
    const s = c.shapes[state.shape ?? 0];
    if (!s)
        throw new binary_1.CMError(`${name} has no such number of clubs`);
    const b = body(s), n = s.rounds.length, said = [], data = {};
    if (state.shape) {
        data.shape = state.shape;
        said.push(s.name);
    }
    const f = state.formats;
    if (f && f.length !== n)
        throw new binary_1.CMError(`${name} has ${n} rounds`);
    if (f?.some(x => x !== "game")) {
        data.formats = f.slice();
        const kinds = new Set();
        f.forEach((x, i) => {
            if (x === "game")
                return;
            const r = rowOf(s, i), round = s.rounds[i];
            if (!formatsOf(round).includes(x))
                throw new binary_1.CMError(`${name}: round ${i + 1} has no room for "${WORDS[x] || x}" before the next one`);
            const [first, decider, second, legs, replays, days] = x === "single" ? [3, 0, 0, 1, 0, 0] : x === "penalties" ? [1, 0, 0, 1, 0, 0] : x === "replay" ? [0, 3, 0, 1, 1, gapFor("replay", round)] : [0, x === "legs" ? 3 : 7, 0, 2, 0, gapFor("legs", round)];
            b.writeUInt16LE(first | (b.readUInt16LE(r + R_FIRST) & KEEP), r + R_FIRST);
            b.writeUInt16LE(decider, r + R_DECIDER);
            b.writeUInt16LE(second, r + R_SECOND);
            b[r + R_LEGS] = legs;
            b[r + R_REPLAYS] = replays;
            b[r + R_DAYS] = days;
            if (legs === 2)
                b.writeInt32LE(0, r + R_VENUE); // each club plays once at home
            kinds.add(WORDS[x]);
        });
        said.push([...kinds].join(", "));
    }
    if (state.money) {
        // all rounds or none: a round that gets a share of the fund would get what the fixed sums leave, and that can be less than nothing
        if (state.money.length !== n)
            throw new binary_1.CMError(`${name} has ${n} rounds`);
        data.money = state.money.map(m => [m[0], m[1]]);
        state.money.forEach((m, i) => { for (const v of m)
            if (!Number.isInteger(v) || v < 0 || v > 20e6)
                throw new binary_1.CMError(`${name}: prize money is a whole number from 0 to 20,000,000`); b.writeInt32LE(m[0], rowOf(s, i) + R_WIN); b.writeInt32LE(m[1], rowOf(s, i) + R_LOSE); });
        said.push("other prize money");
    }
    const bit = (at, mask, v) => { for (let i = 0; i < n; i++) {
        const r = rowOf(s, i) + at, x = b.readUInt16LE(r);
        b.writeUInt16LE(v ? x | mask : x & ~mask, r);
    } };
    if (n > 1 && state.seeded !== undefined) {
        data.seeded = state.seeded;
        bit(R_FIRST, SEEDED, state.seeded);
        said.push(state.seeded ? "seeded draw" : "open draw");
    }
    if (n > 1 && state.lowerHome !== undefined) {
        data.lowerHome = state.lowerHome;
        bit(R_DRAW, LOWER_HOME, state.lowerHome);
        said.push(state.lowerHome ? "the lower club at home" : "home by the draw");
    }
    if (!said.length)
        return null;
    void R_ID;
    return { id: CUP + key, note: `${name}: ${said.join(", ")}`, bytes: [{ at: s.at, old: s.old, new: b.toString("hex") }, ...s.extra], data };
}
/** The German Cup fills its list with clubs of the lower divisions first, up to a fixed number, then with all clubs of the two Bundesligas. The number has to leave exactly their places
 *  free: it follows the size of the Second Division and the size of the cup. null = as in the original exe. */
function germanCupFilling(states, sized) {
    const g = states.get("GerCup"), total = D.cups.GerCup.shapes[g && !g.off ? g.shape ?? 0 : 0].rounds[0][1], lower = total - germanSizes(sized);
    if (lower === 28)
        return null;
    const v = Buffer.alloc(4);
    v.writeUInt32LE(lower * 6);
    return { id: FILL, note: `${D.cups.GerCup.name}: ${lower} clubs of the lower divisions`, bytes: [0x1d95a5, 0x1d960b].map(at => ({ at, old: "a8000000", new: v.toString("hex") })) };
}
