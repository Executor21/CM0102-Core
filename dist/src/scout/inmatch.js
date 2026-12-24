/*
 * In-match attributes (CM Scout 4.2).
 *
 * The 1-20 numbers the game shows are for the screen only: the match engine works from the stored attribute bytes
 * (relative to the player's current ability for 18 of them) through other formulas. This is the model of the
 * "in-match" values of agevak's TrueCMScout (github.com/agevak/CM0102, CM0102Core/Model/PlayerAttribute.cs, built from
 * benchmark runs of the game and read from the game's code), written again here for CM Scout:
 *
 *   ability  a = trunc(CurrentAbility / 2) + 80
 *   base     v = (2 * raw + a) / 10                         (the 18 ability dependent attributes; raw = stored byte)
 *   then a per attribute rule (below), and never below 0.
 *   An attribute that does not depend on the ability starts from the number the game shows.
 *
 * Only a saved game holds the stored bytes. A database holds the shown 1-20 values (the game makes the stored bytes at
 * a new game), so there the in-match values are not known and CM Scout leaves them out.
 */
'use strict';
// the 18 stored bytes of p.raw are in the order of the library's relative fields; the app gives that list (its own
// names for the fields) with setRelative() before it asks for a value
let RELATIVE = [];
/** The app's names of the relative fields, in the order of the stored bytes (p.raw) */
function setRelative(list) { RELATIVE = list; }
/** A value above `threshold` gains the excess to the power of `power` (only for a player with a > 150) */
const bonus = (on, v, threshold, power) => (on && v > threshold ? threshold + Math.pow(v - threshold, power) : v);
/** Attributes that depend on the ability: [CM Scout field, label] in the order of the stored bytes (core RELATIVE) */
const DEPENDENT = ['Anticipation', 'Crossing', 'Decisions', 'Dribbling', 'Finishing', 'Handling', 'Heading', 'LongShots',
    'Marking', 'Movement', 'OneOnOnes', 'Passing', 'Penalties', 'Positioning', 'Reflexes', 'Tackling', 'ThrowIns', 'Vision'];
/** [field, label, shape] of every attribute whose in-match value is not the shown number */
const LABELS = {
    Acceleration: 'Acceleration', Aggression: 'Aggression', Agility: 'Agility', Anticipation: 'Anticipation', Balance: 'Balance',
    Bravery: 'Bravery', Corners: 'Corners', Crossing: 'Crossing', Decisions: 'Decisions', Dribbling: 'Dribbling',
    Finishing: 'Finishing', FreeKicks: 'Set Pieces', Handling: 'Handling', Heading: 'Heading', LongShots: 'Long Shots',
    Marking: 'Marking', Movement: 'Off The Ball', OneOnOnes: 'One On Ones', PlayerPace: 'Pace', Passing: 'Passing',
    Penalties: 'Penalties', Positioning: 'Positioning', Reflexes: 'Reflexes', Stamina: 'Stamina', Strength: 'Strength',
    Tackling: 'Tackling', ThrowIns: 'Throw Ins', Vision: 'Creativity',
};
/**
 * In-match value of an ability dependent attribute.
 * @param {string} f CM Scout field name
 * @param {number} raw the stored (relative) byte
 * @param {number} ca current ability
 * @param {{age?:number, defensiveMidfielder?:number}} [ctx]
 */
function dependent(f, raw, ca, ctx = {}) {
    const a = Math.trunc(ca / 2) + 80;
    const hi = a > 150;
    let r = raw;
    if (f === 'Movement') {
        if (ctx.age > 36)
            r = raw * 0.75;
        else if (ctx.defensiveMidfielder === 20)
            r = raw * 0.85;
    }
    else if (f === 'Vision' && raw > 10) {
        if (ca < 80)
            r = 10 + (raw - 10) * 0.75;
        else if (ca < 125)
            r = 10 + (raw - 10) * 0.85;
    }
    let v = (2 * r + a) * 0.1;
    switch (f) {
        case 'Anticipation':
            v = Math.max(0, v + 0.23) / 2 + 5;
            break;
        case 'Crossing':
        case 'Finishing':
            v = bonus(hi, v, 16, 1.25);
            break;
        case 'Heading':
            v = bonus(hi, v, 18, 1.2);
            break;
        case 'Marking':
        case 'Positioning':
            v = bonus(hi, v, 16, 1.2);
            break;
        case 'Movement':
            v = (v + 0.13) * 0.65 + 7;
            break;
        case 'Passing':
            v = bonus(hi, v, 18, 1.25);
            break;
        case 'Vision':
            v = bonus(hi, v, 17, 1.2);
            break;
        default: break;
    }
    return Math.max(0, v);
}
/** In-match value of an attribute that does not depend on the ability, from the number the game shows */
function independent(f, shown) {
    let v = shown;
    switch (f) {
        case 'Acceleration':
        case 'PlayerPace':
            v = bonus(true, shown * 2 / 3 + 0.2, 12, 1.25);
            break;
        case 'Agility':
        case 'Balance':
        case 'Bravery':
        case 'Corners':
        case 'Strength':
            v = shown * 0.5 + 0.2;
            break;
        case 'Aggression':
            v = shown * 0.5;
            break;
        case 'FreeKicks':
            v = shown * 0.57 + 0.2;
            break;
        case 'Stamina':
            v = shown * 0.65 + 7.25;
            break;
        default: break;
    }
    return Math.max(0, v);
}
/** The attributes (CM Scout field names) that have an in-match value of their own, in the order of LABELS */
const FIELDS = Object.keys(LABELS);
const isDependent = new Set(DEPENDENT);
/**
 * In-match value of field `f` of a player record `p` (from a saved game), or null when it is not known (a database).
 * `age`: the player's age.
 */
function value(p, f, age) {
    if (isDependent.has(f)) {
        if (!p.raw)
            return null;
        const i = RELATIVE.indexOf(f);
        return dependent(f, p.raw[i], p.CurrentAbility, { age, defensiveMidfielder: p.DefensiveMidfielder });
    }
    return independent(f, p[f]);
}
/** One decimal, the way the columns show it */
const fmt = (v) => (v === null || v === undefined ? '-' : v.toFixed(1));
module.exports = { FIELDS, LABELS, DEPENDENT, dependent, independent, value, fmt, setRelative };
