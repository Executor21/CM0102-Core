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
exports.DOB_MAX = exports.DOB_MIN = void 0;
exports.fuzzyFind = fuzzyFind;
exports.editDistance = editDistance;
exports.repFromValue = repFromValue;
exports.personIndex = personIndex;
exports.defaultPlayer = defaultPlayer;
exports.defaultNonPlayer = defaultNonPlayer;
exports.findFileDuplicates = findFileDuplicates;
exports.planPeople = planPeople;
exports.planClubs = planClubs;
exports.applyPlan = applyPlan;
const binary_1 = require("./binary");
const database_1 = require("./database");
const dates_1 = require("./dates");
const text_1 = require("./text");
const S = __importStar(require("./schema"));
const progress_1 = require("./progress");
const NONE_VALUE = { nation1: null, nation2: -2, club: -1 };
exports.DOB_MIN = "1920-01-01", exports.DOB_MAX = "2020-12-31";
function toInt(s, field) {
    const t = String(s).trim();
    if (!/^[+-]?\d+(\.0+)?$/.test(t))
        throw new binary_1.CMError(`${field}: "${s}" is not a whole number`);
    return parseInt(t, 10);
}
const squash = (x) => x.replace(/(.)\1+/g, "$1");
const ODD = /[^a-z0-9 \-.'&,()]/;
const fuzzyCache = new WeakMap();
/** names with unknown characters on either side ("Br?ndbyernes" vs "Brondbyernes", "Weiß" vs "Weis") - must be unambiguous */
function fuzzyFind(lookup, name) {
    let c = fuzzyCache.get(lookup);
    if (!c) {
        c = { odd: [], byKey: new Map() };
        for (const [k, id] of lookup) {
            c.byKey.set(squash(k), c.byKey.has(squash(k)) && c.byKey.get(squash(k)) !== id ? -999 : id);
            if (ODD.test(k))
                c.odd.push([new RegExp("^" + k.split("").map(ch => ODD.test(ch) ? ".{0,2}" : ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("") + "$"), id]);
        }
        fuzzyCache.set(lookup, c);
    }
    const n = (0, binary_1.norm)(name), found = new Set();
    const sq = c.byKey.get(squash(n));
    if (sq !== undefined && sq !== -999)
        found.add(sq);
    for (const [re, id] of c.odd)
        if (re.test(n))
            found.add(id);
    if (ODD.test(n)) {
        const re = new RegExp("^" + n.split("").map(ch => ODD.test(ch) ? ".{0,2}" : ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("") + "$");
        for (const [k, id] of lookup)
            if (re.test(k))
                found.add(id);
    }
    if (found.size === 0) {
        // last resort: a very small number of edits (names degraded by other tools: d->o, thorn->y, ae->a ...), unique best match only
        const maxD = n.length >= 12 ? 2 : 1;
        let best = 99, bestIds = new Set();
        for (const [k, id] of lookup) {
            if (Math.abs(k.length - n.length) > maxD)
                continue;
            const d = editDistance(n, k, maxD);
            if (d > maxD)
                continue;
            if (d < best) {
                best = d;
                bestIds = new Set([id]);
            }
            else if (d === best)
                bestIds.add(id);
        }
        if (bestIds.size === 1)
            return [...bestIds][0];
        return undefined;
    }
    return found.size === 1 ? [...found][0] : undefined;
}
function editDistance(a, b, max) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const cur = [i];
        let rowMin = i;
        for (let j = 1; j <= b.length; j++) {
            const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            cur.push(v);
            if (v < rowMin)
                rowMin = v;
        }
        if (rowMin > max)
            return max + 1;
        prev = cur;
    }
    return prev[b.length];
}
const looseCache = new WeakMap();
let curRow = 0, curAliases = {}, curUnknown = null;
function resolveFk(db, row, base, lookup, label) {
    const idv = row[base + "_id"] ?? "";
    let name = row[base] ?? "";
    const alias = name !== "" ? curAliases[`${label}|${(0, binary_1.norm)(name)}`] : undefined;
    if (alias !== undefined)
        name = alias;
    if (idv !== "")
        return toInt(idv, base + "_id");
    if (name === "")
        return null;
    if (["-", "(none)", "none", "free agent"].includes(name.toLowerCase())) {
        const nv = NONE_VALUE[base];
        if (nv === null || nv === undefined)
            throw new binary_1.CMError(`${base} cannot be empty`);
        return nv;
    }
    let v = lookup.get((0, binary_1.norm)(name));
    if (v === undefined) {
        // fallback: compare only letters/digits (names with odd characters); must be unambiguous
        let m = looseCache.get(lookup);
        if (!m) {
            m = new Map();
            for (const [k, id] of lookup) {
                const lk = (0, binary_1.loose)(k);
                if (!m.has(lk))
                    m.set(lk, id);
                else if (m.get(lk) !== id)
                    m.set(lk, -999);
            }
            looseCache.set(lookup, m);
        }
        const lv = m.get((0, binary_1.loose)(name));
        if (lv !== undefined && lv !== -999)
            v = lv;
        else if (lv === undefined)
            v = fuzzyFind(lookup, name);
    }
    if (v === undefined) {
        if (curUnknown) {
            const orig = row[base] ?? name, key = `${label}|${(0, binary_1.norm)(orig)}`;
            const u = curUnknown.get(key) ?? { label, value: orig, rows: [] };
            u.rows.push(curRow);
            curUnknown.set(key, u);
        }
        throw new binary_1.CMError(`${label} "${name}" not found in database`);
    }
    return v;
}
function checkFk(db, base, v, old) {
    const nmax = base.startsWith("nation") ? db.nations.length : db.nDom + db.nNat;
    if (v === old)
        return false;
    const none = NONE_VALUE[base];
    if (!((v >= 0 && v < nmax) || v === none || (base === "nation2" && v === -1)))
        throw new binary_1.CMError(`${base} id ${v} does not exist`);
    return true;
}
function numChanges(row, fields, getBuf, base) {
    const out = [];
    for (const f of fields) {
        if ((row[f.name] ?? "") === "")
            continue;
        const v = toInt(row[f.name], f.name);
        const old = (0, binary_1.getK)(f.kind, getBuf(), base + f.off);
        if (v === old)
            continue;
        if (v < f.lo || v > f.hi)
            throw new binary_1.CMError(`${f.name}=${v} out of range (${f.lo}..${f.hi})`);
        out.push({ name: f.name, old, new: v, apply: () => (0, binary_1.setK)(f.kind, getBuf(), base + f.off, v) });
    }
    return out;
}
function setChange(name, old, v, kind, getBuf, off) {
    return { name, old, new: v, apply: () => (0, binary_1.setK)(kind, getBuf(), off, v) };
}
function repFromValue(v) {
    let rep = 200;
    for (let i = 0; i < S.REP_TABLE.length; i++)
        if (v < S.REP_TABLE[i]) {
            rep = i - 1;
            break;
        }
    return rep;
}
function planExisting(db, kind, row, sid, derive) {
    const o = db.so(sid), po = db.po(sid), no = db.nOff(sid);
    const sb = () => db.sbuf;
    if (kind === "players" && po < 0)
        throw new binary_1.CMError(`staff_id ${sid} is not a player`);
    if (kind === "nonplayers" && no < 0)
        throw new binary_1.CMError(`staff_id ${sid} is not a non-player`);
    const ch = [];
    const cur = {
        first_name: db.nameText("first", db.sbuf.readInt32LE(o + S.S_FIRST)),
        second_name: db.nameText("second", db.sbuf.readInt32LE(o + S.S_SECOND)),
        common_name: db.nameText("common", db.sbuf.readInt32LE(o + S.S_COMMON)),
    };
    const renames = [];
    for (const c of S.READONLY_STAFF)
        if ((row[c] ?? "") !== "" && (0, binary_1.norm)(row[c]) !== (0, binary_1.norm)(cur[c])) {
            // a real change of the name (not just accents / capitals): store it in the name table
            const kindN = c.replace("_name", ""), off = kindN === "first" ? S.S_FIRST : kindN === "second" ? S.S_SECOND : S.S_COMMON;
            const text = row[c].trim();
            (0, text_1.encodeText)(text, 51); // throws when the game cannot display it
            renames.push({ name: c, old: cur[c], new: text, apply: () => {
                    const oldIdx = db.sbuf.readInt32LE(o + off);
                    const idx = db.getName(kindN, text, db.sbuf.readInt32LE(o + S.S_NATION1));
                    db.sbuf.writeInt32LE(idx, o + off);
                    db.dropName(kindN, oldIdx);
                } });
        }
    ch.push(...numChanges(row, S.STAFF_FIELDS, sb, o));
    if (kind === "players")
        ch.push(...numChanges(row, S.PLAYER_FIELDS, sb, po));
    if (kind === "nonplayers")
        ch.push(...numChanges(row, S.NONPLAYER_FIELDS, sb, no));
    for (const [base, off, lookup, lab] of [["nation1", S.S_NATION1, db.nationId, "nation"], ["nation2", S.S_NATION2, db.nationId, "nation"],
        ["club", S.S_CLUB, db.clubId, "club"]]) {
        const v = resolveFk(db, row, base, lookup, lab);
        if (v === null)
            continue;
        const old = db.sbuf.readInt32LE(o + off);
        if (!checkFk(db, base, v, old))
            continue;
        ch.push(setChange(base + "_id", old, v, "i", sb, o + off));
    }
    if ((row.club_job ?? "") !== "") {
        const v = toInt(row.club_job, "club_job");
        if (v < -2 || v > 17)
            throw new binary_1.CMError(`club_job=${v} out of range (-2..17)`);
        const old = db.sbuf.readInt8(o + S.S_JOB_CLUB);
        if (v !== old)
            ch.push(setChange("club_job", old, v, "b", sb, o + S.S_JOB_CLUB));
    }
    const newClub = ch.find(c => c.name === "club_id")?.new;
    const newJob = ch.find(c => c.name === "club_job")?.new;
    const effClub = newClub ?? db.sbuf.readInt32LE(o + S.S_CLUB), effJob = newJob ?? db.sbuf.readInt8(o + S.S_JOB_CLUB);
    if (effClub >= 0 && (newClub !== undefined || newJob !== undefined) && !(effJob >= 1 && effJob <= 17))
        throw new binary_1.CMError(`club_job must be set (1..17) for a person who belongs to a club (now ${effJob})`);
    if (kind === "players" && effClub >= 0 && ![11, 12, 13, 14, 15].includes(effJob) && newJob !== undefined && !db.hasNp(sid))
        throw new binary_1.CMError(`a player needs a player job (11..15), not ${effJob}: to make him staff use "Change role", which adds his staff data`);
    for (const [col, off] of [["dob", S.S_DOB], ["contract_start", S.S_JOINED], ["contract_end", S.S_EXPIRY]]) {
        if ((row[col] ?? "") === "")
            continue;
        const d = (0, dates_1.parseDate)(row[col]);
        const curD = (0, dates_1.dateGet)(db.sbuf, o + off);
        if (curD === d)
            continue;
        if (d < "1901-01-01" || d > "2100-01-01")
            throw new binary_1.CMError(`${col} ${d} outside 1901..2100`);
        if (col === "dob" && (d < exports.DOB_MIN || d > exports.DOB_MAX))
            throw new binary_1.CMError(`dob ${d} is not a plausible birth date`);
        ch.push({ name: col, old: curD, new: d, apply: () => (0, dates_1.dateSet)(db.sbuf, o + off, d) });
        if (col === "dob") {
            const y = parseInt(d.slice(0, 4), 10);
            ch.push(setChange("year_of_birth", db.sbuf.readInt16LE(o + S.S_YOB), y, "h", sb, o + S.S_YOB));
        }
    }
    if ((row.year_of_birth ?? "") !== "") {
        const y = toInt(row.year_of_birth, "year_of_birth");
        if (y !== db.sbuf.readInt16LE(o + S.S_YOB) && !ch.some(c => c.name === "year_of_birth")) {
            const newDob = ch.find(c => c.name === "dob")?.new;
            const curDob = (0, dates_1.dateGet)(db.sbuf, o + S.S_DOB);
            const eff = newDob ? parseInt(newDob.slice(0, 4), 10) : curDob ? parseInt(curDob.slice(0, 4), 10) : null;
            if (eff !== null && y !== eff)
                throw new binary_1.CMError(`year_of_birth ${y} does not match the date of birth (year ${eff}); change dob instead`);
            if (eff === null) {
                if (y < 1900 || y > 2020)
                    throw new binary_1.CMError(`year_of_birth ${y} is not plausible`);
                ch.push(setChange("year_of_birth", db.sbuf.readInt16LE(o + S.S_YOB), y, "h", sb, o + S.S_YOB));
            }
        }
    }
    if (derive && kind === "players" && (row.value ?? "") !== "") {
        const v = toInt(row.value, "value");
        if (v >= 0) {
            const rep = repFromValue(v);
            if (rep > 0) {
                if ((row.world_rep ?? "") === "") {
                    const old = db.sbuf.readInt16LE(po + S.P_WORLD);
                    if (old !== rep)
                        ch.push(setChange("world_rep", old, rep, "h", sb, po + S.P_WORLD));
                }
                if ((row.wage ?? "") === "") {
                    const wage = rep > 110 ? (rep - 100) * 1000 : Math.max(rep * 100, 100);
                    const old = db.sbuf.readInt32LE(o + S.S_WAGE);
                    if (old !== wage)
                        ch.push(setChange("wage", old, wage, "i", sb, o + S.S_WAGE));
                }
            }
        }
    }
    ch.push(...renames); // last: they read the (possibly changed) nation
    return ch;
}
/** (name key, dob) -> staff ids, for matching sheets that have no staff_id */
function personIndex(db, kind) {
    const idx = new Map();
    for (let sid = 0; sid < db.nStaff; sid++) {
        if (kind === "players" && db.po(sid) < 0)
            continue;
        if (kind === "nonplayers" && !db.hasNp(sid))
            continue;
        const o = db.so(sid);
        const d = (0, dates_1.dateGet)(db.sbuf, o + S.S_DOB);
        const f = db.nameText("first", db.sbuf.readInt32LE(o + S.S_FIRST)), s = db.nameText("second", db.sbuf.readInt32LE(o + S.S_SECOND)), c = db.nameText("common", db.sbuf.readInt32LE(o + S.S_COMMON));
        const keys = new Set([(0, binary_1.norm)(`${f} ${s}`)]);
        if (c)
            keys.add((0, binary_1.norm)(c));
        for (const k of keys) {
            const key = `${k}|${d}`;
            if (!idx.has(key))
                idx.set(key, []);
            idx.get(key).push(sid);
        }
    }
    return idx;
}
// ---- default records for new people ---------------------------------------------------
function defaultStaff(db, sid, spec, ptrs) {
    const L = db.L, st = Buffer.alloc(L.size);
    st.writeInt32LE(sid, S.S_ID);
    st.writeInt32LE(-1, S.S_FIRST);
    st.writeInt32LE(-1, S.S_SECOND);
    st.writeInt32LE(-1, S.S_COMMON);
    (0, dates_1.dateSet)(st, S.S_DOB, spec.dob);
    st.writeInt16LE(parseInt(spec.dob.slice(0, 4), 10), S.S_YOB);
    st.writeInt32LE(spec.nation1, S.S_NATION1);
    st.writeInt32LE(spec.nation2, S.S_NATION2);
    st.writeInt32LE(-1, S.S_NATION_CONTRACTED);
    st.writeInt8(-1, S.S_JOB_NATION);
    st.writeInt32LE(spec.club, S.S_CLUB);
    st.writeInt8(spec.job, S.S_JOB_CLUB);
    st.writeInt32LE(100, S.S_WAGE);
    for (let i = 0; i < 8; i++)
        st[S.S_HIDDEN + i] = 10;
    st[S.S_SQUAD_TYPE] = spec.person === "player" ? 1 : 0;
    st[S.S_CLASS] = spec.person === "player" ? 2 : 1;
    st.writeInt8(-1, S.S_VALUATION);
    st.writeInt32LE(ptrs.pl, L.pl_ptr);
    st.writeInt32LE(ptrs.np, L.np_ptr);
    if (L.pf_ptr !== null)
        st.writeInt32LE(ptrs.pf, L.pf_ptr);
    else { // original (v1) layout: staff preferences are stored inline, plus an unused youth-player pointer
        for (let k = 0; k < 12; k++)
            st.writeInt32LE(-1, 97 + 4 * k);
        st.writeInt32LE(-1, 149);
    }
    for (const [col, off] of [["contract_start", S.S_JOINED], ["contract_end", S.S_EXPIRY]])
        if ((spec.row[col] ?? "") !== "")
            (0, dates_1.dateSet)(st, off, (0, dates_1.parseDate)(spec.row[col]));
    return st;
}
function defaultPlayer(idx) {
    const pl = Buffer.alloc(S.PL_SIZE);
    pl.writeInt32LE(idx, 0);
    for (const off of [S.P_HOME, S.P_CUR, S.P_WORLD])
        pl.writeInt16LE(1, off);
    for (const [, off] of S.POSITIONS.slice(0, 8))
        pl[off] = 1;
    for (const [, off] of S.ATTRS)
        pl[off] = 10;
    return pl;
}
function defaultNonPlayer(idx) {
    const np = Buffer.alloc(S.NP_SIZE);
    np.writeInt32LE(idx, 0);
    for (const off of [S.NP_HOME, S.NP_CUR, S.NP_WORLD])
        np.writeInt16LE(1, off);
    for (let i = 0; i < S.NP_ATTR_NAMES.length; i++)
        np[S.NP_ATTR0 + i] = 10;
    for (let k = 0; k < 8; k++)
        np.writeInt32LE(-1, S.NP_PREF0 + 4 * k); // no preferred player for any position (0 would be the first person of the database)
    return np;
}
function defaultPref(idx) {
    const pf = Buffer.alloc(S.PREF_SIZE);
    pf.writeInt32LE(idx, 0);
    for (let k = 0; k < 12; k++)
        pf.writeInt32LE(-1, 4 + 4 * k);
    return pf;
}
const clubNation = (db, cid) => cid < 0 ? -1 : cid < db.nDom ? db.cbuf.readInt32LE(cid * S.CLUB_SIZE + S.C_NATION) : db.ncbuf.readInt32LE((cid - db.nDom) * S.CLUB_SIZE + S.C_NATION);
function prepareNew(db, kind, row0, futureSid, opt, fixes, notes = []) {
    if (kind === "staff")
        throw new binary_1.CMError("new people must be created from the Players or the Non-players sheet");
    const person = kind === "players" ? "player" : "nonplayer";
    const row = { ...row0 };
    const fix = opt.autoFix === true;
    const note = (k) => { fixes[k] = (fixes[k] ?? 0) + 1; notes.push(k); };
    let cl = resolveFk(db, row, "club", db.clubId, "club");
    cl = cl === null ? -1 : cl;
    if (!(cl === -1 || (cl >= 0 && cl < db.nDom + db.nNat)))
        throw new binary_1.CMError(`club id ${cl} does not exist`);
    let nat;
    try {
        nat = resolveFk(db, row, "nation1", db.nationId, "nation");
    }
    catch (e) {
        if (!fix)
            throw e;
        nat = null;
        note(`nation1 "${row.nation1 ?? ""}" not in database`);
    }
    if (fix && (nat === null || !(nat >= 0 && nat < db.nations.length))) {
        let alt = clubNation(db, cl);
        if (!(alt >= 0 && alt < db.nations.length) && opt.fallbackNation)
            alt = db.nationId.get((0, binary_1.norm)(opt.fallbackNation)) ?? -1;
        if (alt >= 0 && alt < db.nations.length) {
            nat = alt;
            note("nation1 (from the club / fallback nation)");
        }
    }
    if (nat === null || !(nat >= 0 && nat < db.nations.length))
        throw new binary_1.CMError("a new person needs a valid nation1 (turn on auto-fix and set a fallback nation)");
    let n2 = resolveFk(db, row, "nation2", db.nationId, "nation");
    n2 = n2 === null ? -2 : n2;
    if (n2 !== -1 && n2 !== -2 && !(n2 >= 0 && n2 < db.nations.length)) {
        if (fix) {
            n2 = -2;
            note("nation2 (invalid -> none)");
        }
        else
            throw new binary_1.CMError(`nation2 id ${n2} does not exist`);
    }
    let first = row.first_name ?? "", second = row.second_name ?? "", common = row.common_name ?? "";
    if (fix && !common && !(first && second) && (first || second)) {
        common = first || second;
        first = "";
        second = "";
        note("names (single name -> common_name)");
    }
    if (!common && !(first && second))
        throw new binary_1.CMError("a new person needs first_name + second_name (or common_name)");
    if (fix && Array.from(first + second + common).some(c => !(0, text_1.canEncodeCp)(c.codePointAt(0)))) {
        // a damaged character between two letters was most likely a space ("Thai\uFFFDZico" -> "Thai Zico"); at the end or start it is dropped
        const cl2 = (t) => Array.from(t).map(c => (0, text_1.canEncodeCp)(c.codePointAt(0)) ? c : "\u0000").join("").replace(/(\S)\u0000+(?=\S)/g, "$1 ").replace(/\u0000+/g, "").trim();
        first = cl2(first);
        second = cl2(second);
        common = cl2(common);
        note("names (damaged characters removed)");
        if (!common && !(first && second)) {
            common = first || second;
            first = "";
            second = "";
        }
    }
    for (const t of [first, second, common])
        if (t) {
            try {
                (0, text_1.encodeText)(t, 51);
            }
            catch (e) {
                throw new binary_1.CMError(e.message + " (turn on \"Automatically repair new people\" to remove such characters)");
            }
        }
    let dobTxt = row.dob ?? "";
    if (dobTxt !== "") {
        try {
            (0, dates_1.parseDate)(dobTxt);
        }
        catch (e) {
            if (fix)
                dobTxt = "";
            else
                throw e;
        }
    }
    if (dobTxt === "" && fix) {
        const yob = parseInt(row.year_of_birth ?? "", 10);
        if (yob >= 1920 && yob <= 2020) {
            dobTxt = `${yob}-01-01`;
            note("dob (from year_of_birth)");
        }
        else {
            dobTxt = opt.defaultDob || "1980-01-01";
            note("dob (default date)");
        }
    }
    if (dobTxt === "")
        throw new binary_1.CMError("a new person needs dob");
    let dob = (0, dates_1.parseDate)(dobTxt);
    if (dob < exports.DOB_MIN || dob > exports.DOB_MAX) {
        if (fix) {
            dob = dob < exports.DOB_MIN ? exports.DOB_MIN : exports.DOB_MAX;
            note("dob (out of range -> limit)");
        }
        else
            throw new binary_1.CMError(`dob ${dob} is not a plausible birth date`);
    }
    if (fix) { // clamp numeric columns into the range the game accepts
        for (const f of [...S.STAFF_FIELDS, ...(person === "player" ? S.PLAYER_FIELDS : S.NONPLAYER_FIELDS)]) {
            const s = row[f.name] ?? "";
            if (s === "" || !/^[+-]?\d+(\.0+)?$/.test(s.trim()))
                continue;
            const v = parseInt(s, 10), c = f.name === "squad_number" && (v < f.lo || v > f.hi) ? 0 : Math.max(f.lo, Math.min(f.hi, v));
            if (c !== v) {
                row[f.name] = String(c);
                note(`${f.name} (out of range -> ${c})`);
            }
        }
    }
    let job = -1;
    if (person === "player")
        job = S.JOB_PLAYER;
    if ((row.club_job ?? "") !== "") {
        job = toInt(row.club_job, "club_job");
        if (job < -2 || job > 17)
            throw new binary_1.CMError(`club_job=${job} out of range (-2..17)`);
    }
    // a player row with a staff job (e.g. a Coach who also has player data, as in the SI databases): created with
    // player data and staff data, so that he can work as a coach and still sign as a player
    if (person === "player" && job !== -1 && !(job >= 1 && job <= 17))
        throw new binary_1.CMError(`a player needs a job 1..17 (11 = player), not ${job}`);
    if (cl >= 0 && !(job >= 1 && job <= 17))
        throw new binary_1.CMError("club_job (1..17) is required for a new non-player who joins a club");
    const spec = { row, person, nation1: nat, nation2: n2, club: cl, job: cl >= 0 ? job : (person === "player" ? (job >= 1 && job <= 17 ? job : S.JOB_PLAYER) : -1), dob, first, second, common, futureSid };
    // validate every numeric column on a record that already has the defaults
    const st = defaultStaff(db, futureSid, spec, { pl: person === "player" ? 0 : -1, np: person === "player" ? -1 : 0, pf: 0 });
    numChanges(row, S.STAFF_FIELDS, () => st, 0);
    const rec = person === "player" ? defaultPlayer(0) : defaultNonPlayer(0); // built once (not once per column)
    numChanges(row, person === "player" ? S.PLAYER_FIELDS : S.NONPLAYER_FIELDS, () => rec, 0);
    return spec;
}
/** Groups of rows of the file that describe the same person: same staff_id, or same name + date of birth + nation. */
function findFileDuplicates(db, kind, rows, opt) {
    if (kind === "clubs")
        return [];
    const useId = !(opt.ignoreStaffId && opt.allowCreate && kind !== "staff");
    const groups = new Map();
    const add = (key, reason, n) => { const g = groups.get(key); if (g)
        g.rows.push(n);
    else
        groups.set(key, { reason, rows: [n] }); };
    rows.forEach((r, i) => {
        const n = i + 2;
        if (useId && (r.staff_id ?? "") !== "") {
            add("id|" + String(r.staff_id).trim(), "same staff_id", n);
            return;
        }
        const nm = r.common_name || (r.first_name && r.second_name ? `${r.first_name} ${r.second_name}` : "");
        let d = "";
        try {
            d = (0, dates_1.parseDate)(r.dob ?? "");
        }
        catch {
            d = "";
        }
        if (nm && d)
            add(`p|${(0, binary_1.norm)(nm)}|${d}|${(0, binary_1.norm)(r.nation1 ?? "")}${r.nation1_id ?? ""}`, "same name, date of birth and nation", n);
    });
    const out = [];
    for (const [key, g] of groups) {
        if (g.rows.length < 2)
            continue;
        out.push({ key, reason: g.reason, rows: g.rows.map(n => ({ row: n, kept: true, summary: rowSummary(rows[n - 2]) })) });
    }
    return out;
}
function rowSummary(r) {
    const nm = r.common_name || `${r.first_name ?? ""} ${r.second_name ?? ""}`.trim();
    return [r.staff_id ? "#" + r.staff_id : "", nm, r.dob ?? "", r.nation1 ?? "", r.club ?? "", r.ca ? "CA " + r.ca : ""].filter(Boolean).join(" · ");
}
function planPeople(db, kind, rows, opt) {
    const plan = { changes: [], creates: [], clubEdits: [], errors: [], fixes: {}, skipped: [], rowErrors: new Map(), rowFixes: new Map(), touched: new Set(), sim: new Map(), duplicates: [], dupSkipped: 0, unknown: new Map() };
    curAliases = opt.aliases ?? {};
    curUnknown = plan.unknown;
    const seen = new Set();
    const nameIdx = opt.matchByName ? personIndex(db, kind) : null;
    let playerIdx = null;
    plan.duplicates = findFileDuplicates(db, kind, rows, opt);
    const dupSkip = new Set(opt.skipRows ?? plan.duplicates.flatMap(g => g.rows.slice(1).map(r => r.row)));
    for (const g of plan.duplicates)
        for (const r of g.rows)
            r.kept = !dupSkip.has(r.row);
    // players that are also staff (jobs 12-15: player-manager, assistant+squad, coach+squad) but have no staff record in this database get one now
    const attachByName = new Map(), toAttach = new Set();
    let soloIdx = null;
    if (kind === "nonplayers" || kind === "staff") {
        const hasStaffData = (r) => {
            let jb = NaN;
            try {
                jb = toInt(r.club_job, "club_job");
            }
            catch {
                jb = NaN;
            }
            return (jb >= 12 && jb <= 15) || S.NONPLAYER_FIELDS.some(f => (r[f.name] ?? "") !== "");
        };
        rows.forEach((row, i) => {
            const n = i + 2;
            if (dupSkip.has(n) || !hasStaffData(row))
                return;
            const byId = (row.staff_id ?? "") !== "" && !(opt.ignoreStaffId && opt.allowCreate && kind !== "staff");
            if (byId) {
                let id = -1;
                try {
                    id = toInt(row.staff_id, "staff_id");
                }
                catch {
                    id = -1;
                }
                if (id >= 0 && id < db.nStaff && db.po(id) >= 0 && !db.hasNp(id))
                    toAttach.add(id);
            }
            else if (opt.allowCreate) {
                let jb = NaN;
                try {
                    jb = toInt(row.club_job, "club_job");
                }
                catch {
                    jb = NaN;
                }
                if (!(jb >= 12 && jb <= 15))
                    return;
                if (!soloIdx) { // players without staff record, by name
                    soloIdx = new Map();
                    for (let sid = 0; sid < db.nStaff; sid++) {
                        if (db.po(sid) < 0)
                            continue;
                        const o = db.so(sid);
                        const f = db.nameText("first", db.sbuf.readInt32LE(o + S.S_FIRST)), sn = db.nameText("second", db.sbuf.readInt32LE(o + S.S_SECOND)), c = db.nameText("common", db.sbuf.readInt32LE(o + S.S_COMMON));
                        for (const k of new Set([(0, binary_1.norm)(`${f} ${sn}`), ...(c ? [(0, binary_1.norm)(c)] : [])])) {
                            const a = soloIdx.get(k);
                            if (a)
                                a.push(sid);
                            else
                                soloIdx.set(k, [sid]);
                        }
                    }
                }
                let d = "";
                try {
                    d = row.dob ? (0, dates_1.parseDate)(row.dob) : "";
                }
                catch {
                    d = "";
                }
                const keys = [];
                if (row.common_name)
                    keys.push((0, binary_1.norm)(row.common_name));
                if (row.first_name && row.second_name)
                    keys.push((0, binary_1.norm)(`${row.first_name} ${row.second_name}`));
                let cand = new Set();
                for (const k of keys)
                    for (const x of soloIdx.get(k) ?? [])
                        cand.add(x);
                if (d)
                    cand = new Set([...cand].filter(x => (0, dates_1.dateGet)(db.sbuf, db.so(x) + S.S_DOB) === d)); // the date of birth decides when the file has one
                if (cand.size > 1 && row.club)
                    cand = new Set([...cand].filter(x => (0, binary_1.norm)(db.clubName(db.sbuf.readInt32LE(db.so(x) + S.S_CLUB))) === (0, binary_1.norm)(row.club)));
                const hit = cand;
                if (hit.size === 1) {
                    const id = [...hit][0];
                    attachByName.set(n, id);
                    if (!db.hasNp(id))
                        toAttach.add(id);
                }
            }
        });
        if (toAttach.size)
            attachNonPlayers(db, [...toAttach]);
    }
    const mem = db.members();
    const membersOf = (cid) => {
        if (!plan.sim.has(cid))
            plan.sim.set(cid, (mem.get(cid) ?? []).map(m => [m[0], m[1]]));
        return plan.sim.get(cid);
    };
    let newK = 0;
    rows.forEach((row, i) => {
        const n = i + 2;
        curRow = n;
        if (i % 2000 === 0)
            (0, progress_1.progress)("plan", i, rows.length);
        if (dupSkip.has(n)) {
            plan.dupSkipped++;
            return;
        }
        try {
            let sid = null, unknownId = false;
            if ((row.staff_id ?? "") !== "" && !(opt.ignoreStaffId && opt.allowCreate && kind !== "staff")) {
                sid = toInt(row.staff_id, "staff_id");
                if (!(sid >= 0 && sid < db.nStaff)) {
                    if (!opt.allowCreate || kind === "staff")
                        throw new binary_1.CMError(`staff_id ${sid} does not exist` + (kind === "staff" ? "" : " (enable \"create new people\" to add it as a new person)"));
                    sid = null; // unknown staff_id -> create as a new person (gets the next free id)
                    unknownId = true;
                }
            }
            else if (opt.matchByName && kind !== "staff") {
                let d = "";
                try {
                    d = (0, dates_1.parseDate)(row.dob ?? "");
                }
                catch {
                    d = "";
                }
                const keys = [];
                if (row.common_name)
                    keys.push((0, binary_1.norm)(row.common_name));
                if (row.first_name && row.second_name)
                    keys.push((0, binary_1.norm)(`${row.first_name} ${row.second_name}`));
                const found = new Set();
                for (const k of keys)
                    for (const x of nameIdx.get(`${k}|${d}`) ?? [])
                        found.add(x);
                if (found.size > 1)
                    throw new binary_1.CMError(`name + date of birth match ${found.size} people`);
                if (found.size === 1)
                    sid = [...found][0];
            }
            if (sid === null && attachByName.has(n)) { // a player-manager etc. that is already in the database as a player: its staff record was added above
                sid = attachByName.get(n);
                const k = "player-manager (job 12-15) already in the database as a player: its record is updated instead of creating a duplicate";
                plan.fixes[k] = (plan.fixes[k] ?? 0) + 1;
                plan.rowFixes.set(n, [k]);
            }
            if (sid === null) {
                if (!opt.allowCreate)
                    throw new binary_1.CMError("no staff_id / no match (enable \"create new people\" to add them)");
                const rn = [];
                if (unknownId) {
                    const k = "staff_id not in database -> created as new person";
                    plan.fixes[k] = (plan.fixes[k] ?? 0) + 1;
                    rn.push(k);
                }
                const spec = prepareNew(db, kind, row, db.nStaff + newK, opt, plan.fixes, rn);
                if (rn.length)
                    plan.rowFixes.set(n, rn);
                newK++;
                plan.creates.push({ row: n, spec });
                if (spec.club >= 0) {
                    membersOf(spec.club).push([spec.futureSid, spec.job]);
                    plan.touched.add(spec.club);
                }
                return;
            }
            if (seen.has(sid))
                throw new binary_1.CMError(`staff_id ${sid} appears twice`);
            seen.add(sid);
            const ch = planExisting(db, kind, row, sid, opt.deriveFromValue);
            if (!ch.length)
                return;
            plan.changes.push({ row: n, id: sid, ch });
            const cc = ch.find(c => c.name === "club_id"), cj = ch.find(c => c.name === "club_job");
            if (cc || cj) {
                const o = db.so(sid);
                const oldClub = db.sbuf.readInt32LE(o + S.S_CLUB), oldJob = db.sbuf.readInt8(o + S.S_JOB_CLUB);
                const newClub = cc ? cc.new : oldClub, newJob = cj ? cj.new : oldJob;
                if (oldClub >= 0) {
                    const ml = membersOf(oldClub);
                    const k = ml.findIndex(m => m[0] === sid && m[1] === oldJob);
                    if (k >= 0)
                        ml.splice(k, 1);
                    plan.touched.add(oldClub);
                }
                if (newClub >= 0) {
                    const ml = membersOf(newClub);
                    ml.push([sid, newJob]);
                    ml.sort((a, b) => a[0] - b[0]);
                    plan.touched.add(newClub);
                }
            }
        }
        catch (e) {
            if (e instanceof binary_1.CMError) {
                (opt.skipInvalid ? plan.skipped : plan.errors).push(`row ${n}: ${e.message}`);
                plan.rowErrors.set(n, [{ msg: e.message, skipped: !!opt.skipInvalid }]);
            }
            else
                throw e;
        }
    });
    // roster capacity: every person we move / add must still fit
    const moved = new Set();
    for (const c of plan.changes)
        if (c.ch.some(x => x.name === "club_id" || x.name === "club_job"))
            moved.add(c.id);
    const futureName = new Map();
    for (const c of plan.creates) {
        moved.add(c.spec.futureSid);
        futureName.set(c.spec.futureSid, (c.spec.common || `${c.spec.first} ${c.spec.second}`));
    }
    for (const cid of [...plan.touched].sort((a, b) => a - b)) {
        const { failed } = database_1.Database.buildRoster(plan.sim.get(cid));
        const bad = failed.filter(x => moved.has(x));
        if (bad.length) {
            const mem = plan.sim.get(cid), jobOf = new Map(mem), nm = (sid) => sid < db.nStaff ? db.fullName(sid) : (futureName.get(sid) ?? "new person");
            const grp = (j) => (j === 2 || j === 3 || j === 4 ? "d" : j === 12 || j === 14 ? "m" : j === 5 ? "m" : j === 13 || j === 6 || j === 7 ? "a" : j === 15 || j === 8 ? "c" : String(j));
            const why = bad.slice(0, 3).map(b => {
                const j = jobOf.get(b) ?? -9, g = grp(j);
                const rivals = mem.filter(([sid, jj]) => sid !== b && grp(jj) === g).slice(0, 3).map(([sid, jj]) => `${nm(sid)} [id ${sid}, job ${jj}]`);
                const same = mem.some(([sid, jj]) => sid !== b && grp(jj) === g && (0, binary_1.norm)(nm(sid)) === (0, binary_1.norm)(nm(b)));
                const lim = { d: "the 3 director places are used", m: "the manager place is taken", a: "the assistant place is taken", c: "the 5 coach places are used", "9": "the 7 scout places are used", "10": "the 3 physio places are used", "1": "the chairman place is taken" };
                const tip = same ? "looks like the same person twice: leave this row out (untick it under duplicates or use skip rows)"
                    : (j === 12 || j === 14 || j === 5) && g === "m" ? "give this person job 7 (reserve manager) or 6 (assistant), or change the other one"
                        : j === 7 ? "a reserve manager takes the assistant place only when it is free, else he needs no place: check the other people's jobs"
                            : (j >= 12 && j <= 15 && !rivals.length) ? "the squad list of the club is full: leave this row out or free a squad place"
                                : (lim[g] ? lim[g] + ": " : "") + "remove or move one of the people (or leave this row out)";
                return `${nm(b)} [id ${b}, job ${j}]` + (rivals.length ? ` - the place is taken by ${rivals.join("; ")}` : "") + ` => ${tip}`;
            });
            plan.errors.push(`club "${db.clubName(cid)}" (id ${cid}): no free place for ${why.join(" | ")} (that job or the squad list is full)`);
        }
    }
    return plan;
}
function planClubs(db, rows) {
    const plan = { changes: [], creates: [], clubEdits: [], errors: [], fixes: {}, skipped: [], rowErrors: new Map(), rowFixes: new Map(), touched: new Set(), sim: new Map(), duplicates: [], dupSkipped: 0, unknown: new Map() };
    curAliases = {};
    curUnknown = plan.unknown;
    const seen = new Set();
    const cb = () => db.cbuf;
    rows.forEach((row, i) => {
        const n = i + 2;
        curRow = n;
        try {
            let cid;
            if ((row.club_id ?? "") !== "")
                cid = toInt(row.club_id, "club_id");
            else {
                const v = db.clubId.get((0, binary_1.norm)(row.long_name ?? ""));
                if (v === undefined)
                    throw new binary_1.CMError(`club "${row.long_name ?? ""}" not found`);
                cid = v;
            }
            if (!(cid >= 0 && cid < db.nDom))
                throw new binary_1.CMError(`club_id ${cid} does not exist`);
            if (seen.has(cid))
                throw new binary_1.CMError(`club_id ${cid} appears twice`);
            seen.add(cid);
            const base = cid * S.CLUB_SIZE;
            const ch = numChanges(row, S.CLUB_FIELDS, cb, base);
            for (const [col, off] of [["division", S.C_DIV], ["last_division", S.C_LASTDIV], ["reserve_division", S.C_RESDIV]]) {
                let v = null;
                if ((row[col + "_id"] ?? "") !== "")
                    v = toInt(row[col + "_id"], col + "_id");
                else if ((row[col] ?? "") !== "") {
                    const x = db.compId.get((0, binary_1.norm)(row[col]));
                    if (x === undefined)
                        throw new binary_1.CMError(`${col} "${row[col]}" not found`);
                    v = x;
                }
                if (v === null)
                    continue;
                const old = db.cbuf.readInt32LE(base + off);
                if (v !== old) {
                    if (!((v >= 0 && v < db.comps.length) || (col !== "division" && v < 0)))
                        throw new binary_1.CMError(`${col} id ${v} does not exist`);
                    ch.push(setChange(col + "_id", old, v, "i", cb, base + off));
                }
            }
            if ((row.reputation ?? "") !== "") {
                const r = toInt(row.reputation, "reputation");
                if (r < 0 || r > 20)
                    throw new binary_1.CMError(`reputation=${r} out of range (0..20)`);
                const old = db.cbuf.readInt16LE(base + S.C_REP);
                if (r !== Math.trunc(old / 500))
                    ch.push({ name: "reputation", old: Math.trunc(old / 500), new: r, apply: () => db.cbuf.writeInt16LE(r * 500, base + S.C_REP) });
            }
            if (ch.length)
                plan.clubEdits.push({ row: n, id: cid, ch });
        }
        catch (e) {
            if (e instanceof binary_1.CMError) {
                plan.errors.push(`row ${n}: ${e.message}`);
                plan.rowErrors.set(n, [{ msg: e.message, skipped: false }]);
            }
            else
                throw e;
        }
    });
    return plan;
}
// ---- applying --------------------------------------------------------------------------
/** gives existing players a (default) non-player record; done once for all of them, before the plan reads any offsets */
function attachNonPlayers(db, sids) {
    const recs = sids.map((_s, k) => defaultNonPlayer(db.nNp + k));
    const old = db.sbuf, at = db.plOff;
    db.sbuf = Buffer.concat([old.subarray(0, at), ...recs, old.subarray(at)]);
    sids.forEach((sid, k) => db.sbuf.writeInt32LE(db.nNp + k, db.so(sid) + db.L.np_ptr));
    db.nNp += sids.length;
    db.dirty.add("staff.dat");
    db.resetMembers();
}
function createPeople(db, plan) {
    const ids = [];
    const stNew = [], plNew = [], npNew = [], pfNew = [];
    let ci = 0;
    db.reserveNames(plan.creates.flatMap(({ spec: p }) => [
        ...(p.first && p.second ? [{ kind: "first", text: p.first, nation: p.nation1 }, { kind: "second", text: p.second, nation: p.nation1 }] : []),
        { kind: "common", text: p.common, nation: p.nation1 }
    ]));
    for (const { spec } of plan.creates) {
        if (ci++ % 2000 === 0)
            (0, progress_1.progress)("apply", ci - 1, plan.creates.length);
        const sid = db.nStaff + stNew.length, pfIdx = db.nPf + pfNew.length;
        const isPl = spec.person === "player";
        const plIdx = db.nPl + plNew.length, npIdx = db.nNp + npNew.length;
        const plusNp = isPl && spec.job >= 1 && spec.job <= 17 && spec.job !== S.JOB_PLAYER; // player with a staff job: staff data too
        const st = defaultStaff(db, sid, spec, { pl: isPl ? plIdx : -1, np: isPl && !plusNp ? -1 : npIdx, pf: pfIdx });
        const hasFull = !!(spec.first && spec.second);
        st.writeInt32LE(hasFull ? db.getName("first", spec.first, spec.nation1) : -1, S.S_FIRST);
        st.writeInt32LE(hasFull ? db.getName("second", spec.second, spec.nation1) : -1, S.S_SECOND);
        st.writeInt32LE(spec.common ? db.getName("common", spec.common, spec.nation1) : -1, S.S_COMMON);
        const rec = isPl ? defaultPlayer(plIdx) : defaultNonPlayer(npIdx);
        for (const c of numChanges(spec.row, S.STAFF_FIELDS, () => st, 0))
            c.apply();
        for (const c of numChanges(spec.row, isPl ? S.PLAYER_FIELDS : S.NONPLAYER_FIELDS, () => rec, 0))
            c.apply();
        db.bumpNation(spec.nation1, 1);
        stNew.push(st);
        if (db.layout === "v2")
            pfNew.push(defaultPref(pfIdx));
        (isPl ? plNew : npNew).push(rec);
        if (plusNp)
            npNew.push(defaultNonPlayer(npIdx));
        ids.push(sid);
    }
    const old = db.sbuf;
    db.sbuf = Buffer.concat([old.subarray(0, db.npOff), ...stNew, old.subarray(db.npOff, db.plOff), ...npNew,
        old.subarray(db.plOff, db.pfOff), ...plNew, old.subarray(db.pfOff), ...pfNew]);
    db.nStaff += stNew.length;
    db.nNp += npNew.length;
    db.nPl += plNew.length;
    db.nPf += pfNew.length;
    for (const kind of ["first", "second", "common"])
        if (db.dirty.has(S.NAME_FILE[kind]) && db.byTid.has(S.T_NAME[kind]))
            db.setIndex(S.T_NAME[kind], db.names[kind].length / S.NAME_SIZE);
    db.resetMembers();
    return ids;
}
function applyPlan(db, plan) {
    const namesBefore = { first: db.names.first.length, second: db.names.second.length, common: db.names.common.length };
    for (const { ch } of plan.changes)
        for (const c of ch) {
            if (c.name === "nation1_id") {
                db.bumpNation(c.old, -1);
                db.bumpNation(c.new, 1);
            }
            c.apply();
        }
    for (const kind of ["first", "second", "common"])
        if (db.names[kind].length !== namesBefore[kind] && db.byTid.has(S.T_NAME[kind]))
            db.setIndex(S.T_NAME[kind], db.names[kind].length / S.NAME_SIZE);
    for (const { ch } of plan.clubEdits)
        for (const c of ch)
            c.apply();
    if (plan.clubEdits.length)
        db.dirty.add("club.dat");
    const ids = plan.creates.length ? createPeople(db, plan) : [];
    db.resetMembers();
    const mem = db.members();
    const touched = [...plan.touched].sort((a, b) => a - b);
    touched.forEach((cid, i) => { if (i % 200 === 0)
        (0, progress_1.progress)("roster", i, touched.length); db.updateRoster(cid, mem.get(cid) ?? []); });
    return ids;
}
