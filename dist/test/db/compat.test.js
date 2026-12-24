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
// 3.0.18: databases of all kinds (a preferences table of another size, databases that come with their own exe)
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const database_1 = require("../../src/db/database");
const tools_1 = require("../../src/db/tools");
const gameexe_1 = require("../../src/db/gameexe");
const gamekeys_1 = require("../../src/db/gamekeys");
const keysites_1 = require("../../src/db/keysites");
const SYN = path.join(path.resolve(__dirname, ".."), "testdata");
function tmpCopy(v) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmc-"));
    for (const f of fs.readdirSync(path.join(SYN, v)))
        fs.copyFileSync(path.join(SYN, v, f), path.join(d, f));
    return d;
}
(0, node_test_1.test)("a v2 database whose preferences table has more rows than staff opens (CM 70-71 v3: 10653 for 10555)", () => {
    const d = tmpCopy("v2"), ip = path.join(d, "index.dat"), sp = path.join(d, "staff.dat");
    const idx = fs.readFileSync(ip);
    let at = -1;
    for (let o = 8; o + 67 <= idx.length; o += 67)
        if (idx.readInt32LE(o + 51) === 22)
            at = o;
    strict_1.default.ok(at > 0, "test data has a preferences table");
    const n = idx.readInt32LE(at + 55), extra = Buffer.alloc(2 * 52);
    extra.writeInt32LE(n, 0);
    extra.writeInt32LE(n + 1, 52);
    fs.writeFileSync(sp, Buffer.concat([fs.readFileSync(sp), extra]));
    idx.writeInt32LE(n + 2, at + 55);
    fs.writeFileSync(ip, idx);
    const db = new database_1.Database(d);
    strict_1.default.deepEqual(db.problems, []);
    strict_1.default.equal(db.nPf, n + 2);
    strict_1.default.equal((0, tools_1.checkIndexes)(d).prefs, n + 2);
});
/** a small PE file whose section maps file offset = address - 0x400000, as long as the highest site */
function fakeExe(point) {
    const sites = Object.values(keysites_1.KEY_SITES).flat(), size = Math.max(...sites) + 4096 + 200000;
    const b = Buffer.alloc(size);
    b.writeUInt16LE(0x5a4d, 0);
    b.writeUInt32LE(0x80, 0x3c);
    b.writeUInt32LE(0x4550, 0x80);
    b.writeUInt16LE(1, 0x86);
    b.writeUInt16LE(224, 0x94);
    b.writeUInt32LE(0x400000, 0x80 + 24 + 28);
    const s = 0x80 + 24 + 224;
    b.writeUInt32LE(size, s + 8);
    b.writeUInt32LE(0, s + 12);
    b.writeUInt32LE(size, s + 16);
    b.writeUInt32LE(0, s + 20);
    let text = size - 199000;
    const junk = text - 16;
    b[junk] = 1; // a control byte: not a text
    for (const [name, list] of Object.entries(keysites_1.KEY_SITES)) {
        const t = point(name);
        let addr = 0x400000 + junk;
        if (t !== null) {
            b.write(t, text, "latin1");
            addr = 0x400000 + text;
            text += t.length + 1;
        }
        for (const site of list)
            b.writeUInt32LE(addr, site);
    }
    return b;
}
(0, node_test_1.test)("the names a changed exe looks for are read at the places of the original exe", () => {
    const exe = fakeExe(n => n === "Black" ? "Noir" : n === "White" ? null : n);
    const got = (0, gameexe_1.exeKeyNames)({ file: "cm77.exe", original: false, bytes: exe }, gamekeys_1.KEY_SLOTS, keysites_1.KEY_SITES);
    strict_1.default.ok(got);
    const at = (name) => gamekeys_1.KEY_SLOTS.findIndex(k => k[1].includes(name));
    strict_1.default.deepEqual(got[at("Black")], ["noir"]);
    strict_1.default.deepEqual(got[at("White")], []);
    strict_1.default.deepEqual(got[at("Grey 1")], ["grey 1"]);
    // an exe that is no build of cm0102.exe (most places point at no text) says nothing
    strict_1.default.equal((0, gameexe_1.exeKeyNames)({ file: "other.exe", original: false, bytes: fakeExe(() => null) }, gamekeys_1.KEY_SLOTS, keysites_1.KEY_SITES), null);
});
(0, node_test_1.test)("game exes are found in the database folder and the folder above it, tools are not", () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "cme-")), data = path.join(top, "Data");
    fs.mkdirSync(data);
    const big = Buffer.alloc(6e6);
    fs.writeFileSync(path.join(top, "cm77.exe"), big);
    fs.writeFileSync(path.join(top, "CM0102Patcher.exe"), big);
    fs.writeFileSync(path.join(data, "small.exe"), Buffer.alloc(1000));
    strict_1.default.deepEqual((0, gameexe_1.gameExesNear)(data).map(e => path.basename(e.file)), ["cm77.exe"]);
});
