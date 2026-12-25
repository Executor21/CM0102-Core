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
// The Leinster Senior Cup of the exe has 16 places: 4 clubs of the Leinster Senior League and every Premier/First Division club whose stadium is in Leinster.
// A 13th club is written past the end of the table (0x636a80) and Windows closes the game without a message; the count is read from the FILES, not from the report.
(0, node_test_1.test)("exactly 12 Premier and First Division clubs of Ireland play in Leinster", { skip: !RETRO || !CLEAN }, () => {
    const plan = (0, adapt_1.adaptPlan)(RETRO, CLEAN);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "leinster-")), dir = path.join(out, "o");
    const choices = {};
    for (const it of plan.items)
        choices[it.id] = it.on;
    (0, adapt_1.adaptApply)(RETRO, dir, choices, { gameData: CLEAN, full: true, text: false });
    const rd = (f) => fs.readFileSync(path.join(dir, "Data", f)), club = rd("club.dat"), comp = rd("club_comp.dat"), st = rd("stadium.dat"), ct = rd("city.dat");
    const text = (b, o) => { const s = b.toString("latin1", o, o + 51); return s.slice(0, (s + "\0").indexOf("\0")); };
    let leinster = 0, clubs = 0;
    for (let o = 0; o + 581 <= club.length; o += 581) {
        const d = club.readInt32LE(o + 87);
        if (d < 0 || !/^Irish (Premier|First) Division$/.test(text(comp, d * 107 + 4)))
            continue;
        clubs++;
        const s = club.readInt32LE(o + 0x69);
        if (s < 0)
            continue;
        const c = st.readInt32LE(s * 78 + 0x38);
        if (c < 0)
            continue;
        if (/^(Dubl.*|Bray|Longford|Dundalk|Drogheda|Athlone|Kilkenny)$/.test(text(ct, c * 56 + 4)))
            leinster++;
    }
    strict_1.default.equal(clubs, 22);
    strict_1.default.equal(leinster, 12);
    fs.rmSync(out, { recursive: true, force: true });
});
// bra_cup..cpp 974: the Brazilian Cup needs 5 National First Division clubs in the state championships after the best club of each state has left the list.
(0, node_test_1.test)("the state championships of Brazil hold enough National First Division clubs for the Brazilian Cup", { skip: !RETRO || !CLEAN }, () => {
    const plan = (0, adapt_1.adaptPlan)(RETRO, CLEAN);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "bracup-")), dir = path.join(out, "o");
    const choices = {};
    for (const it of plan.items)
        choices[it.id] = it.on;
    (0, adapt_1.adaptApply)(RETRO, dir, choices, { gameData: CLEAN, full: true, text: false });
    const club = fs.readFileSync(path.join(dir, "Data", "club.dat")), comp = fs.readFileSync(path.join(dir, "Data", "club_comp.dat"));
    const name = (i) => { const s = i < 0 ? "" : comp.toString("latin1", i * 107 + 4, i * 107 + 55); return s.slice(0, (s + "\0").indexOf("\0")); };
    const best = new Map();
    let firstDiv = 0;
    for (let o = 0; o + 581 <= club.length; o += 581) {
        const state = club.readInt32LE(o + 96);
        if (!/^Brazilian .* State Championship$/.test(name(state)))
            continue;
        const first = name(club.readInt32LE(o + 87)) === "Brazilian National First Division", rep = club.readInt16LE(o + 128), b = best.get(state);
        if (first)
            firstDiv++;
        if (!b || rep > b.rep)
            best.set(state, { rep, first });
    }
    strict_1.default.equal(best.size, 12);
    strict_1.default.ok(firstDiv - [...best.values()].filter(b => b.first).length >= 5, `${firstDiv} First Division clubs in the state championships`);
    fs.rmSync(out, { recursive: true, force: true });
});
// The makers of 70-71 exchanged the names: the row "West Germany" holds the clubs and "Germany" is empty (the same for Soviet Union / Russia).
(0, node_test_1.test)("1.8: West Germany and the Soviet Union play in the leagues of Germany and Russia with their own clubs", { skip: !RETRO || !CLEAN }, () => {
    const plan = (0, adapt_1.adaptPlan)(RETRO, CLEAN, undefined, true);
    strict_1.default.deepEqual(plan.oldNations.map(o => `${o.old}>${o.main}`).sort(), ["Soviet Union>Russia", "West Germany>Germany"]);
    for (const n of ["Germany", "Russia"])
        strict_1.default.equal(plan.leagues.find(l => l.nation === n)?.playable, true);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "oldnat-")), dir = path.join(out, "o");
    const choices = {};
    for (const it of plan.items)
        choices[it.id] = it.on;
    (0, adapt_1.adaptApply)(RETRO, dir, choices, { gameData: CLEAN, full: true, text: false, playOld: true });
    strict_1.default.deepEqual((0, reslot_1.slotReport)(path.join(dir, "Data"), CLEAN, ["Germany", "Russia"]).filter(x => x.have < x.want), []);
    const rd = (f) => fs.readFileSync(path.join(dir, "Data", f)), club = rd("club.dat"), comp = rd("club_comp.dat"), nation = rd("nation.dat");
    const text = (b, o) => { const s = b.toString("latin1", o, o + 51); return s.slice(0, (s + "\0").indexOf("\0")); };
    const nationOf = (name) => { for (let o = 0; o < nation.length; o += 290)
        if (text(nation, o + 4) === name)
            return o / 290; return -1; };
    const retro = fs.readFileSync(path.join(RETRO, "nation.dat"));
    for (const [league, main, old] of [["German First Division", "Germany", "West Germany"], ["Russian Premier Division", "Russia", "Soviet Union"]]) {
        let own = 0, all = 0;
        for (let o = 0; o + 581 <= club.length; o += 581) {
            const d = club.readInt32LE(o + 87);
            if (d < 0 || text(comp, d * 107 + 4) !== league)
                continue;
            all++;
            const n = club.readInt32LE(o + 83);
            if (text(retro, n * 290 + 4) === old && nationOf(main) === n)
                own++;
        }
        strict_1.default.ok(all >= 16, `${league}: ${all}`);
        strict_1.default.equal(own, all);
    }
    fs.rmSync(out, { recursive: true, force: true });
});
// Nations of the time without a league in the clean exe take the place of nations that are not needed.
(0, node_test_1.test)("1.9: Yugoslavia, Czechoslovakia, Hungary, East Germany and Bulgaria take the places of Croatia, South Korea, Japan, Finland and Northern Ireland", { skip: !RETRO || !CLEAN || !process.env.CM_CLEAN_EXE }, () => {
    const plan = (0, adapt_1.adaptPlan)(RETRO, CLEAN, undefined, true);
    strict_1.default.deepEqual(plan.places.map(p => `${p.nation}>${p.slot}`), ["Yugoslavia>Croatia", "Czechoslovakia>South Korea", "Hungary>Japan", "East Germany>Finland", "Bulgaria>Northern Ireland"]);
    const choices = {};
    for (const it of plan.items)
        choices[it.id] = it.on;
    const tops = [["Yugoslavia", "Yugoslav First Division", 16], ["Czechoslovakia", "Czechoslovak First League", 10], ["Hungary", "Hungarian Nemzeti Bajnokság I", 16], ["East Germany", "German DDR-Oberliga", 12], ["Bulgaria", "Bulgarian A Group", 10]];
    for (const keepNames of [false, true]) {
        const out = fs.mkdtempSync(path.join(os.tmpdir(), "places-")), dir = path.join(out, "o");
        (0, adapt_1.adaptApply)(RETRO, dir, choices, { gameData: CLEAN, full: true, text: false, playOld: true, keepNames, exe: process.env.CM_CLEAN_EXE, places: plan.places.map(p => p.nation) });
        const rd = (d, f) => fs.readFileSync(path.join(d, f)), D = path.join(dir, "Data"), club = rd(D, "club.dat"), comp = rd(D, "club_comp.dat"), nation = rd(D, "nation.dat"), src = rd(RETRO, "club.dat"), srcComp = rd(RETRO, "club_comp.dat");
        const text = (b, o) => { const s = b.toString("latin1", o, o + 51); return s.slice(0, (s + "\0").indexOf("\0")); };
        const exe = fs.readFileSync(path.join(dir, path.basename(process.env.CM_CLEAN_EXE)));
        for (const [n, league, size] of tops) {
            let have = 0;
            for (let o = 0; o + 581 <= club.length; o += 581) {
                const d = club.readInt32LE(o + 87);
                if (d < 0 || text(comp, d * 107 + 4) !== league)
                    continue;
                have++;
                strict_1.default.equal(text(nation, club.readInt32LE(o + 83) * 290 + 4), n);
                strict_1.default.match(text(srcComp, src.readInt32LE(o + 87) * 107 + 4), /First Division$|First League$|Bajnokság I$|Oberliga$|A Group$/, text(club, o + 4)); // a first division club of the original
            }
            strict_1.default.equal(have, size, league);
            strict_1.default.ok(exe.includes(Buffer.from(league + "\0", "latin1")), `${league} in the exe`);
            const names = [];
            for (let o = 0; o + 107 <= comp.length; o += 107)
                names.push(text(comp, o + 4));
            strict_1.default.equal(names.filter(x => x === league).length, 1);
        }
        fs.rmSync(out, { recursive: true, force: true });
    }
});
