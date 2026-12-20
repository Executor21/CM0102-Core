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
for (const dir of helpers_1.DATA_DIRS) {
    const label = path.basename(dir);
    (0, node_test_1.default)(`${label}: every table loads with the row counts of index.dat`, { skip: helpers_1.skipNoGame }, () => {
        const db = (0, node_1.openDatabase)(dir, schema);
        strict_1.default.deepEqual(db.problems, []);
        strict_1.default.deepEqual(db.check(), []);
        const names = db.tableNames();
        for (const t of ["club", "nation", "staff", "player", "non_player", "first_name", "second_name", "common_name", "club_comp", "stadium", "city", "comp_history"])
            strict_1.default.ok(names.includes(t), t);
        for (const n of names) {
            const t = db.table(n);
            const want = db.tableEntries(n).reduce((a, e) => a + e.count + (e.tableId === 16 ? Math.max(0, db.reserveNationComps) : 0), 0);
            strict_1.default.equal(t.length, want, n);
        }
        strict_1.default.equal(db.table("staff").layout.name, "staff_file");
        // ids equal rows in the SI databases
        for (const n of ["club", "player", "nation", "first_name"]) {
            const t = db.table(n);
            for (const r of [0, Math.floor(t.length / 2), t.length - 1])
                strict_1.default.equal(t.get(r, "id"), r, `${n} ${r}`);
        }
        // a person reads as in the game's editor
        const staff = db.table("staff");
        const pl = db.table("player");
        let shown = 0;
        for (let r = 0; r < 2000 && shown < 3; r++) {
            const p = staff.link(r, "player", pl);
            if (p < 0)
                continue;
            const name = (0, src_1.staffName)(db, r);
            const pos = (0, src_1.shortPosition)((0, src_1.positionRatingsOf)((f) => pl.get(p, f)));
            strict_1.default.ok(name.length > 0 && (0, src_1.formatCmDate)(staff.get(r, "born")).length === 10 && pos.length > 0);
            shown++;
        }
    });
    (0, node_test_1.default)(`${label}: every text of the name tables, clubs and nations encodes back to its bytes`, { skip: helpers_1.skipNoGame }, () => {
        const db = (0, node_1.openDatabase)(dir, schema);
        for (const [t, field] of [["first_name", "name"], ["second_name", "name"], ["common_name", "name"], ["club", "name"], ["club", "short_name"], ["nation", "name"]]) {
            const tab = db.table(t);
            const f = tab.field(field);
            for (const r of tab.rows()) {
                const b = tab.rowBytes(r).subarray(f.offset, f.offset + f.size);
                const s = (0, src_1.decodeText)(b);
                const e = (0, src_1.encodeTextBytes)(s);
                strict_1.default.ok((0, helpers_1.same)(e, b.subarray(0, e.length)), `${t} ${r}`);
            }
        }
    });
}
(0, node_test_1.default)("Data: an edit writes only the bytes that changed, with a backup of each changed file", { skip: helpers_1.skipNoGame }, () => {
    const src = helpers_1.DATA_DIRS[0];
    const dir = (0, helpers_1.tmpDir)();
    for (const f of fs.readdirSync(src))
        if (f.endsWith(".dat"))
            fs.copyFileSync(path.join(src, f), path.join(dir, f));
    const db = (0, node_1.openDatabase)(dir, schema);
    // nothing changed: nothing written
    strict_1.default.equal((0, node_1.writeDatabase)(db, dir), null);
    const pl = db.table("player"), club = db.table("club"), staff = db.table("staff");
    pl.set(100, "finishing", pl.get(100, "finishing") === 20 ? 19 : pl.get(100, "finishing") + 1);
    club.set(5, "name", "Test Club Ελ".replace(" Ελ", ""));
    staff.set(7, "born", { day: 10, year: 1980, leap: 1 });
    const bk = (0, node_1.writeDatabase)(db, dir);
    strict_1.default.ok(bk && fs.existsSync(path.join(bk, "staff.dat")) && fs.existsSync(path.join(bk, "club.dat")));
    strict_1.default.equal(fs.readdirSync(bk).length, 2);
    const before = (f) => (0, helpers_1.u8)(fs.readFileSync(path.join(src, f))), after = (f) => (0, helpers_1.u8)(fs.readFileSync(path.join(dir, f)));
    const ds = (0, helpers_1.diffs)(before("staff.dat"), after("staff.dat"));
    const plOff = db.tableEntries("player")[0].offset + 100 * 70 + pl.field("finishing").offset;
    const bornOff = 7 * 157 + staff.field("born").offset;
    strict_1.default.ok(ds.includes(plOff) && ds.every((x) => x === plOff || (x >= bornOff && x < bornOff + 8)), String(ds));
    const dc = (0, helpers_1.diffs)(before("club.dat"), after("club.dat"));
    const nameOff = 5 * 581 + club.field("name").offset;
    strict_1.default.ok(dc.every((x) => x >= nameOff && x < nameOff + 51));
    for (const f of fs.readdirSync(src))
        if (f.endsWith(".dat") && f !== "staff.dat" && f !== "club.dat")
            strict_1.default.ok((0, helpers_1.same)(before(f), after(f)), f);
    const again = (0, node_1.openDatabase)(dir, schema);
    strict_1.default.equal(again.table("club").get(5, "name"), "Test Club");
    strict_1.default.deepEqual(again.table("staff").get(7, "born"), { day: 10, year: 1980, leap: 1 });
    fs.rmSync(dir, { recursive: true, force: true });
});
(0, node_test_1.default)("a database written from a save (110-byte staff rows and a preferences table)", () => {
    const dir = path.join(helpers_1.FIXTURES, "db-save-form");
    const db = new src_1.Database((0, node_1.folderSource)(dir), schema);
    const staff = db.table("staff");
    strict_1.default.equal(staff.layout.name, "staff");
    strict_1.default.equal(staff.length, 36);
    strict_1.default.equal(db.table("preferences").length, 36);
    const pl = db.table("player");
    strict_1.default.equal(pl.length, 30);
    let linked = 0;
    for (const r of staff.rows())
        if (staff.link(r, "player", pl) >= 0)
            linked++;
    strict_1.default.ok(linked > 0);
});
(0, node_test_1.default)("values out of the range of their type are refused, and nothing changes", { skip: helpers_1.skipNoGame }, () => {
    const db = (0, node_1.openDatabase)(helpers_1.DATA_DIRS[0], schema);
    const pl = db.table("player");
    const before = pl.rowBytes(0).slice();
    strict_1.default.throws(() => pl.set(0, "finishing", 300), /0 to 255/);
    strict_1.default.throws(() => pl.set(0, "current_ability", 1.5));
    strict_1.default.throws(() => db.table("club").set(0, "name", "x".repeat(60)), /too long/);
    strict_1.default.throws(() => pl.get(0, "no_such_field"), /no field/);
    strict_1.default.ok((0, helpers_1.same)(before, pl.rowBytes(0)));
    strict_1.default.equal(db.changedFiles().size, 0);
});
