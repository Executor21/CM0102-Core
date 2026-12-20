"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NATURAL = exports.POSITION_FIELDS = void 0;
exports.shortPosition = shortPosition;
exports.fullPosition = fullPosition;
exports.positionRatingsOf = positionRatingsOf;
exports.POSITION_FIELDS = [
    "goalkeeper", "sweeper", "defender", "defensive_midfielder", "midfielder", "attacking_midfielder", "attacker", "wing_back",
    "right_side", "left_side", "centre", "free_role",
];
/** a rating of 15 or more: the player can play there */
exports.NATURAL = 15;
function parts(p, long) {
    const ok = (v) => v >= exports.NATURAL;
    const out = [];
    if (ok(p.goalkeeper))
        out.push(long ? "Goalkeeper" : "GK");
    if (ok(p.sweeper))
        out.push(long ? "Sweeper" : "SW");
    if (ok(p.defender))
        out.push(long ? "Defender" : "D");
    if (ok(p.defensive_midfielder))
        out.push(long ? "Defensive Midfielder" : "DM");
    if (ok(p.midfielder) && !ok(p.defensive_midfielder) && !ok(p.attacking_midfielder))
        out.push(long ? "Midfielder" : "M");
    const amRule = !ok(p.defensive_midfielder) && (!ok(p.attacker) || ok(p.midfielder));
    if ((ok(p.attacking_midfielder) && amRule) || (ok(p.wing_back) && amRule))
        out.push(long ? "Attacking Midfielder" : "AM");
    if (ok(p.attacker)) {
        const fwd = ok(p.attacking_midfielder) || ok(p.left_side) || ok(p.right_side) || ok(p.free_role);
        out.push(fwd ? (long ? "Forward" : "F") : (long ? "Striker" : "S"));
    }
    return out;
}
/** "GK", "D/DM RC", "AM/F LC" */
function shortPosition(p) {
    let r = parts(p, false).join("/");
    if (p.goalkeeper < exports.NATURAL) {
        let sides = "";
        if (p.right_side >= exports.NATURAL)
            sides += "R";
        if (p.left_side >= exports.NATURAL)
            sides += "L";
        if (p.centre >= exports.NATURAL)
            sides += "C";
        r = `${r} ${sides}`;
    }
    return r;
}
/** "Goalkeeper", "Defender/Defensive Midfielder (Right/Central)" */
function fullPosition(p) {
    let r = parts(p, true).join("/");
    if (p.goalkeeper < exports.NATURAL) {
        const s = [];
        if (p.right_side >= exports.NATURAL)
            s.push("Right");
        if (p.left_side >= exports.NATURAL)
            s.push("Left");
        if (p.centre >= exports.NATURAL)
            s.push("Central");
        r += ` (${s.join("/")})`;
    }
    return r;
}
/** The position ratings of a row of a player table */
function positionRatingsOf(get) {
    const o = {};
    for (const f of exports.POSITION_FIELDS)
        o[f] = get(f);
    return o;
}
