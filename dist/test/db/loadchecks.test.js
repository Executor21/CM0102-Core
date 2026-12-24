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
// 6.1: the load checks of the guide (loadchecks.ts). Needs the clean CM0102 Data folder (env CM_CLEAN_DATA), skipped without it.
const node_test_1 = require("node:test");
const strict_1 = __importDefault(require("node:assert/strict"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const path = __importStar(require("path"));
const database_1 = require("../../src/db/database");
const S = __importStar(require("../../src/db/schema"));
const loadchecks_1 = require("../../src/db/loadchecks");
const validate_1 = require("../../src/db/validate");
const CLEAN = process.env.CM_CLEAN_DATA || "";
const have = !!CLEAN && fs.existsSync(path.join(CLEAN, "index.dat"));
function copy() { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cmlc-")); for (const f of fs.readdirSync(CLEAN)) {
    const s = path.join(CLEAN, f);
    if (fs.statSync(s).isFile() && /\.(dat|cfg)$/i.test(f))
        fs.copyFileSync(s, path.join(d, f));
} return d; }
const get = (r, id) => r.find(c => c.id === id);
(0, node_test_1.test)("6.1: the clean database passes every load check except the euro.cfg hint", { skip: !have }, () => {
    const d = copy(), db = new database_1.Database(d), r = (0, loadchecks_1.loadChecks)(db, d, {});
    strict_1.default.deepEqual(r.filter(c => c.items.length && c.id !== "euro_cfg_clubs").map(c => c.id), []);
    for (const id of loadchecks_1.LOAD_CHECKS_BEFORE_SAVE.filter(x => x !== "euro_cfg_names"))
        strict_1.default.ok(get(r, id), id); // euro_cfg_names is the Check of validate.ts
});
(0, node_test_1.test)("6.1: a cup without a winner is found and the fix gives it one (and the nation history ids follow)", { skip: !have }, () => {
    const d = copy(), db = new database_1.Database(d);
    const ci = db.comps.indexOf("Asian Cup Winners' Cup");
    const ch = Buffer.from(fs.readFileSync(path.join(d, "club_comp_history.dat")));
    const nh0 = fs.readFileSync(path.join(d, "nation_comp_history.dat"));
    const rows = [];
    let dropped = 0;
    for (let i = 0; i + 26 <= ch.length; i += 26) {
        if (ch.readInt32LE(i + 4) === ci) {
            dropped++;
            continue;
        }
        rows.push(ch.subarray(i, i + 26));
    }
    db.extra.set("club_comp_history.dat", Buffer.concat(rows));
    strict_1.default.ok(dropped > 3);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "hist_key").items.length, 1);
    strict_1.default.equal((0, loadchecks_1.fixHistoryWinners)(db, "hist_key").added, 1);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "hist_key").items.length, 0);
    const out = db.extra.get("club_comp_history.dat"), nh = db.extra.get("nation_comp_history.dat");
    strict_1.default.equal(out.length, ch.length - (dropped - 1) * 26);
    strict_1.default.equal(nh.readInt32LE(0), nh0.readInt32LE(0) + 1); // one row more in the club history than before the fix: the national ids carry on after it
    // the row is a real club with a nation
    const last = out.readInt32LE(out.length - 26 + 10);
    strict_1.default.ok(last >= 0 && last < db.nDom && db.cbuf.readInt32LE(last * S.CLUB_SIZE + S.C_NATION) >= 0);
    strict_1.default.equal(db.index.readInt32LE(8 + db.tables.find(t => t.name === "club_comp_history.dat").pos * 67 + 55), out.length / 26);
});
(0, node_test_1.test)("6.1: a winner that is no club is found", { skip: !have }, () => {
    const d = copy(), db = new database_1.Database(d), ch = Buffer.from(fs.readFileSync(path.join(d, "club_comp_history.dat"))), ci = db.comps.indexOf("European Champions Cup");
    let best = -1, by = -1;
    for (let i = 0; i + 26 <= ch.length; i += 26)
        if (ch.readInt32LE(i + 4) === ci && ch.readUInt16LE(i + 8) >= best) {
            best = ch.readUInt16LE(i + 8);
            by = i;
        }
    ch.writeInt32LE(-1, by + 10);
    db.extra.set("club_comp_history.dat", ch);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "hist_key").items.length, 1);
    strict_1.default.equal((0, loadchecks_1.fixHistoryWinners)(db, "hist_key").added, 1);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "hist_key").items.length, 0);
});
(0, node_test_1.test)("6.1: national teams, nations without clubs, coaches, MLS, Japan, Brazil, English reputation", { skip: !have }, () => {
    const d = copy(), db = new database_1.Database(d);
    // national team of another nation
    db.ncbuf.writeInt32LE(5, 3 * S.CLUB_SIZE + S.C_NATION);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "nat_teams").items.length, 1);
    db.ncbuf.writeInt32LE(3, 3 * S.CLUB_SIZE + S.C_NATION);
    // a nation whose clubs all left
    const nid = db.nations.indexOf("Finland");
    const saved = [];
    for (let c = 0; c < db.nDom; c++)
        if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_NATION) === nid) {
            saved.push([c, nid]);
            db.cbuf.writeInt32LE(-1, c * S.CLUB_SIZE + S.C_NATION);
        }
    strict_1.default.match(get((0, loadchecks_1.loadChecks)(db, d, {}), "nation_no_clubs").items.join("|"), /Finland/);
    for (const [c, n] of saved)
        db.cbuf.writeInt32LE(n, c * S.CLUB_SIZE + S.C_NATION);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "nation_no_clubs").items.length, 0);
    // a coach taken out of his club's places
    const mem = db.members();
    let hit = false;
    for (const [c, m] of mem) {
        if (c >= db.nDom || hit)
            continue;
        const co = m.find(x => x[1] === 8);
        if (!co)
            continue;
        const sl = db.rosterSlots(c);
        sl[sl.indexOf(co[0])] = -1;
        db.writeRoster(c, sl);
        hit = true;
    }
    strict_1.default.ok(hit);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "coach_slots").items.length, 1);
    db.repairDerived();
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "coach_slots").items.length, 0);
    // MLS: one club out of the league
    const m = db.comps.indexOf("American Major League");
    let c1 = -1;
    for (let c = 0; c < db.nDom; c++)
        if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_DIV) === m) {
            c1 = c;
            break;
        }
    db.cbuf.writeInt32LE(-1, c1 * S.CLUB_SIZE + S.C_DIV);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "mls_clubs").items.length, 1);
    db.cbuf.writeInt32LE(m, c1 * S.CLUB_SIZE + S.C_DIV);
    // Japan: the Administrative Division loses a club
    const a = db.comps.indexOf("Japanese Administrative Division");
    let c2 = -1;
    for (let c = 0; c < db.nDom; c++)
        if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_DIV) === a) {
            c2 = c;
            break;
        }
    db.cbuf.writeInt32LE(-1, c2 * S.CLUB_SIZE + S.C_DIV);
    const j = get((0, loadchecks_1.loadChecks)(db, d, {}), "japan_cup");
    strict_1.default.equal(j.items.length, 1);
    strict_1.default.equal(j.level, "stop");
    db.cbuf.writeInt32LE(a, c2 * S.CLUB_SIZE + S.C_DIV);
    // Brazil: a club leaves the Gaucho State Championship (its reserve division)
    const g = db.comps.indexOf("Brazilian Gaúcho State Championship");
    let c3 = -1;
    for (let c = 0; c < db.nDom; c++)
        if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_RESDIV) === g) {
            c3 = c;
            break;
        }
    db.cbuf.writeInt32LE(-1, c3 * S.CLUB_SIZE + S.C_RESDIV);
    strict_1.default.match(get((0, loadchecks_1.loadChecks)(db, d, {}), "bra_states").items.join("|"), /Gaúcho.*16/);
    db.cbuf.writeInt32LE(g, c3 * S.CLUB_SIZE + S.C_RESDIV);
    // English club of 400 reputation in the Premier Division
    const p = db.comps.indexOf("English Premier Division");
    let c4 = -1;
    for (let c = 0; c < db.nDom; c++)
        if (db.cbuf.readInt32LE(c * S.CLUB_SIZE + S.C_DIV) === p) {
            c4 = c;
            break;
        }
    db.cbuf.writeInt16LE(400, c4 * S.CLUB_SIZE + S.C_REP);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "eng_rep").items.length, 1);
    strict_1.default.equal((0, loadchecks_1.fixEnglishRep)(db), 1);
    strict_1.default.equal(get((0, loadchecks_1.loadChecks)(db, d, {}), "eng_rep").items.length, 0);
    strict_1.default.deepEqual((0, loadchecks_1.loadChecks)(db, d, {}).filter(c => c.items.length && c.id !== "euro_cfg_clubs").map(c => c.id), []);
});
(0, node_test_1.test)("6.1: Check lists the new checks and the fix of a missing winner works through edValidateFix", { skip: !have }, () => {
    const d = copy(), db = new database_1.Database(d), ci = db.comps.indexOf("Asian Club Championship");
    const ch = fs.readFileSync(path.join(d, "club_comp_history.dat")), rows = [];
    for (let i = 0; i + 26 <= ch.length; i += 26)
        if (ch.readInt32LE(i + 4) !== ci)
            rows.push(ch.subarray(i, i + 26));
    const nb = Buffer.concat(rows);
    fs.writeFileSync(path.join(d, "club_comp_history.dat"), nb);
    const idx = fs.readFileSync(path.join(d, "index.dat"));
    const t = db.tables.find(x => x.name === "club_comp_history.dat");
    idx.writeInt32LE(nb.length / 26, 8 + t.pos * 67 + 55);
    fs.writeFileSync(path.join(d, "index.dat"), idx);
    const c = (0, validate_1.edValidate)(d, "original");
    const k = c.find(x => x.id === "hist_key");
    strict_1.default.equal(k.count, 1);
    strict_1.default.equal(k.level, "stop");
    const r = (0, validate_1.edValidateFix)(d, ["hist_key"], "original");
    strict_1.default.equal(r.checks.find(x => x.id === "hist_key").count, 0);
    strict_1.default.equal(r.done.history_rows, 1);
});
