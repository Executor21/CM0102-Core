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
const src_1 = require("../src");
const node_1 = require("../src/node");
const helpers_1 = require("./helpers");
const schema = (0, node_1.defaultSchema)();
(0, node_test_1.default)("rle: synthetic round trip, long runs and bytes of 0x81 or more", () => {
    const data = new Uint8Array(1000);
    for (let i = 0; i < data.length; i++)
        data[i] = i < 300 ? 7 : i < 310 ? 0x90 : (i * 37) & 0xff;
    const enc = (0, src_1.rleEncode)(data);
    strict_1.default.deepEqual((0, src_1.rleDecode)(enc, data.length).data, data);
    strict_1.default.deepEqual((0, src_1.rleEncode)(Uint8Array.from([0x81])), Uint8Array.from([0x81, 0x81]));
    strict_1.default.deepEqual((0, src_1.rleEncode)(Uint8Array.from([5, 5])), Uint8Array.from([0x82, 5]));
    strict_1.default.throws(() => (0, src_1.rleDecode)(Uint8Array.from([0x85]), 5));
});
for (const file of helpers_1.SAVES) {
    const base = path.basename(file);
    (0, node_test_1.default)(`${base}: every part decodes, and the encoder gives the game's own bytes`, { skip: helpers_1.skipNoGame }, () => {
        const c = new src_1.SaveContainer((0, helpers_1.readCached)(file));
        for (const p of c.realParts()) {
            const data = c.read(p.name);
            strict_1.default.equal(data.length, p.size, p.name);
            if (c.compressed) {
                const enc = (0, src_1.rleEncode)(data);
                strict_1.default.ok((0, helpers_1.same)(enc, p.raw.subarray(0, enc.length)), `${p.name}: re-encoded bytes differ from the file`);
                strict_1.default.ok(p.raw.length - enc.length <= 0, `${p.name}: ${p.raw.length - enc.length} bytes after the code`);
            }
        }
    });
    (0, node_test_1.default)(`${base}: written back without changes is the same file`, { skip: helpers_1.skipNoGame }, () => {
        const bytes = (0, helpers_1.readCached)(file);
        const s = src_1.SaveGame.open(bytes, schema);
        s.table("player");
        s.table("staff"); // reading tables changes nothing
        strict_1.default.ok((0, helpers_1.same)(s.toBytes(), bytes));
    });
    (0, node_test_1.default)(`${base}: tables, their row counts and the save's own index.dat`, { skip: helpers_1.skipNoGame }, () => {
        const s = src_1.SaveGame.open((0, helpers_1.readCached)(file), schema);
        // a Bosman Edition save says its schema version; a save of the original game has no bosman_* part
        if (s.isBosman)
            strict_1.default.equal(s.savedSchemaVersion, 1);
        else
            strict_1.default.equal(s.savedSchemaVersion, null);
        const names = s.tableNames();
        for (const t of ["player", "staff", "club", "nation", "non_player", "first_name", "club_comp", "finance", "preferences"])
            strict_1.default.ok(names.includes(t), t);
        for (const n of names)
            s.table(n);
        strict_1.default.deepEqual(s.problems, []);
        // the save's index.dat lists the same row counts
        const files = new Map();
        for (const p of s.container.realParts())
            files.set(p.name.toLowerCase(), s.container.read(p.name));
        const db = new src_1.Database({ read: (n) => files.get(n.toLowerCase()) ?? null }, schema);
        const byFile = new Map();
        for (const e of db.entries)
            if (e.count > 0)
                byFile.set(`${e.file.toLowerCase()}|${e.tableId}`, e.count);
        const staff = s.table("staff");
        strict_1.default.equal(byFile.get("staff.dat|6"), staff.length);
        strict_1.default.equal(byFile.get("player.dat|10"), s.table("player").length);
        // a few links that must hold
        const players = s.table("player");
        let linked = 0;
        for (const r of staff.rows()) {
            const p = staff.link(r, "player", players);
            if (p >= 0) {
                linked++;
                strict_1.default.equal(players.get(p, "id"), p);
            }
        }
        strict_1.default.ok(linked > 0);
        strict_1.default.match((0, src_1.formatCmDate)(s.gameDate), /^\d\d\/07\/2001$/);
    });
    (0, node_test_1.default)(`${base}: contract.dat and scout_manager.dat read exactly through their sections`, { skip: helpers_1.skipNoGame }, () => {
        const s = src_1.SaveGame.open((0, helpers_1.readCached)(file), schema);
        for (const part of ["contract.dat", "scout_manager.dat"]) {
            const p = s.sectioned(part);
            strict_1.default.equal(p.end, s.container.read(part).length);
        }
        const contracts = s.contracts();
        const staff = s.table("staff");
        strict_1.default.ok(contracts.length > 0);
        // contract.staff is a staff row, or -1 (the load sets it again from the staff that link to the contract)
        let ok = 0;
        for (const r of contracts.rows()) {
            const v = contracts.get(r, "staff");
            strict_1.default.ok(v >= -1 && v < staff.length, `contract ${r}: staff ${v}`);
            if (v >= 0)
                ok++;
        }
        strict_1.default.ok(ok >= contracts.length - 5);
    });
    (0, node_test_1.default)(`${base}: one edited field changes only its bytes, in memory and on disk`, { skip: helpers_1.skipNoGame }, () => {
        const bytes = (0, helpers_1.readCached)(file);
        const s = src_1.SaveGame.open(bytes, schema);
        const players = s.table("player");
        const row = Math.floor(players.length / 2);
        const old = players.get(row, "current_ability");
        players.set(row, "current_ability", old === 200 ? 199 : old + 1);
        const staff = s.table("staff");
        staff.set(3, "wage", staff.get(3, "wage") + 1000);
        const dir = (0, helpers_1.tmpDir)();
        const out = path.join(dir, base);
        strict_1.default.equal((0, node_1.writeSave)(s, out), null); // a new file: no backup
        const back = (0, node_1.openSave)(out, schema);
        const orig = src_1.SaveGame.open(bytes, schema);
        for (const p of orig.container.realParts()) {
            const a = orig.container.read(p.name), b = back.container.read(p.name);
            const d = (0, helpers_1.diffs)(a, b);
            if (p.name === "player.dat")
                strict_1.default.deepEqual(d.map((x) => x - row * 70), d.length === 1 ? [5] : [5, 6]);
            else if (p.name === "staff.dat")
                strict_1.default.ok(d.length >= 1 && d.length <= 4 && d.every((x) => x >= 3 * 110 + 78 && x < 3 * 110 + 82));
            else
                strict_1.default.equal(d.length, 0, p.name);
        }
        strict_1.default.equal(back.table("player").get(row, "current_ability"), old === 200 ? 199 : old + 1);
        // written again over itself: a backup of the old file is kept
        back.table("staff").set(3, "wage", staff.get(3, "wage"));
        const bk = (0, node_1.writeSave)(back, out);
        strict_1.default.ok(bk && fs.existsSync(bk));
        fs.rmSync(dir, { recursive: true, force: true });
    });
    (0, node_test_1.default)(`${base}: stored <-> compressed keeps every part`, { skip: helpers_1.skipNoGame }, () => {
        const bytes = (0, helpers_1.readCached)(file);
        const s = src_1.SaveGame.open(bytes, schema);
        const was = s.container.compressed;
        s.container.setCompressed(!was);
        const other = new src_1.SaveContainer(s.toBytes());
        strict_1.default.equal(other.compressed, !was);
        other.setCompressed(was);
        const again = other.toBytes();
        const a = new src_1.SaveContainer(bytes), b = new src_1.SaveContainer(again);
        strict_1.default.deepEqual(b.realParts().map((p) => [p.name, p.size]), a.realParts().map((p) => [p.name, p.size]));
        for (const p of a.realParts())
            strict_1.default.ok((0, helpers_1.same)(a.read(p.name), b.read(p.name)), p.name);
        if (was)
            strict_1.default.ok((0, helpers_1.same)(again, bytes), "compressed again: the same file as the game's");
    });
    (0, node_test_1.default)(`${base}: merged .parts files are listed and cannot be changed`, { skip: helpers_1.skipNoGame }, () => {
        const c = new src_1.SaveContainer((0, helpers_1.readCached)(file));
        const v = c.parts.filter((p) => p.mergedIn);
        if (!c.parts.some((p) => p.name.toLowerCase().startsWith("bosman_"))) {
            strict_1.default.equal(v.length, 0);
            return;
        } // only Bosman saves merge parts
        strict_1.default.ok(v.length > 0);
        strict_1.default.throws(() => c.markChanged(v[0].name), /merged|inside/);
    });
}
(0, node_test_1.default)("markEdited adds bosman_edited.dat, and counts later edits", { skip: helpers_1.skipNoGame }, () => {
    const file = helpers_1.SAVES[0];
    const s = src_1.SaveGame.open((0, helpers_1.readCached)(file), schema);
    strict_1.default.equal(s.isEdited, false);
    s.markEdited("CM Tools 0.1.0");
    const t = src_1.SaveGame.open(s.toBytes(), schema);
    strict_1.default.equal(t.isEdited, true);
    t.markEdited("CM Tools 0.1.1");
    const u = src_1.SaveGame.open(t.toBytes(), schema);
    const L = (0, src_1.recordLayout)(schema, "bosman_edited.dat");
    const b = u.container.read("bosman_edited.dat");
    const dv = new DataView(b.buffer, b.byteOffset);
    strict_1.default.equal(b.length, L.size);
    strict_1.default.equal(dv.getUint32(L.byName.get("edit_count").offset, true), 2);
    strict_1.default.equal(dv.getUint32(L.byName.get("schema_version").offset, true), 1);
});
(0, node_test_1.default)("a save of another schema version is refused", { skip: helpers_1.skipNoGame }, (t) => {
    const s = helpers_1.SAVES.map((f) => src_1.SaveGame.open((0, helpers_1.readCached)(f), schema)).find((x) => x.container.has("bosman_schema.dat"));
    if (!s)
        return t.skip("no saved game of Bosman Edition");
    const b = s.container.read("bosman_schema.dat");
    new DataView(b.buffer, b.byteOffset).setUint32(8, 2, true);
    s.container.markChanged("bosman_schema.dat");
    strict_1.default.throws(() => src_1.SaveGame.open(s.toBytes(), schema), /schema version 2/);
});
