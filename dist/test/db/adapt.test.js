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
// 3.2.0: Adapt To CM0102: names the exe looks for, new rows / renames / empty clubs, written to a new folder
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const adapt_1 = require("../../src/db/adapt");
const SYN = path.join(path.resolve(__dirname, ".."), "testdata");
const OLD = "/mnt/project-files/CM/00-01/Data"; // the original CM 00/01 database, if this machine has it
(0, node_test_1.test)("3.2.0: names that are the same thing under another spelling are alike, others are not", () => {
    const a = (x, y) => (0, adapt_1.similarity)((0, adapt_1.words)(x), (0, adapt_1.words)(y));
    strict_1.default.equal(a("Turkish Premier Division", "Turkish First Division"), 1);
    strict_1.default.ok(a("Brazilian Nat. 1st Division Player of the Year", "Brazilian 1st Division Player of the Year") >= 0.8);
    strict_1.default.ok(a("Brazilian Bahia Lower Division", "Brazilian South Lower Division") < 0.7);
});
(0, node_test_1.test)("3.2.0: the result never goes into the database folder or into a folder that is not empty", () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "cma-"));
    for (const f of fs.readdirSync(path.join(SYN, "v2")))
        fs.copyFileSync(path.join(SYN, "v2", f), path.join(d, f));
    strict_1.default.throws(() => (0, adapt_1.adaptApply)(d, d, {}), /another folder/);
    const o = fs.mkdtempSync(path.join(os.tmpdir(), "cmo-"));
    fs.writeFileSync(path.join(o, "x"), "1");
    strict_1.default.throws(() => (0, adapt_1.adaptApply)(d, o, {}), /not empty/);
});
(0, node_test_1.test)("3.2.0: an original CM 00/01 database: every name the exe looks for is there afterwards (clubs need the CM0102 Data folder)", { skip: !fs.existsSync(OLD) }, () => {
    const plan = (0, adapt_1.adaptPlan)(OLD);
    strict_1.default.equal(plan.missing, 119);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "cmr-"));
    const choices = {};
    for (const i of plan.items)
        choices[i.id] = i.on;
    const r = (0, adapt_1.adaptApply)(OLD, out, choices, { full: true, text: false });
    strict_1.default.equal(r.added.colours, 1);
    strict_1.default.ok(r.added.awards >= 40 && r.added.comps >= 30);
    const again = (0, adapt_1.adaptPlan)(path.join(out, "Data"));
    strict_1.default.equal(again.missing, plan.counts.cannot); // only the clubs that need the game's Data folder
    strict_1.default.equal(fs.readFileSync(path.join(OLD, "club_comp.dat")).length < fs.readFileSync(path.join(out, "Data", "club_comp.dat")).length, true);
    // the original is untouched: planning it again gives the same result
    strict_1.default.equal((0, adapt_1.adaptPlan)(OLD).missing, 119);
});
const GAME = "/mnt/project-files/Full Games Installation Folder/Championship Manager 01-02/Data", OLD99 = "/mnt/project-files/CM/99-00/Data";
(0, node_test_1.test)("3.2.0: CM 99/00: missing nations are added with a senior and an under-21 team, the under-21 ids move up", { skip: !fs.existsSync(OLD99) || !fs.existsSync(GAME) }, () => {
    const plan = (0, adapt_1.adaptPlan)(OLD99, GAME);
    strict_1.default.equal(plan.counts.cannot, 0);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "cmn-"));
    const choices = {};
    for (const i of plan.items)
        choices[i.id] = i.on;
    const r = (0, adapt_1.adaptApply)(OLD99, out, choices, { gameData: GAME, full: true, text: false });
    strict_1.default.equal(r.nations, 7);
    const n0 = fs.statSync(path.join(OLD99, "nation.dat")).size / 290, n1 = fs.statSync(path.join(out, "Data", "nation.dat")).size / 290;
    strict_1.default.equal(n1, n0 + 7);
    const nc = fs.readFileSync(path.join(out, "Data", "nat_club.dat")), nDom = fs.statSync(path.join(out, "Data", "club.dat")).size / 581;
    strict_1.default.equal(nc.length / 581, 2 * n1);
    for (let i = 0; i < nc.length / 581; i++)
        strict_1.default.equal(nc.readInt32LE(i * 581), nDom + i); // ids follow the club ids without gaps
    for (let i = 0; i < nc.length / 581; i++)
        strict_1.default.equal(nc.readInt32LE(i * 581 + 83), i % n1); // senior and under-21 team of every nation
    strict_1.default.equal((0, adapt_1.adaptPlan)(path.join(out, "Data"), GAME).missing, 0);
});
(0, node_test_1.test)("3.4.0: leagues of nations the database does not play are switched off in a copy of the exe", { skip: !fs.existsSync(OLD99) || !fs.existsSync(GAME) || !fs.existsSync(GAME + "/../cm0102.exe") }, () => {
    const exe = path.join(GAME, "..", "cm0102.exe"), plan = (0, adapt_1.adaptPlan)(OLD99, GAME);
    const off = plan.leagues.filter(l => !l.playable).map(l => l.nation);
    strict_1.default.ok(off.includes("Greece") && !off.includes("England"));
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "cme-"));
    const choices = {};
    for (const i of plan.items)
        choices[i.id] = i.on;
    const r = (0, adapt_1.adaptApply)(OLD99, out, choices, { gameData: GAME, text: false, exe, leaguesOff: off });
    const a = fs.readFileSync(exe), b = fs.readFileSync(path.join(out, "cm0102.exe"));
    if (process.env.KEEP_EXE)
        fs.writeFileSync(process.env.KEEP_EXE, b);
    strict_1.default.equal(a.length, b.length);
    // switches (0x74 -> 0xeb), the jump into the cave at file offset 0x41d767 and the cave itself at 0x5660e5 - 0x1000 + 0x1000 = 0x566 0e5 (file offset = va - 0x400000)
    let sw = 0, other = 0;
    for (let i = 0; i < a.length; i++)
        if (a[i] !== b[i]) {
            if (a[i] === 0x74 && b[i] === 0xeb)
                sw++;
            else if ((i >= 0x41d767 && i < 0x41d76d) || (i >= 0x5660e5 && i < 0x5660e5 + 0x200) || (i >= 0x1f0 && i < 0x200))
                other++; // (the .text virtual size in the section header grows over the cave)
            else
                strict_1.default.fail("unexpected change at " + i.toString(16));
        }
    strict_1.default.equal(sw, 43);
    strict_1.default.ok(other > 20);
    strict_1.default.equal(b[0x41d767], 0xe9);
    const rel = b.readInt32LE(0x41d768);
    strict_1.default.equal(0x81d76c + rel, 0x9660e5);
    strict_1.default.equal(b[0x41d76c], 0x90);
    strict_1.default.equal(b[0x41d76d], a[0x41d76d]); // the 6th byte is a nop, the next instruction is untouched
    strict_1.default.ok(r.exe && r.exe.off >= 44);
    strict_1.default.ok(r.report.some(x => /leagues hidden on the league selection screen/.test(x)));
    // Greece (nation id 76) must be among the hidden ids: a "cmp byte [ebp],0x4c" in the cave
    const cave = b.subarray(0x5660e5, 0x5660e5 + 0x200);
    let found = false;
    for (let i = 0; i + 4 < cave.length; i++)
        if (cave[i] === 0x80 && cave[i + 1] === 0x7d && cave[i + 2] === 0 && cave[i + 3] === 0x4c)
            found = true;
    strict_1.default.ok(found);
});
(0, node_test_1.test)("5.1: the names the database's own exe looks for are read; the clean exe and another engine change nothing", async () => {
    const { readExeNames } = await Promise.resolve().then(() => __importStar(require("../../src/db/exenames")));
    const clean = "/mnt/project-files/Full Games Installation Folder/Championship Manager 01-02/cm0102.exe";
    if (!fs.existsSync(clean))
        return;
    const c = readExeNames(clean);
    strict_1.default.equal(c.readable, true);
    strict_1.default.equal(c.count, 0);
});
