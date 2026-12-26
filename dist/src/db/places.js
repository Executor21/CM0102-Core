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
exports.placeFor = placeFor;
exports.findPlaces = findPlaces;
exports.isPlaceName = isPlaceName;
exports.isGivenName = isGivenName;
exports.givePlaces = givePlaces;
// Old databases (65-66, 70-71, 77-78, 84-85): nations that their own exe plays and the CM0102 exe does not take the place of nations that have hardly any squads there
// (Yugoslavia the place of Croatia, Hungary the place of Japan ...). The work is done by swap.ts, after Adapt has made the database.
// Here: which nation takes which place, how its competitions are called, and the order of its clubs in the original database (its own first division goes first).
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const binary_1 = require("./binary");
const text_1 = require("./text");
const swap_1 = require("./swap");
const CLUB = 581, COMP = 107, NATION = 290, HIST = 26;
const low = (s) => String(s ?? "").trim().toLowerCase();
const isReserveSide = (s) => /(\s(b|ii|iii|2|3|c)|reserves?|\su-?\d\d)$/i.test(s.trim());
const PLACES = [
    { slot: "Croatia", nation: "Yugoslavia", tiers: [/ first division$/i, / second division\b/i, / lower division$/i],
        names: { "Croatian First Division": "Yugoslav First Division", "Croatian Second Division": "Yugoslav Second Division", "Croatian Second Division North": "Yugoslav Second Division North", "Croatian Second Division South": "Yugoslav Second Division South", "Croatian Cup": "Yugoslav Cup", "Croatian Super Cup": "Yugoslav Super Cup" } },
    { slot: "South Korea", nation: "Czechoslovakia", tiers: [/ first league$/i, / second league$|national football league$/i],
        names: { "Korean League": "Czechoslovak First League", "Korean FA Cup": "Czechoslovak Cup" } },
    { slot: "Japan", nation: "Hungary", tiers: [/ bajnokság i$/i, / bajnokság ii\b/i, / bajnokság iii\b/i, / lower division$/i],
        names: { "Japanese J-League 1": "Hungarian Nemzeti Bajnokság I", "Japanese J-League 2": "Hungarian Nemzeti Bajnokság II", "Japanese Football League": "Hungarian Nemzeti Bajnokság III", "Japanese University League": "Hungarian Fourth Division", "Japanese Administrative Division": "Hungarian Lower Division", "Japanese Emperor's Cup": "Magyar Kupa" } },
    { slot: "Finland", nation: "East Germany", tiers: [/oberliga$/i, /ddr-liga\b/i, /bezirksliga$/i],
        names: { "Finnish Premier Division": "German DDR-Oberliga", "Finnish First Division": "German DDR-Liga", "Finnish First Division North": "German DDR-Liga Staffel A", "Finnish First Division South": "German DDR-Liga Staffel B", "Finnish Lower Division": "German DDR-Bezirksliga", "Finnish Cup": "FDGB-Pokal" } },
    { slot: "Northern Ireland", nation: "Bulgaria", tiers: [/ a group$/i, / b group\b/i],
        names: { "Northern Irish League Premier Division": "Bulgarian A Group", "Northern Irish League First Division": "Bulgarian B Group", "Northern Irish League Lower Division": "Bulgarian Lower Division", "Northern Irish Cup": "Bulgarian Cup", "Northern Irish Charity Shield": "Bulgarian Super Cup" } },
];
/** the place that suits an old nation, and the names of its competitions there (Old Nations of CM Database Builder) */
function placeFor(nation) { const p = PLACES.find(x => low(x.nation) === low(nation)); return p ? { slot: p.slot, names: { ...p.names } } : null; }
const people = (b, o) => { let n = 0; for (let j = 0; j < 50; j++)
    if (b.readInt32LE(o + 215 + 4 * j) >= 0)
        n++; return n; };
const rowOf = (b, size, name) => { for (let o = 0; o + size <= b.length; o += size)
    if (low((0, text_1.decodeText)(b, o + 4, 51)) === low(name))
        return o / size; return -1; };
/** the nations of an old database that can take a place */
function findPlaces(nationB, clubB) {
    const squads = new Map();
    for (let o = 0; o + CLUB <= clubB.length; o += CLUB)
        if (people(clubB, o) >= 11) {
            const n = clubB.readInt32LE(o + 83);
            squads.set(n, (squads.get(n) ?? 0) + 1);
        }
    const out = [];
    for (const p of PLACES) {
        const a = rowOf(nationB, NATION, p.slot), b = rowOf(nationB, NATION, p.nation);
        if (a < 0 || b < 0 || nationB.readInt32LE(b * NATION + 113) < 0)
            continue;
        const slotClubs = squads.get(nationB.readInt32LE(a * NATION)) ?? 0, clubs = squads.get(nationB.readInt32LE(b * NATION)) ?? 0;
        if (clubs >= 8 && clubs > slotClubs)
            out.push({ nation: p.nation, slot: p.slot, clubs, slotClubs, on: slotClubs < 10 && clubs >= 10 });
    }
    return out;
}
/** true for a name that the league code of one of these places looks for: Adapt leaves it with the exe's own name, the swap gives it the new one */
function isPlaceName(slots, name) {
    const words = { croatia: /^croatian\b/i, "south korea": /^(south )?korean\b/i, japan: /^(japanese\b|j cup$)/i, finland: /^finnish\b/i, "northern ireland": /^(northern (irish|ireland)|irish (league |cup$|presidents))/i };
    return slots.some(s => words[low(s)]?.test(name.trim()));
}
/** Is this a name that a competition of a nation in one of the places gets? No other nation may keep it (the 70-71 calls a Norwegian division "Hungarian Nemzeti Bajnokság II"). */
function isGivenName(slots, name) {
    return PLACES.some(p => slots.some(s => low(s) === low(p.slot)) && Object.values(p.names).some(n => low(n) === low(name)));
}
/** Gives the places in a database that Adapt has just written. `src` = the original database, `refComps` = club_comp.dat of the CM0102 database.
 *  `renames` = the names that the exe looks for so far; returns the names and code changes to add. */
function givePlaces(dataDir, src, refComps, chosen, renames, report) {
    const rd = (f) => fs.readFileSync(path.join(src, f)), club = rd("club.dat"), comp = rd("club_comp.dat"), nation = rd("nation.dat"), hist = rd("club_comp_history.dat");
    const compName = (i) => i >= 0 && (i + 1) * COMP <= comp.length ? (0, text_1.decodeText)(comp, i * COMP + 4, 51).trim() : "";
    let ren = renames.slice(), patches = [];
    // Adapt has renamed rows for the leagues of the places (the Yugoslav First Division became the "Croatian A1 Division"): they get their own names back, unless another row has that name now
    {
        const f = path.join(dataDir, "club_comp.dat"), b = fs.readFileSync(f), slots = chosen.map(c => c.slot), now = new Set();
        let n = 0;
        for (let o = 0; o + COMP <= b.length; o += COMP)
            now.add(low((0, text_1.decodeText)(b, o + 4, 51)));
        for (let i = 0; (i + 1) * COMP <= comp.length; i++) {
            const is = (0, text_1.decodeText)(b, i * COMP + 4, 51), was = compName(i);
            if (low(is) === low(was) || !isPlaceName(slots, is) || now.has(low(was)))
                continue;
            comp.copy(b, i * COMP + 4, i * COMP + 4, i * COMP + 89);
            now.add(low(was));
            n++;
        }
        if (n) {
            fs.writeFileSync(f, b);
            report.push(`PLACES: ${n} competitions that had taken a name of ${slots.join(", ")} have their own name again`);
        }
    }
    for (const c of chosen) {
        const p = PLACES.find(x => x.nation === c.nation && x.slot === c.slot);
        if (!p)
            throw new binary_1.CMError(`${c.nation} cannot take the place of ${c.slot}`);
        const id = nation.readInt32LE(rowOf(nation, NATION, p.nation) * NATION), list = [];
        for (let r = 0; (r + 1) * CLUB <= club.length; r++) {
            const o = r * CLUB;
            if (club.readInt32LE(o + 83) !== id)
                continue;
            const t = p.tiers.findIndex(x => x.test(compName(club.readInt32LE(o + 87))));
            list.push({ club: r, reserve: Number(isReserveSide((0, text_1.decodeText)(club, o + 4, 51))), tier: t < 0 ? 99 : t, empty: Number(people(club, o) < 11), rep: club.readInt16LE(o + 128) });
        }
        list.sort((a, b) => a.reserve - b.reserve || a.tier - b.tier || a.empty - b.empty || b.rep - a.rep || a.club - b.club);
        const own = new Map();
        for (let i = 0; (i + 1) * COMP <= comp.length; i++)
            if (comp.readInt32LE(i * COMP + 93) === id) {
                const history = [];
                for (let o = 0; o + HIST <= hist.length; o += HIST)
                    if (hist.readInt32LE(o + 4) === i)
                        history.push(Buffer.from(hist.subarray(o, o + HIST)));
                own.set(low(compName(i)), { row: Buffer.from(comp.subarray(i * COMP, (i + 1) * COMP)), history });
            }
        const to = (kind, from) => ren.find(x => x.kind === kind && low(x.from) === low(from))?.to ?? from;
        const res = (0, swap_1.swapNations)(dataDir, { slot: to("nation", p.slot), nation: to("nation", p.nation), names: p.names, adapt: { renames: ren, patches, order: list.map(x => x.club), own, refComps } });
        const key = (x) => x.kind + "|" + low(x.from), mine = new Set(res.renames.map(key));
        ren = [...ren.filter(x => !mine.has(key(x))), ...res.renames];
        patches = res.patches;
        for (const n of res.notes)
            report.push(`PLACE ${p.nation}: ${n}`);
    }
    return { renames: ren, patches };
}
