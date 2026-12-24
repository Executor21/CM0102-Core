/* Port of ScoutRatingUnit.pas - the weights come from scoutWeights.js (generated from the Delphi source). */
'use strict';
const W = require('./scoutWeights');
// Terms that live on the staff record rather than the player record
const STAFF_FIELDS = new Set(['Adaptability', 'Ambition', 'Determination', 'Loyality', 'Pressure',
    'Professionalism', 'Sportsmanship', 'Temperament']);
function rate(staff, key) {
    const def = W[key];
    const p = staff.Player;
    let sum = 0;
    for (const t of def.terms) {
        let v;
        if (t.f === 'CurrentAbility')
            v = p.CurrentAbility;
        else
            v = STAFF_FIELDS.has(t.f) ? staff[t.f] : p[t.f];
        sum += ((t.inv ? 21 - v : v) / t.den) * t.w;
    }
    return (sum / def.total) * 100;
}
function scoutPlayer(staff) {
    const p = staff.Player;
    p.GKScout = rate(staff, 'GK');
    p.DScout = rate(staff, 'D');
    p.DMScout = rate(staff, 'DM');
    p.MScout = rate(staff, 'M');
    p.AMScout = rate(staff, 'AM');
    p.WScout = rate(staff, 'W');
    p.AScout = rate(staff, 'A');
    p.scouted = true;
}
/** Returns {value, label} where label is G/D/DM/M/AM/W/A or ? */
function bestRating(staff) {
    const p = staff.Player;
    if (!p.scouted)
        scoutPlayer(staff);
    let value = 0, label = '?';
    const consider = (cond, v, l) => { if (cond && v > value) {
        value = v;
        label = l;
    } };
    consider(p.Goalkeeper >= 15, p.GKScout, 'G');
    consider(p.Defender >= 15 || p.Sweeper >= 15, p.DScout, 'D');
    consider(p.DefensiveMidfielder >= 15, p.DMScout, 'DM');
    consider(p.Midfielder >= 15, p.MScout, 'M');
    consider(p.AttackingMidfielder >= 15, p.AMScout, 'AM');
    consider((p.Midfielder >= 15 || p.AttackingMidfielder >= 15 || p.WingBack >= 15) && (p.LeftSide >= 15 || p.RightSide >= 15), p.WScout, 'W');
    consider(p.Attacker >= 15, p.AScout, 'A');
    return { value, label };
}
const scoutRatingDbl = (staff) => bestRating(staff).value;
let decimalSeparator = null;
function getDecimalSeparator() {
    if (decimalSeparator === null) {
        try {
            decimalSeparator = new Intl.NumberFormat().format(1.5).charAt(1) || '.';
        }
        catch (e) {
            decimalSeparator = '.';
        }
    }
    return decimalSeparator;
}
function setDecimalSeparator(s) { decimalSeparator = s; }
const fixed2 = (v) => v.toFixed(2).replace('.', getDecimalSeparator());
function scoutRating(staff) {
    const { value, label } = bestRating(staff);
    return `${fixed2(value)} % (${label})`;
}
module.exports = { scoutPlayer, bestRating, scoutRatingDbl, scoutRating, fixed2, setDecimalSeparator };
