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
// 2.7: one map of the links for every insert and delete; safe deletes of clubs, stadiums and cities.
// Every link of the whole database shows the same record before and after. CM_CLEAN_DATA = the Data folder of 3.9.68, CM_MORE_DATA = more Data folders (";" between them)
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const database_1 = require("../../src/db/database");
const S = __importStar(require("../../src/db/schema"));
const text_1 = require("../../src/db/text");
const links_1 = require("../../src/db/links");
const deletes_1 = require("../../src/db/deletes");
const editor_1 = require("../../src/db/editor");
const validate_1 = require("../../src/db/validate");
const swap_1 = require("../../src/db/swap");
const CLEAN = process.env.CM_CLEAN_DATA || "", have = (d) => !!d && fs.existsSync(path.join(d, "index.dat")), all = [CLEAN, ...(process.env.CM_MORE_DATA ?? "").split(";")].filter(have), skip = !have(CLEAN);
const copy = (src) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmde-")); for (const f of fs.readdirSync(src))
    if (/\.(dat|cfg)$/i.test(f))
        fs.writeFileSync(path.join(d, f), fs.readFileSync(path.join(src, f))); return d; };
const drop = (d) => fs.rmSync(d, { recursive: true, force: true });
const read = (d, f) => { const p = path.join(d, f); return fs.existsSync(p) ? fs.readFileSync(p) : Buffer.alloc(0); };
const label = (d) => path.basename(d);
/** every link of the database to `target`: one list for each place, in the order of the rows; `without` = rows of a table that are left out */
function links(d, target, without = {}) {
    const db = new database_1.Database(d), m = new Map();
    const scan = (key, b, places, size, start = 0, rows = Infinity) => { for (const p of places)
        if (p.target === target) {
            const v = [];
            for (let i = start, k = 0; k < rows && i + size <= b.length; i += size, k++)
                if (!without[key]?.has(k))
                    v.push(b.readInt32LE(i + p.at));
            m.set(`${key} +${p.at} ${p.label}`, v);
        } };
    for (const t of links_1.TABLES)
        scan(t.file, read(d, t.file), t.places, t.size);
    scan("staff.dat", db.sbuf, (0, links_1.staffPlaces)(db.layout), db.L.size, 0, db.nStaff);
    scan("non_player", db.sbuf, links_1.NP_PLACES, S.NP_SIZE, db.npOff, db.nNp);
    if (db.layout === "v2")
        scan("prefs", db.sbuf, links_1.PREFS_PLACES, S.PREF_SIZE, db.pfOff, db.nPf);
    return m;
}
const TARGETS = ["stadium", "city", "club", "nation", "continent", "colour", "comp", "award", "staff", "player", "non_player", "preferences", "first_name", "second_name", "common_name"];
const K = { clubs: { target: "club", file: "club.dat", size: 581 }, stadia: { target: "stadium", file: "stadium.dat", size: 78 }, cities: { target: "city", file: "city.dat", size: 56 } };
/** compares every link with what it must be after the delete of `ids` */
function same(from, d, kind, ids, gone) {
    const k = K[kind], a = new database_1.Database(from), rows = kind === "clubs" ? a.nDom + a.nNat : read(from, k.file).length / k.size, set = new Set(ids), sorted = [...set].sort((x, y) => x - y), without = { [k.file]: set };
    let moved = 0;
    const next = (v) => v - sorted.filter(x => x < v).length;
    for (const t of TARGETS) {
        const want = links(from, t, without), now = links(d, t);
        for (const [p, v] of want) {
            const w = t !== k.target ? v : v.map((x, i) => { if (set.has(x)) {
                const g = gone(x, p);
                return g === null ? now.get(p)[i] : g;
            } if (x < 0 || x >= rows)
                return x; const y = next(x); if (y !== x)
                moved++; return y; });
            strict_1.default.deepEqual(now.get(p), w, `${p} -> ${t}`);
        }
    }
    // the rows themselves: only their own number and their links are new
    const x = read(from, k.file), y = read(d, k.file);
    strict_1.default.equal(y.length, x.length - set.size * k.size);
    for (let i = 0, j = 0; (i + 1) * k.size <= x.length; i++) {
        if (set.has(i))
            continue;
        if (i < (kind === "clubs" ? a.nDom : rows))
            strict_1.default.equal(y.readInt32LE(j * k.size), j);
        strict_1.default.equal((0, text_1.decodeText)(y, j * k.size + 4, 26), (0, text_1.decodeText)(x, i * k.size + 4, 26));
        j++;
    }
    const b = new database_1.Database(d);
    strict_1.default.deepEqual(b.problems, []);
    if (kind === "clubs") {
        strict_1.default.equal(b.nDom, a.nDom - set.size);
        for (let i = 0; i < b.nNat; i++)
            strict_1.default.equal(b.ncbuf.readInt32LE(i * 581), b.nDom + i);
    }
    return moved;
}
const known = new Map();
const stops = (d) => { const m = known.get(d) ?? new Map((0, validate_1.edValidate)(d).filter(c => c.level === "stop").map(c => [c.id, c.count])); if (all.includes(d))
    known.set(d, m); return m; };
/** rows that can go: one near the start, some in the middle, the last one of these */
function choose(d, kind, n, o = {}) {
    const rows = kind === "clubs" ? new database_1.Database(d).nDom : read(d, K[kind].file).length / K[kind].size, step = Math.max(1, Math.floor(rows / 400)), out = [];
    const many = Array.from({ length: 400 }, (_, i) => i * step).filter(i => i < rows), bad = new Set((0, deletes_1.planDelete)(d, kind, many, o).blocks.map(b => b.id));
    for (const i of many)
        if (!bad.has(i))
            out.push(i);
    return n === 1 ? out.slice(3, 4) : out.length <= n ? out : [...out.slice(0, n - 2), out[out.length >> 1], out[out.length - 1]];
}
(0, node_test_1.test)("2.7: moving numbers", () => {
    const m = (0, links_1.rowsRemoved)([3, 5, 9], 12, -2);
    strict_1.default.deepEqual([-1, 0, 3, 4, 5, 6, 9, 10, 11, 12, 900].map(m), [-1, 0, -2, 3, -2, 4, -2, 7, 8, 12, 900]);
    const r = (0, links_1.rowsRemoved)([3, 5], 12, () => 9);
    strict_1.default.deepEqual([3, 4, 5, 9].map(r), [7, 3, 7, 7]);
    strict_1.default.deepEqual([-2, 4, 5, 900].map((0, links_1.rowsAdded)(5, 2)), [-2, 4, 7, 902]);
});
for (const from of all)
    for (const kind of ["cities", "stadia", "clubs"])
        (0, node_test_1.test)(`2.7: ${label(from)}: ${kind} go one by one and many together, every link follows`, () => {
            const before = stops(from);
            for (const n of [1, 12]) {
                const d = copy(from), ids = choose(d, kind, n), was = (0, links_1.countLinks)(new database_1.Database(d), K[kind].target, new Set(ids));
                strict_1.default.equal(ids.length, n);
                const r = (0, deletes_1.deleteRows)(d, kind, ids);
                strict_1.default.equal(r.deleted, n);
                strict_1.default.ok(r.backup && fs.existsSync(path.join(r.backup, K[kind].file)));
                strict_1.default.ok(same(from, d, kind, ids, () => kind === "clubs" ? -1 : -2) > 200);
                strict_1.default.equal(typeof was.size, "number");
                if (n > 1)
                    for (const [id, c] of stops(d))
                        strict_1.default.ok(c <= (before.get(id) ?? 0), `${id}: ${before.get(id)} -> ${c}`);
                // the backup brings every file back
                for (const f of fs.readdirSync(r.backup))
                    fs.copyFileSync(path.join(r.backup, f), path.join(d, f));
                for (const f of fs.readdirSync(from))
                    if (/\.(dat|cfg)$/i.test(f))
                        strict_1.default.ok(read(d, f).equals(read(from, f)), f);
                drop(d);
            }
        });
for (const from of all)
    (0, node_test_1.test)(`2.7: ${label(from)}: another stadium or city takes the place`, () => {
        for (const kind of ["stadia", "cities"]) {
            const d = copy(from), used = (0, deletes_1.planDelete)(d, kind, Array.from({ length: 300 }, (_, i) => i)).blocks.filter(b => b.code === "used"), ids = used.slice(0, 5).map(b => b.id), to = used[10].id;
            strict_1.default.equal(ids.length, 5);
            strict_1.default.throws(() => (0, deletes_1.deleteRows)(d, kind, ids), kind === "stadia" ? /is the stadium of/ : /is used by/);
            strict_1.default.throws(() => (0, deletes_1.deleteRows)(d, kind, ids, { to: ids[1] }), /cannot take their place/);
            const p = (0, deletes_1.planDelete)(d, kind, ids, { to });
            strict_1.default.equal(p.blocks.length, 0);
            strict_1.default.equal(p.effects[0].code, "moved");
            strict_1.default.equal(p.to.id, to);
            (0, deletes_1.deleteRows)(d, kind, ids, { to });
            same(from, d, kind, ids, (_, place) => /second_stadium|nearby/.test(place) ? null : to - ids.filter(x => x < to).length);
            const twice = (x) => { const b = read(x, "club.dat"); let n = 0; for (let i = 0; i + 581 <= b.length; i += 581)
                if (b.readInt32LE(i + 110) >= 0 && b.readInt32LE(i + 110) === b.readInt32LE(i + 105))
                    n++; return n; };
            strict_1.default.ok(twice(d) <= twice(from));
            drop(d);
        }
    });
(0, node_test_1.test)("2.7: a stadium of the same club becomes the only one", { skip }, () => {
    const d = copy(CLEAN), p = path.join(d, "club.dat"), b = fs.readFileSync(p);
    b.writeInt32LE(10, 105);
    b.writeInt32LE(11, 110);
    b.writeInt32LE(12, 581 + 105);
    b.writeInt32LE(10, 581 + 110);
    fs.writeFileSync(p, b);
    const s = path.join(d, "stadium.dat"), st = fs.readFileSync(s);
    st.writeInt32LE(10, 11 * 78 + 72);
    fs.writeFileSync(s, st);
    (0, deletes_1.deleteRows)(d, "stadia", [10], { to: 11 });
    const c = read(d, "club.dat"), t = read(d, "stadium.dat");
    strict_1.default.deepEqual([c.readInt32LE(105), c.readInt32LE(110), c.readInt32LE(581 + 105), c.readInt32LE(581 + 110)], [10, -2, 11, 10]);
    strict_1.default.equal(t.readInt32LE(10 * 78 + 72), -2);
    drop(d);
});
(0, node_test_1.test)("2.7: what the game needs is not deleted, and the reason is told", { skip }, () => {
    const d = copy(CLEAN), db = new database_1.Database(d), id = (n) => db.clubNames.indexOf(n), codes = (ids, o) => (0, deletes_1.planDelete)(d, "clubs", ids, o).blocks.map(b => b.code).sort();
    const files = () => fs.readdirSync(d).filter(f => /dat|cfg/.test(f)).map(f => read(d, f).toString("latin1").length + f).join(), f0 = files();
    strict_1.default.ok(codes([id("Arsenal")]).includes("key"));
    strict_1.default.ok(codes([id("Arsenal")]).includes("people"));
    strict_1.default.ok(codes([id("Arsenal")]).includes("winner"));
    strict_1.default.ok(!codes([id("Arsenal")], { people: "free" }).includes("people"));
    strict_1.default.throws(() => (0, deletes_1.deleteRows)(d, "clubs", [id("Arsenal")]), /looks up by name/);
    strict_1.default.throws(() => (0, deletes_1.deleteRows)(d, "clubs", [db.nDom]), /national teams cannot/);
    strict_1.default.throws(() => (0, deletes_1.deleteRows)(d, "clubs", []), /nothing selected/);
    strict_1.default.throws(() => (0, deletes_1.planDelete)(d, "nation", [0]), /cannot be deleted/);
    // a league that the game fills with a fixed number of clubs
    const div = db.comps.indexOf("English Conference"), inDiv = Array.from({ length: db.nDom }, (_, c) => c).filter(c => db.cbuf.readInt32LE(c * 581 + S.C_DIV) === div);
    strict_1.default.equal(inDiv.length, 22);
    strict_1.default.ok(inDiv.some(c => codes([c], { people: "free" }).includes("division")));
    // all clubs of a nation that euro.cfg names
    const mt = db.nations.indexOf("Malta"), malta = Array.from({ length: db.nDom }, (_, c) => c).filter(c => db.cbuf.readInt32LE(c * 581 + S.C_NATION) === mt);
    strict_1.default.ok(codes(malta, { people: "free" }).includes("euro"));
    strict_1.default.ok(!codes(malta.slice(1), { people: "free" }).includes("euro"));
    strict_1.default.equal(files(), f0);
    strict_1.default.ok(!fs.existsSync(path.join(d, "cm0102db_backup")));
    drop(d);
});
(0, node_test_1.test)("2.7: the people of a club stay without a club, and its lines leave euro.cfg and player_setup.cfg", { skip }, () => {
    const d = copy(CLEAN), db = new database_1.Database(d), eu = read(d, "euro.cfg").toString("latin1").split(/\r?\n/).filter(l => l && !l.startsWith("*")).map(l => l.trim());
    const c = db.clubNames.findIndex((n, i) => i < db.nDom && eu.includes(n) && (db.members().get(i)?.length ?? 0) > 5 && !(0, deletes_1.planDelete)(d, "clubs", [i], { people: "free" }).blocks.length);
    strict_1.default.ok(c >= 0);
    const name = db.clubNames[c], who = db.members().get(c).map(m => m[0]);
    const set = path.join(d, "player_setup.cfg"), text = fs.readFileSync(set, "latin1"), nl = text.includes("\r\n") ? "\r\n" : "\n", more = text + `"FUTURE_TRANSFER" "A" "" "Test" "Arsenal" "${name}" 1 8 2001 0 1000 2${nl}"INJURY" "A" "" "Test" "Arsenal" "HIP_INJURY" 30${nl}`;
    fs.writeFileSync(set, more, "latin1");
    const p = (0, deletes_1.planDelete)(d, "clubs", [c], { people: "free" }), r = (0, deletes_1.deleteRows)(d, "clubs", [c], { people: "free" }), now = new database_1.Database(d);
    strict_1.default.equal(p.effects.find(e => e.code === "freed").n, who.length);
    strict_1.default.deepEqual(r.effects, p.effects);
    strict_1.default.ok(p.effects.some(e => e.code === "euro_line") && p.effects.some(e => e.code === "setup_line"));
    for (const s of who) {
        strict_1.default.equal(now.sbuf.readInt32LE(now.so(s) + S.S_CLUB), -1);
        strict_1.default.equal(now.fullName(s), db.fullName(s));
    }
    const e = read(d, "euro.cfg").toString("latin1");
    strict_1.default.ok(!e.split(/\r?\n/).some(l => l.trim() === name));
    strict_1.default.equal(e.split("\n").length, read(CLEAN, "euro.cfg").toString("latin1").split("\n").length - 1);
    strict_1.default.equal(fs.readFileSync(set, "latin1"), more.split("\n").filter(l => !l.includes(`"${name}"`)).join("\n"));
    strict_1.default.ok(fs.existsSync(path.join(r.backup, "euro.cfg")) && fs.existsSync(path.join(r.backup, "player_setup.cfg")));
    for (const [id, n] of stops(d))
        strict_1.default.ok(n <= (stops(CLEAN).get(id) ?? 0), id);
    drop(d);
});
for (const from of all)
    (0, node_test_1.test)(`2.7: ${label(from)}: people go, every link to a person follows`, () => {
        const d = copy(from), a = new database_1.Database(from), ids = Array.from({ length: 40 }, (_, i) => 5 + i * 137).filter(i => i < a.nStaff), set = new Set(ids), next = (v) => v - ids.filter(x => x < v).length;
        (0, editor_1.edDelete)(d, ids);
        const b = new database_1.Database(d);
        strict_1.default.equal(b.nStaff, a.nStaff - ids.length);
        for (const target of ["staff", "club", "nation", "first_name"]) {
            const want = links(from, target), now = links(d, target);
            for (const [p, v] of want) {
                if (/^(staff.dat|non_player|prefs)|^staff_history|club_list|selected/.test(p))
                    continue; // (these tables lose rows, looked at below; the club lists close up)
                strict_1.default.deepEqual(now.get(p), v.map((x, i) => target !== "staff" || x < 0 ? x : x >= a.nStaff ? now.get(p)[i] < 0 ? now.get(p)[i] : x : set.has(x) ? now.get(p)[v.indexOf(x)] < 0 ? now.get(p)[v.indexOf(x)] : -99 : next(x)), p);
            }
        }
        const who = (db, s) => s < 0 || s >= db.nStaff ? "" : db.fullName(s);
        for (let s = 0; s < a.nStaff; s += 1)
            if (!set.has(s)) {
                const t = next(s);
                if (a.sbuf.readInt32LE(a.so(s) + S.S_CLUB) !== b.sbuf.readInt32LE(b.so(t) + S.S_CLUB) || (s % 50 === 0 && who(a, s) !== who(b, t)))
                    strict_1.default.fail(`person ${s}`);
                const p = a.prefsOff(s), q = b.prefsOff(t);
                strict_1.default.equal(p < 0, q < 0);
                if (p >= 0)
                    for (let k = 0; k < 6; k++) {
                        const x = a.sbuf.readInt32LE(p + 24 + 4 * k), y = b.sbuf.readInt32LE(q + 24 + 4 * k);
                        if (set.has(x))
                            strict_1.default.ok(y < 0);
                        else if (x >= 0 && x < a.nStaff)
                            strict_1.default.equal(y, next(x));
                    }
            }
        drop(d);
    });
for (const from of all.filter(d => d !== CLEAN))
    (0, node_test_1.test)(`2.7: ${label(from)}: rows added in memory, the national teams keep their rivals, people and titles`, () => {
        const d = copy(from), db = new database_1.Database(d), n = db.nDom, top = n + db.nNat, put = (l) => l;
        (0, links_1.moveAllLinks)(db, "club", (0, links_1.rowsAdded)(n, 3));
        db.save();
        const a = put(links(from, "club")), b = links(d, "club");
        let k = 0;
        for (const [p, v] of a)
            strict_1.default.deepEqual(b.get(p), v.map(x => { if (x >= n && x < top)
                k++; return x >= n ? x + 3 : x; }), p);
        strict_1.default.ok(k > 0);
        drop(d);
    });
for (const [slot, nation] of [["Croatia", "Malta"], ["Norway", "Iceland"]])
    for (const from of all.filter(d => d !== CLEAN))
        (0, node_test_1.test)(`2.7: ${label(from)}: swap ${slot} with ${nation}: links that the swap does not own keep their records`, t => {
            const d = copy(from), a = new database_1.Database(from);
            let r;
            try {
                r = (0, swap_1.swapNations)(d, { slot, nation });
            }
            catch (e) {
                t.skip(e.message);
                drop(d);
                return;
            }
            const b = new database_1.Database(d), add = b.nDom - a.nDom;
            strict_1.default.ok(r.backup);
            t.diagnostic(`${add} clubs new`);
            const x = links(from, "club"), y = links(d, "club"), top = a.nDom + a.nNat;
            let nat = 0;
            for (const [p, v] of x)
                if (!/^(club|club_comp_history)\.dat/.test(p))
                    strict_1.default.deepEqual(y.get(p), v.map(q => { if (q >= a.nDom && q < top)
                        nat++; return q >= a.nDom ? q + add : q; }), p);
            for (const f of ["club.dat", "club_comp_history.dat"])
                for (const [p, v] of x)
                    if (p.startsWith(f))
                        strict_1.default.deepEqual(y.get(p).slice(0, f === "club.dat" ? a.nDom : v.length), v.slice(0, f === "club.dat" ? a.nDom : v.length).map(q => q >= a.nDom ? q + add : q), p);
            strict_1.default.ok(nat > 0);
            drop(d);
        });
