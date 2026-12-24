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
exports.NATION_REGION = void 0;
exports.zoneProblems = zoneProblems;
exports.fixZones = fixZones;
exports.irishProblems = irishProblems;
exports.fixShortDivisions = fixShortDivisions;
// 4.1 (2026-12-23): limits read from the Rust port of cm0102.exe (CM0102 Rust 2.0, rust/src/motor/comp/**): nations per continent that the
// qualifier competitions need, Irish league sizes, and a fix for divisions that have fewer clubs than the game's league needs.
// Read from the code only, not tried in the game by us.
const config_1 = require("./config");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const S = __importStar(require("./schema"));
const text_1 = require("./text");
const rules_1 = require("./rules");
const zonedata_1 = require("./zonedata");
const low = (s) => s.trim().toLowerCase();
const CONT_SIZE = 198;
exports.NATION_REGION = 117;
const ZONES = [
    { id: "africa", label: "Africa (World Cup qualifiers)", continent: "Africa", need: 50, code: "wc_african_cup..cpp 85" },
    { id: "asia", label: "Asia (World Cup qualifiers)", continent: "Asia", need: 44, code: "wc_asia_league..cpp 0x5e1 / 0x610" },
    { id: "oceania", label: "Oceania (World Cup qualifiers, without New Caledonia and Papua New Guinea)", continent: "Oceania", need: 10, exclude: ["new caledonia", "papua new guinea"], code: "wc_oceania_league..cpp 0x452 / 0x481" },
    { id: "europe", label: "Europe (European Championship qualifiers)", continent: "Europe", need: 51, code: "euro_champ_qual..cpp 0x4c3" },
];
function continentNames(db, dir) {
    const b = db.extra.get("continent.dat") ?? (fs.existsSync(path.join(dir, "continent.dat")) ? fs.readFileSync(path.join(dir, "continent.dat")) : null);
    const out = [];
    if (b)
        for (let i = 0; i + CONT_SIZE <= b.length; i += CONT_SIZE)
            out.push((0, text_1.decodeText)(b, i + 4, 51).trim());
    return out;
}
const hasCont = (c, n) => c >= 0 && c < n;
/** zones that have fewer nations than the qualifiers need, and the Concacaf region counts (6 Caribbean >= 25, 7 others >= 10) */
function zoneProblems(db, dir) {
    const cn = continentNames(db, dir);
    if (!cn.length)
        return [];
    const idx = (n) => cn.findIndex(c => low(config_1.CONFIG.originalName("continent", c)) === low(n));
    const nb = db.nbuf, out = [];
    const per = new Map();
    let r6 = 0, r7 = 0;
    const na = idx("North America");
    for (let i = 0; i + S.NATION_SIZE <= nb.length; i += S.NATION_SIZE) {
        const c = nb.readInt32LE(i + 113), nm = low(config_1.CONFIG.originalName("nation", (0, text_1.decodeText)(nb, i + 4, 51)));
        if (hasCont(c, cn.length)) {
            if (!ZONES.some(z => z.continent === cn[c] && z.exclude?.includes(nm)))
                per.set(c, (per.get(c) ?? 0) + 1);
        }
        if (!hasCont(c, cn.length) || c === na) {
            const r = nb[i + exports.NATION_REGION];
            if (r === 6)
                r6++;
            else if (r === 7)
                r7++;
        }
    }
    for (const z of ZONES) {
        const ci = idx(z.continent);
        if (ci < 0)
            continue;
        const have = per.get(ci) ?? 0;
        if (have < z.need)
            out.push(`${z.label}: ${have} nations, the qualifiers need ${z.need} (${z.code})`);
    }
    if (na >= 0 && (r6 < 25 || r7 < 10))
        out.push(`North and Central America (World Cup qualifiers): ${r6} Caribbean nations (need 25), ${r7} others (need 10) (wc_concacaf_cup..cpp 0x467 / 0x4aa)`);
    return out;
}
/** gives nations that have no continent (kept as empty rows by old databases) the continent and the fields that go with it from the clean CM0102 database, for the zones that are short */
function fixZones(db, dir) {
    const cn = continentNames(db, dir);
    if (!cn.length)
        return { activated: 0 };
    const idx = (n) => cn.findIndex(c => low(config_1.CONFIG.originalName("continent", c)) === low(n));
    const ref = new Map(zonedata_1.REF_NATIONS.map(r => [low(r[0]), r]));
    const nb = db.nbuf;
    let activated = 0;
    const want = new Set();
    const problems = zoneProblems(db, dir);
    for (const z of ZONES)
        if (problems.some(p => p.startsWith(z.label)))
            want.add(z.continent);
    if (problems.some(p => p.startsWith("North and Central America")))
        want.add("North America");
    if (!want.size)
        return { activated: 0 };
    for (let i = 0; i + S.NATION_SIZE <= nb.length; i += S.NATION_SIZE) {
        if (hasCont(nb.readInt32LE(i + 113), cn.length))
            continue;
        const r = ref.get(low(config_1.CONFIG.originalName("nation", (0, text_1.decodeText)(nb, i + 4, 51))));
        if (!r || !want.has(r[1]))
            continue;
        const c = idx(r[1]);
        if (c < 0)
            continue;
        const b = Buffer.from(r[2], "base64");
        nb.writeInt32LE(c, i + 113);
        b.copy(nb, i + 117, 0, 17);
        b.copy(nb, i + 168, 17, 25);
        b.copy(nb, i + 224, 25, 49);
        activated++;
    }
    if (activated)
        db.dirty.add("nation.dat");
    return { activated };
}
/** Irish leagues: the Premier Division only works with 10 or 12 clubs, the First Division with 9 to 12 (ire_prm, ire_first) */
function irishProblems(db) {
    const c = (0, rules_1.divisionCounts)(db), out = [];
    db.comps.forEach((n, id) => {
        const k = c.get(id) ?? 0;
        if (low(config_1.CONFIG.originalName("comp", n)) === "irish premier division" && k && k !== 10 && k !== 12)
            out.push(`${n}: ${k} clubs, the game builds it only with 10 or 12`);
        if (low(config_1.CONFIG.originalName("comp", n)) === "irish first division" && k && (k < 9 || k > 12))
            out.push(`${n}: ${k} clubs, the game builds it only with 9 to 12`);
    });
    return out;
}
/** divisions with fewer clubs than the game's league needs: clubs of the same nation that play in no division and have no people move in */
function fixShortDivisions(db, dir) {
    const cb = db.cbuf, counts = (0, rules_1.divisionCounts)(db), mem = db.members();
    let filled = 0, left = 0;
    const cc = db.extra.get("club_comp.dat") ?? (fs.existsSync(path.join(dir, "club_comp.dat")) ? fs.readFileSync(path.join(dir, "club_comp.dat")) : null);
    const compNation = (d) => { if (!cc || (d + 1) * S.COMP_SIZE > cc.length)
        return -1; const n = cc.readInt32LE(d * S.COMP_SIZE + 93); return n >= 0 && n < db.nations.length ? n : -1; };
    for (const [d, n] of [...counts].sort((a, b) => a[0] - b[0])) {
        const min = (0, rules_1.minClubs)(db.comps[d] ?? "");
        if (!min || n >= min)
            continue;
        const nat = compNation(d);
        let need = min - n;
        if (nat >= 0)
            for (let c = 0; c < db.nDom && need > 0; c++) {
                const o = c * S.CLUB_SIZE;
                if (cb.readInt32LE(o + S.C_NATION) !== nat || cb.readInt32LE(o + S.C_DIV) >= 0 || (mem.get(c)?.length ?? 0) > 0)
                    continue;
                cb.writeInt32LE(d, o + S.C_DIV);
                if (cb.readInt32LE(o + 91) < 0)
                    cb.writeInt32LE(d, o + 91);
                db.dirty.add("club.dat");
                filled++;
                need--;
            }
        left += need;
    }
    return { filled, left };
}
