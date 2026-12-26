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
// Core 2.6: Promotion And Relegation, and Cups. Needs env CM_CLEAN_DATA for what reads the database, CM_CLEAN_EXE for the bytes; else skipped.
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const api = __importStar(require("../../src/db/api"));
const DATA = __importStar(require("../../src/db/compsdata.json"));
const SIZES = __importStar(require("../../src/db/sizesdata.json"));
const CLEAN = process.env.CM_CLEAN_DATA, EXE = process.env.CM_CLEAN_EXE, D = DATA.default ?? DATA, Z = SIZES.default ?? SIZES, ROW = 49;
const len = (b) => b.old.length / 2, touch = (x, y) => x.some(p => y.some(q => p.at < q.at + len(q) && q.at < p.at + len(p)));
const cupBytes = (key) => D.cups[key].shapes.flatMap((s) => [{ at: s.at, old: s.old, new: s.new }, ...s.extra]);
(0, node_test_1.test)("2.6: the bytes fit the original exe", { skip: !EXE }, () => {
    const b = fs.readFileSync(EXE), fits = (l, who) => { for (const x of l) {
        strict_1.default.equal(b.subarray(x.at, x.at + len(x)).toString("hex"), x.old, `${who} ${x.at.toString(16)}`);
        strict_1.default.equal(x.old.length, x.new.length);
    } };
    for (const [n, p] of Object.entries(D.places))
        for (const o of p.options)
            fits(o.bytes, n);
    for (const n of Object.keys(D.cups)) {
        fits(cupBytes(n), n);
        if (D.cups[n].off !== undefined)
            strict_1.default.equal(b[D.cups[n].off], 0x74, n);
    }
    for (const g of api.germanCupFilling(new Map([["GerCup", { shape: 1 }]]), ["Germany"]).bytes)
        strict_1.default.equal(b.subarray(g.at, g.at + 4).toString("hex"), g.old);
});
(0, node_test_1.test)("2.6: what goes down comes up, and no part touches another", () => {
    const parts = [...Object.entries(D.places).map(([n, p]) => ["places " + n, p.options.flatMap((o) => o.bytes)]), ...Object.keys(D.cups).map(n => ["cup " + n, cupBytes(n)]), ...Object.entries(Z).map(([n, p]) => ["sizes " + n, p.bytes])], hits = [];
    for (let i = 0; i < parts.length; i++)
        for (let j = i + 1; j < parts.length; j++)
            if (touch(parts[i][1], parts[j][1]))
                hits.push(`${parts[i][0]} - ${parts[j][0]}`);
    strict_1.default.deepEqual(hits, ["places Italy - sizes Italy"]); // the one byte of the Italian Cup: both write the same value
    const one = (l) => l.find(b => D.places.Italy.options[0].bytes.some((x) => x.at === b.at));
    strict_1.default.equal(one(Z.Italy.bytes).new, D.places.Italy.options[0].bytes.find((x) => x.at === one(Z.Italy.bytes).at).new);
    for (const [n, p] of Object.entries(D.places))
        for (const places of [p.game, ...p.options.map((o) => o.places)])
            if (!["Croatia", "Belgium"].includes(n))
                for (let i = 1; i < places.length; i++) {
                    const [up, po] = places[i], [, , down, out] = places[i - 1];
                    strict_1.default.equal(up + (po && !down ? 1 : 0), out, `${n} ${i}`);
                    if (down)
                        strict_1.default.ok(po || n === "Holland", n);
                }
});
(0, node_test_1.test)("2.6: a patch for every option of every nation, nothing for the game's own", () => {
    for (const n of Object.keys(D.places)) {
        D.places[n].options.forEach((_, i) => { const p = api.placePatch(n, i); strict_1.default.equal(api.placeOn(n, [p]), i, n); });
        strict_1.default.equal(api.placePatch(n, -1), null);
        strict_1.default.equal(api.placeOn(n, []), -1);
    }
    strict_1.default.throws(() => api.placePatch("England", 9), /no such rules/);
    strict_1.default.throws(() => api.placePatch("Wales", 0), /cannot change/);
});
(0, node_test_1.test)("2.6: the table of a cup gets what was chosen and nothing else", () => {
    const s = D.cups.EngFaCup.shapes[0], n = s.rounds.length, was = Buffer.from(s.new, "hex"), row = (b, i) => b.subarray(s.table + i * ROW, s.table + (i + 1) * ROW), formats = Array(n).fill("game");
    formats[2] = "single";
    formats[n - 2] = "legs";
    const p = api.cupPatch("EngFaCup", { formats }), b = Buffer.from(p.bytes[0].new, "hex");
    strict_1.default.equal(p.bytes[0].at, s.at);
    strict_1.default.ok(b.subarray(0, s.table).equals(was.subarray(0, s.table)));
    for (let i = 0; i < n; i++)
        strict_1.default.equal(row(b, i).equals(row(was, i)), i !== 2 && i !== n - 2, String(i));
    strict_1.default.equal(row(b, 2).readUInt16LE(6) & 3, 3);
    strict_1.default.equal(row(b, 2)[25], 0);
    strict_1.default.equal(row(b, n - 2)[26], 2);
    strict_1.default.equal(row(b, n - 2).readInt32LE(12), 0);
    const money = s.rounds.map((_, i) => [i * 1000, i]), m = Buffer.from(api.cupPatch("EngFaCup", { money }).bytes[0].new, "hex");
    for (let i = 0; i < n; i++)
        strict_1.default.deepEqual([row(m, i).readInt32LE(32), row(m, i).readInt32LE(36)], money[i]);
    strict_1.default.equal(api.cupPatch("EngFaCup", {}), null);
    strict_1.default.equal(api.cupPatch("EngFaCup", { formats: Array(n).fill("game") }), null);
});
(0, node_test_1.test)("2.6: what was not played is refused", () => {
    const n = D.cups.EngFaCup.shapes[0].rounds.length;
    strict_1.default.throws(() => api.cupPatch("EngFaCup", { off: true }), /cannot be taken out/);
    strict_1.default.throws(() => api.cupPatch("EngFaTrophy", { off: true }), /cannot be taken out/);
    strict_1.default.throws(() => api.cupPatch("EuroCup", { off: true }), /cannot change/);
    strict_1.default.throws(() => api.cupPatch("EngFaCup", { formats: ["legs"] }), /rounds/);
    strict_1.default.throws(() => api.cupPatch("EngFaCup", { shape: 3 }), /no such number/);
    strict_1.default.throws(() => api.cupPatch("EngFaCup", { money: Array(n).fill([-1, 0]) }), /whole number/);
    strict_1.default.throws(() => api.cupPatch("EngFaCup", { money: [[1, 1]] }), /rounds/);
    strict_1.default.deepEqual(api.cupPatch("EngCharity", { off: true }).bytes, [{ at: D.cups.EngCharity.off, old: "74", new: "eb" }]);
    let tight = 0;
    for (const [k, c] of Object.entries(D.cups))
        c.shapes[0].rounds.forEach((r, i) => { if (r[2] >= 10)
            return; tight++; const f = Array(c.shapes[0].rounds.length).fill("game"); f[i] = "legs"; strict_1.default.throws(() => api.cupPatch(k, { formats: f }), /no room/, k); });
    strict_1.default.ok(tight > 0);
});
(0, node_test_1.test)("2.6: the German Cup takes as many lower clubs as the two divisions leave", () => {
    const of = (shape, sized) => { const p = api.germanCupFilling(new Map([["GerCup", shape ? { shape } : {}]]), sized); return p ? Buffer.from(p.bytes[0].new, "hex").readUInt32LE(0) / 6 : 28; };
    strict_1.default.deepEqual([of(0, []), of(0, ["Germany"]), of(1, []), of(1, ["Germany"])], [28, 26, 92, 90]);
});
(0, node_test_1.test)("2.6: the window gets every nation and cup of the clean database", { skip: !CLEAN }, () => {
    const p = api.placeChoices(CLEAN, []), c = api.cupChoices(CLEAN, [], []);
    strict_1.default.equal(p.length, 20);
    strict_1.default.equal(c.length, 51);
    strict_1.default.ok([...p, ...c].every(x => !x.why));
    strict_1.default.ok(p.every(x => x.on === -1));
    strict_1.default.ok(c.every(x => !x.changed && x.shapes.every(s => !s.why)));
    const fa = c.find(x => x.key === "EngFaCup");
    strict_1.default.equal(fa.shapes[0].rounds[fa.shapes[0].rounds.length - 1].round, -3);
    strict_1.default.ok(!fa.canStop);
    strict_1.default.ok(fa.shapes[0].rounds.every(r => r.formats[0] === "game" && r.money.every(m => m >= 0)));
});
