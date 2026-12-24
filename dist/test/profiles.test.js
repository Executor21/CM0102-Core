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
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const crypto_1 = require("crypto");
const src_1 = require("../src");
const node_1 = require("../src/node");
const helpers_1 = require("./helpers");
const schema = (0, node_1.defaultSchema)();
const FULL = process.env.CM_TEST_INSTALL ?? "/mnt/project-files/Full Games Installation Folder";
const BOSMAN = path.join(FULL, "CM 01-02 Bosman Edition");
const ORIGINAL = path.join(FULL, "Championship Manager 01-02");
const haveBosman = fs.existsSync(path.join(BOSMAN, "game", "schema.json"));
const haveOriginal = fs.existsSync(path.join(ORIGINAL, "cm0102.exe"));
const skipB = haveBosman ? false : "Bosman Edition folder not found (CM_TEST_INSTALL)";
const skipO = haveOriginal ? false : "Championship Manager 01-02 folder not found (CM_TEST_INSTALL)";
(0, node_test_1.default)("sha256: the same digest as Node's crypto, at every block boundary", () => {
    for (const n of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000, 70000]) {
        const b = new Uint8Array(n).map((_, i) => (i * 131 + n) & 0xff);
        strict_1.default.equal((0, src_1.sha256Hex)(b), (0, crypto_1.createHash)("sha256").update(b).digest("hex"), String(n));
    }
});
(0, node_test_1.default)("schema 0.8.10: needed_names, database_formats and named records are there", () => {
    const nn = (0, src_1.neededNames)(schema);
    strict_1.default.ok(nn.length > 1200);
    // every hash has its text, and the text hashes back to it
    for (const e of nn)
        e.hashes.forEach((h, i) => strict_1.default.equal((0, src_1.neededNameHash)(e.names[i]), h, e.names[i]));
    strict_1.default.ok(nn.some((e) => e.table === "nation" && e.names.includes("Holland")));
    strict_1.default.equal((0, src_1.neededNameHash)("HOLLAND"), (0, src_1.neededNameHash)("holland"));
    const nation = (0, src_1.recordLayout)(schema, "nation");
    strict_1.default.equal(nation.namedAs, "nation_names_1");
    // an old field name of the base record still reads its bytes
    strict_1.default.ok(nation.byName.has("unknown_075"));
    const base = (0, src_1.recordLayout)(schema, "nation", { named: false });
    strict_1.default.equal(nation.byName.get("unknown_075").offset, base.byName.get("unknown_075").offset);
    strict_1.default.ok((0, src_1.recordLayout)(schema, "comp_history").byName.has("year"));
});
(0, node_test_1.default)("a database written from a save (fixture): staff in the 110-byte form", () => {
    const db = (0, node_1.openDatabase)(path.join(helpers_1.FIXTURES, "db-save-form"), schema);
    strict_1.default.equal(db.staffForm, "save");
});
(0, node_test_1.default)("exe: the original 3.9.68, a changed start year, a changed name", { skip: skipO }, () => {
    const b = (0, helpers_1.u8)(fs.readFileSync(path.join(ORIGINAL, "cm0102.exe")));
    const i = (0, src_1.exeInfo)(b);
    strict_1.default.equal(i.sha256, src_1.ORIGINAL_EXE_SHA256);
    strict_1.default.equal(i.kind, "original");
    strict_1.default.equal(i.startYear, 2001);
    strict_1.default.equal((0, src_1.exeNeededNames)(b, (0, src_1.neededNames)(schema)), null); // looks for every name as they are
    const c = b.slice();
    c[src_1.START_YEAR_OFFSET] = 2017 & 0xff;
    c[src_1.START_YEAR_OFFSET + 1] = 2017 >> 8;
    // "Holland" -> "Hollanx" in the text the code points at
    const pat = Buffer.from("\0Holland\0", "latin1");
    const at = Buffer.from(c.buffer, c.byteOffset, c.byteLength).indexOf(pat);
    strict_1.default.ok(at > 0);
    c[at + 7] = "x".charCodeAt(0);
    const j = (0, src_1.exeInfo)(c);
    strict_1.default.equal(j.kind, "changed");
    strict_1.default.equal(j.startYear, 2017);
    const names = (0, src_1.exeNeededNames)(c, (0, src_1.neededNames)(schema));
    const k = (0, src_1.neededNames)(schema).findIndex((e) => e.names.includes("Holland"));
    strict_1.default.deepEqual(names[k], ["Hollanx"]);
    // the 3.9.68 data has Holland, so with that exe the name is missing
    const db = (0, node_1.openDatabase)(path.join(ORIGINAL, "Data"), schema);
    strict_1.default.equal((0, src_1.checkNeededNames)(db, schema).missing.length, 0);
    const r = (0, src_1.checkNeededNames)(db, schema, { exeNames: names });
    strict_1.default.deepEqual(r.missing.map((m) => m.lookedFor), [["Hollanx"]]);
});
(0, node_test_1.default)("needed names: a renamed nation stops the load in both games", { skip: skipO }, () => {
    const db = (0, node_1.openDatabase)(path.join(ORIGINAL, "Data"), schema);
    const nation = db.table("nation");
    const row = [...nation.rows()].find((r) => nation.get(r, "name") === "Holland");
    nation.set(row, "name", "Netherlands");
    const p = (0, src_1.profileDatabase)(db, schema, { name: "renamed" });
    strict_1.default.equal(p.names.original.missing.length, 1);
    strict_1.default.equal(p.games.original.status, "no");
    strict_1.default.equal(p.games.bosman.status, "no");
    strict_1.default.match(p.games.bosman.notes[0].text, /Holland/);
});
(0, node_test_1.default)("detectGame: Bosman Edition from its folder, its game folder or its exe", { skip: skipB || (fs.existsSync(path.join(BOSMAN, "game", "Data-3.9.60")) ? false : "this Bosman Edition has no Data-3.9.60 folder") }, () => {
    const user = (0, helpers_1.tmpDir)();
    fs.mkdirSync(path.join(user, "Databases", "My DB"), { recursive: true });
    for (const f of fs.readdirSync(path.join(BOSMAN, "game", "Data-3.9.60")))
        fs.copyFileSync(path.join(BOSMAN, "game", "Data-3.9.60", f), path.join(user, "Databases", "My DB", f));
    for (const where of [BOSMAN, path.join(BOSMAN, "game"), path.join(BOSMAN, "CM 01-02 Bosman Edition.exe")]) {
        const g = (0, node_1.detectGame)(where, { userFolder: user });
        strict_1.default.equal(g.kind, "bosman");
        strict_1.default.match(g.version ?? "", /^0\.\d+\.\d+$/);
        strict_1.default.equal(g.schemaFrom, "game");
        strict_1.default.equal(g.exe.info.kind, "original");
        strict_1.default.equal(g.rules.ownStartYear, true);
        strict_1.default.deepEqual(g.databases.map((d) => [d.label, d.builtIn]), [["3.9.68", true], ["3.9.60", true], ["3.9.65", true], ["My DB", false]]);
        strict_1.default.deepEqual(g.saveFolders, [user]);
    }
    // the copied database is Bosman's "3.9.60", whatever its folder is called
    const p = (0, node_1.databaseProfile)(path.join(user, "Databases", "My DB"), schema);
    strict_1.default.equal(p.known?.name, "3.9.60");
    strict_1.default.equal(p.name, "My DB");
});
(0, node_test_1.default)("detectGame: the original game", { skip: skipO }, () => {
    const g = (0, node_1.detectGame)(ORIGINAL);
    strict_1.default.equal(g.kind, "original");
    strict_1.default.equal(g.version, "3.9.68");
    strict_1.default.equal(g.startYear, 2001);
    strict_1.default.equal(g.rules.badLoanLinesStop, true);
    strict_1.default.deepEqual(g.databases.map((d) => d.label), ["Data"]);
    strict_1.default.equal((0, node_1.detectGame)(path.join(ORIGINAL, "Data")), null);
});
(0, node_test_1.default)("database profile: the 3.9.68 data is ok in both games", { skip: skipO }, () => {
    const p = (0, node_1.databaseProfile)(path.join(ORIGINAL, "Data"), schema);
    strict_1.default.equal(p.known?.name, "3.9.68");
    strict_1.default.equal(p.known?.role, "official_base");
    strict_1.default.deepEqual([p.season.year, p.season.source, p.dataYear], [2001, "bosman", 2001]);
    strict_1.default.equal(p.staffForm, "file");
    strict_1.default.equal(p.exe?.info.kind, "original");
    strict_1.default.equal(p.games.original.status, "ok");
    strict_1.default.equal(p.games.bosman.status, "ok");
    strict_1.default.ok(p.counts.player > 50000);
});
(0, node_test_1.default)("database profile: a retro database with its own exe (start year 1970)", { skip: skipO }, () => {
    // a copy of the 3.9.68 data with a changed exe next to it whose start year is 1970, and a marker of CM Start Year
    const dir = (0, helpers_1.tmpDir)(), data = path.join(dir, "Data");
    fs.mkdirSync(data);
    for (const f of fs.readdirSync(path.join(ORIGINAL, "Data")))
        if (/\.dat$/i.test(f))
            fs.copyFileSync(path.join(ORIGINAL, "Data", f), path.join(data, f));
    const exe = (0, helpers_1.u8)(fs.readFileSync(path.join(ORIGINAL, "cm0102.exe"))).slice();
    exe[src_1.START_YEAR_OFFSET] = 1970 & 0xff;
    exe[src_1.START_YEAR_OFFSET + 1] = 1970 >> 8;
    fs.writeFileSync(path.join(dir, "cm7071.exe"), exe);
    const p = (0, node_1.databaseProfile)(data, schema);
    strict_1.default.equal(p.known?.name, "3.9.68"); // the data itself is still Bosman's 3.9.68
    strict_1.default.equal(p.exe?.info.startYear, 1970);
    strict_1.default.equal(p.dataYear, 1970);
    strict_1.default.equal(p.games.bosman.status, "no");
    strict_1.default.ok(p.games.bosman.notes.some((n) => n.code === "season"));
    fs.writeFileSync(path.join(data, "CM Start Year.json"), JSON.stringify({ dataYear: 2001, exeYear: 1970 }));
    strict_1.default.equal((0, node_1.databaseProfile)(data, schema).dataYear, 2001);
});
(0, node_test_1.default)("known databases: Bosman's table by SHA-256 of club.dat and staff.dat", () => {
    const k = (0, src_1.knownDatabase)("32da1bc33450a1c73d9e3f4ffcd11fde2866ba7ff0f228f4effb2052856ecd87", "297d674bdb512546f2c12c174600ea2ba91768dfe4f97bcb6767e39eb99db8b4");
    strict_1.default.deepEqual(k, { name: "3.9.68", style: "n/a", season: 2001, role: "official_base" });
    strict_1.default.equal((0, src_1.knownDatabase)("00", "00"), null);
    strict_1.default.equal((0, src_1.seasonText)(2017), "2017/18");
    strict_1.default.equal((0, src_1.seasonText)(1999), "1999/00");
});
// The full run over many databases: CM_TEST_DBS=<folder> (e.g. the 69 databases of the project's Databases zips)
const DBS = process.env.CM_TEST_DBS;
(0, node_test_1.default)("every database under CM_TEST_DBS opens, reads whole and has a profile", { skip: DBS ? false : "set CM_TEST_DBS" }, () => {
    const dirs = (0, node_1.findDatabases)(DBS);
    strict_1.default.ok(dirs.length > 0);
    for (const d of dirs) {
        const db = new src_1.Database((0, node_1.folderSource)(d), schema);
        strict_1.default.deepEqual(db.check(), [], d);
        for (const n of db.tableNames()) {
            const t = db.table(n);
            if (t.length)
                t.read(t.length - 1);
        }
        const p = (0, node_1.databaseProfile)(d, schema);
        strict_1.default.ok(["ok", "warn", "no"].includes(p.games.bosman.status));
    }
});
