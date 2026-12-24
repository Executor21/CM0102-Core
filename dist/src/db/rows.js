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
exports.staffRow = staffRow;
exports.clubRow = clubRow;
exports.columnsFor = columnsFor;
exports.buildRows = buildRows;
const binary_1 = require("./binary");
const dates_1 = require("./dates");
const S = __importStar(require("./schema"));
function staffRow(db, sid, kind) {
    const o = db.so(sid), b = db.sbuf;
    const n1 = b.readInt32LE(o + S.S_NATION1), n2 = b.readInt32LE(o + S.S_NATION2), cl = b.readInt32LE(o + S.S_CLUB);
    const job = b.readInt8(o + S.S_JOB_CLUB);
    const row = {
        staff_id: sid,
        first_name: db.nameText("first", b.readInt32LE(o + S.S_FIRST)),
        second_name: db.nameText("second", b.readInt32LE(o + S.S_SECOND)),
        common_name: db.nameText("common", b.readInt32LE(o + S.S_COMMON)),
        dob: (0, dates_1.dateGet)(b, o + S.S_DOB), year_of_birth: b.readInt16LE(o + S.S_YOB),
        nation1: db.nationName(n1), nation1_id: n1, nation2: db.nationName(n2), nation2_id: n2,
        club: db.clubName(cl), club_id: cl, club_job: job, club_job_name: S.JOB_NAMES[job] ?? "",
        contract_start: (0, dates_1.dateGet)(b, o + S.S_JOINED), contract_end: (0, dates_1.dateGet)(b, o + S.S_EXPIRY),
    };
    for (const f of S.STAFF_FIELDS)
        row[f.name] = (0, binary_1.getK)(f.kind, b, o + f.off);
    if (kind === "players") {
        const po = db.po(sid);
        for (const f of S.PLAYER_FIELDS)
            row[f.name] = (0, binary_1.getK)(f.kind, b, po + f.off);
    }
    else if (kind === "nonplayers") {
        const no = db.nOff(sid);
        for (const f of S.NONPLAYER_FIELDS)
            row[f.name] = (0, binary_1.getK)(f.kind, b, no + f.off);
    }
    else {
        row.is_player = db.po(sid) >= 0 ? 1 : 0;
        row.is_nonplayer = db.hasNp(sid) ? 1 : 0;
    }
    return row;
}
function clubRow(db, cid) {
    const b = db.cbuf, o = cid * S.CLUB_SIZE;
    const nat = b.readInt32LE(o + S.C_NATION), div = b.readInt32LE(o + S.C_DIV), ld = b.readInt32LE(o + S.C_LASTDIV), rd = b.readInt32LE(o + S.C_RESDIV);
    const row = {
        club_id: cid, long_name: db.clubNames[cid], short_name: db.clubShort[cid],
        nation: db.nationName(nat), nation_id: nat, division: db.compName(div), division_id: div,
        last_division: db.compName(ld), last_division_id: ld, reserve_division: db.compName(rd), reserve_division_id: rd,
        reputation: Math.trunc(b.readInt16LE(o + S.C_REP) / 500),
    };
    for (const f of S.CLUB_FIELDS)
        row[f.name] = (0, binary_1.getK)(f.kind, b, o + f.off);
    return row;
}
function columnsFor(kind) {
    switch (kind) {
        case "players": return S.PLAYER_COLS;
        case "nonplayers": return S.NONPLAYER_COLS;
        case "staff": return S.ALL_STAFF_COLS;
        case "clubs": return S.CLUB_COLS;
        case "nations": return ["nation_id", "name"];
        default: return ["comp_id", "name"];
    }
}
function buildRows(db, kind) {
    const rows = [];
    switch (kind) {
        case "players":
            for (let s = 0; s < db.nStaff; s++)
                if (db.po(s) >= 0)
                    rows.push(staffRow(db, s, "players"));
            break;
        case "nonplayers":
            for (let s = 0; s < db.nStaff; s++)
                if (db.hasNp(s))
                    rows.push(staffRow(db, s, "nonplayers"));
            break;
        case "staff":
            for (let s = 0; s < db.nStaff; s++)
                rows.push(staffRow(db, s, "staff"));
            break;
        case "clubs":
            for (let c = 0; c < db.nDom; c++)
                rows.push(clubRow(db, c));
            break;
        case "nations":
            db.nations.forEach((n, i) => rows.push({ nation_id: i, name: n }));
            break;
        case "competitions":
            db.comps.forEach((n, i) => rows.push({ comp_id: i, name: n }));
            break;
    }
    return rows;
}
