/* Role ratings - weighted attribute model (0-5 importance, 6 = critical attribute) with a critical limit.
 * Default weights are the factory settings of the role-rating model; users can edit them (Options > Role Rating Settings). */
'use strict';
// [key, name used in the windows, short name used in the list column]
const ROLES = [
    ['GK', 'Goalkeeper', 'Goalkeeper'], ['D', 'Defender', 'Defender'], ['WB', 'Wing Back', 'Wing Back'], ['DM', 'Def.Midfielder', 'D.Midfielder'], ['M', 'Midfielder', 'Midfielder'],
    ['W', 'Winger', 'Winger'], ['AM', 'Att.Midfielder', 'A.Midfielder'], ['F', 'Forward', 'Forward'], ['S', 'Striker', 'Striker'],
];
/** [label, field, onStaff] in the order used by the weight tables (48 attributes, then the two feet). */
const ATTRS = [["Adaptability", "Adaptability", 1], ["Ambition", "Ambition", 1], ["Determination", "Determination", 1], ["Loyalty", "Loyality", 1], ["Pressure", "Pressure", 1], ["Professionalism", "Professionalism", 1], ["Sportsmanship", "Sportsmanship", 1], ["Temperament", "Temperament", 1], ["Acceleration", "Acceleration", 0], ["Aggression", "Aggression", 0], ["Agility", "Agility", 0], ["Anticipation", "Anticipation", 0], ["Balance", "Balance", 0], ["Bravery", "Bravery", 0], ["Consistency", "Consistency", 0], ["Corners", "Corners", 0], ["Crossing", "Crossing", 0], ["Decisions", "Decisions", 0], ["Dirtiness", "Dirtiness", 0], ["Dribbling", "Dribbling", 0], ["Finishing", "Finishing", 0], ["Flair", "Flair", 0], ["Free Kicks", "FreeKicks", 0], ["Handling", "Handling", 0], ["Heading", "Heading", 0], ["Important Matches", "ImportantMatches", 0], ["Injury Proneness", "InjuryProneness", 0], ["Jumping", "Jumping", 0], ["Leadership", "Leadership", 0], ["Long Shots", "LongShots", 0], ["Marking", "Marking", 0], ["Movement", "Movement", 0], ["Natural Fitness", "NaturalFitness", 0], ["One on Ones", "OneOnOnes", 0], ["Pace", "PlayerPace", 0], ["Passing", "Passing", 0], ["Penalties", "Penalties", 0], ["Positioning", "Positioning", 0], ["Reflexes", "Reflexes", 0], ["Stamina", "Stamina", 0], ["Strength", "Strength", 0], ["Tackling", "Tackling", 0], ["Teamwork", "Teamwork", 0], ["Technique", "Technique", 0], ["Throw-Ins", "ThrowIns", 0], ["Versatility", "Versatility", 0], ["Vision", "Vision", 0], ["Work Rate", "WorkRate", 0]];
const DEFAULT_LIMIT = 12;
const DEFAULT_WEIGHTS = { "GK": [0, 3, 3, 0, 5, 1, 1, 1, 3, 0, 5, 5, 3, 4, 5, 0, 0, 5, 0, 0, 0, 0, 0, 6, 0, 0, 1, 5, 0, 0, 0, 0, 0, 5, 3, 1, 0, 6, 6, 0, 4, 1, 3, 0, 0, 0, 0, 0, 0, 0], "D": [0, 3, 3, 0, 5, 1, 1, 1, 4, 0, 4, 5, 5, 4, 5, 0, 1, 5, 0, 1, 1, 0, 0, 0, 5, 3, 1, 5, 0, 1, 6, 1, 2, 0, 4, 2, 0, 6, 0, 4, 5, 6, 5, 1, 0, 0, 1, 3, 3, 3], "WB": [0, 3, 3, 0, 3, 1, 1, 1, 6, 0, 5, 4, 3, 3, 4, 0, 4, 4, 0, 3, 1, 0, 0, 0, 3, 3, 1, 3, 0, 1, 4, 2, 2, 0, 6, 3, 0, 4, 0, 4, 4, 4, 4, 2, 0, 0, 3, 4, 1, 3], "DM": [0, 3, 3, 0, 4, 1, 1, 1, 4, 0, 4, 5, 5, 5, 5, 0, 3, 5, 0, 3, 3, 0, 0, 0, 4, 3, 1, 4, 0, 3, 6, 3, 3, 0, 4, 4, 0, 6, 0, 5, 5, 6, 5, 3, 0, 0, 4, 5, 3, 3], "M": [0, 3, 3, 0, 4, 1, 1, 1, 4, 0, 4, 5, 4, 3, 5, 0, 3, 5, 0, 3, 3, 3, 0, 0, 3, 3, 1, 3, 0, 4, 3, 4, 2, 0, 3, 6, 0, 4, 0, 5, 3, 4, 6, 5, 0, 0, 5, 6, 3, 3], "W": [0, 3, 3, 0, 3, 1, 1, 1, 6, 0, 4, 4, 4, 3, 4, 0, 6, 4, 0, 4, 4, 3, 0, 0, 3, 3, 1, 3, 0, 4, 3, 4, 2, 0, 6, 5, 0, 3, 0, 4, 3, 3, 5, 4, 0, 0, 5, 4, 3, 5], "AM": [0, 3, 3, 0, 4, 1, 1, 1, 4, 0, 5, 5, 4, 3, 5, 0, 3, 5, 0, 5, 4, 4, 0, 0, 3, 3, 1, 3, 0, 5, 3, 4, 1, 0, 4, 6, 0, 3, 0, 3, 3, 3, 5, 5, 0, 0, 6, 4, 4, 4], "F": [0, 3, 3, 0, 5, 1, 1, 1, 6, 0, 5, 4, 5, 4, 4, 0, 3, 4, 0, 5, 6, 5, 0, 0, 4, 3, 1, 4, 0, 4, 1, 5, 1, 0, 6, 4, 0, 1, 0, 3, 3, 1, 4, 5, 0, 0, 4, 3, 4, 4], "S": [0, 3, 3, 0, 5, 1, 1, 1, 4, 0, 4, 4, 5, 4, 4, 0, 3, 4, 0, 5, 6, 5, 0, 0, 6, 3, 1, 6, 0, 3, 1, 5, 1, 0, 4, 3, 0, 1, 0, 3, 4, 1, 3, 4, 0, 0, 3, 3, 4, 4] };
const clone = (o) => JSON.parse(JSON.stringify(o));
let cfg = { limit: DEFAULT_LIMIT, weights: clone(DEFAULT_WEIGHTS) };
let version = 1;
function normalize(s) {
    const out = { limit: DEFAULT_LIMIT, weights: clone(DEFAULT_WEIGHTS) };
    if (s && typeof s === 'object') {
        const l = parseInt(s.limit, 10);
        if (l >= 1 && l <= 20)
            out.limit = l;
        if (s.weights)
            for (const [k] of ROLES) {
                const w = s.weights[k];
                if (Array.isArray(w) && w.length === 50 && w.every((x) => Number.isInteger(x) && x >= 0 && x <= 6))
                    out.weights[k] = w.slice();
            }
    }
    return out;
}
function setSettings(s) { cfg = normalize(s); version++; }
function getSettings() { return clone(cfg); }
function defaults() { return { limit: DEFAULT_LIMIT, weights: clone(DEFAULT_WEIGHTS) }; }
const gv = (staff, a) => (a[2] ? staff[a[1]] : staff.Player[a[1]]);
function feetSwapped(p) {
    const right = p.RightSide >= 15, left = p.LeftSide >= 15;
    if (right && !left)
        return false;
    if (right && left)
        return p.LeftFoot > p.RightFoot;
    return true;
}
function eligibleRoles(p) {
    const P = [p.Goalkeeper, p.Sweeper, p.Defender, p.DefensiveMidfielder, p.Midfielder, p.AttackingMidfielder, p.Attacker, p.WingBack].map((v) => v > 14);
    const S = [p.RightSide, p.LeftSide, p.Central].map((v) => v > 14);
    return [
        P[0],
        (P[1] || P[2]) && S[2],
        P[7] || ((P[1] || P[2] || P[3]) && (S[0] || S[1])),
        (P[3] || P[4]) && S[2],
        P[4] && S[2],
        (P[4] || P[5]) && (S[0] || S[1]),
        (P[4] || P[5]) && S[2],
        P[6],
        P[6],
    ];
}
/** Returns {ratings:[one number 0-100 per role], eligible:[one bool per role], best:index or -1, bestValue} (cached per player and settings version). */
function compute(staff) {
    const p = staff.Player;
    if (p._rr && p._rrv === version)
        return p._rr;
    const vals = new Array(48);
    for (let i = 0; i < 48; i++)
        vals[i] = gv(staff, ATTRS[i]);
    vals[18] = 21 - vals[18]; // Dirtiness and Injury Proneness: lower is better
    vals[26] = 21 - vals[26];
    const L = p.LeftFoot, R = p.RightFoot;
    const swap = feetSwapped(p);
    const ratings = [];
    for (let r = 0; r < ROLES.length; r++) {
        const w = cfg.weights[ROLES[r][0]];
        let sum = 0, tw = 0, crit = 0, fail = 0;
        for (let i = 0; i < 48; i++) {
            const wi = w[i];
            sum += vals[i] * wi;
            tw += wi;
            if (wi === 6) {
                crit++;
                if (vals[i] < cfg.limit)
                    fail++;
            }
        }
        const fl = swap ? R : L, fr = swap ? L : R; // value paired with the Left / Right Foot weight
        sum += fl * w[48] + fr * w[49];
        tw += w[48] + w[49];
        if (w[48] === 6) {
            crit++;
            if (fl < cfg.limit)
                fail++;
        }
        if (w[49] === 6) {
            crit++;
            if (fr < cfg.limit)
                fail++;
        }
        let v = tw ? (sum / tw) * 0.05 : 0;
        if (crit)
            v *= ((crit - fail) / crit + 1) * 0.5;
        ratings.push(Math.floor(v * 10000 + 0.5) / 100);
    }
    const eligible = eligibleRoles(p);
    let best = -1, bestValue = 0;
    for (let r = 0; r < ROLES.length; r++)
        if (eligible[r] && (best < 0 || ratings[r] > bestValue)) {
            best = r;
            bestValue = ratings[r];
        }
    p._rr = { ratings, eligible, best, bestValue };
    p._rrv = version;
    return p._rr;
}
const bestValue = (staff) => compute(staff).bestValue;
let sep = '.';
const setDecimalSeparator = (s) => { sep = s; };
const fmt = (v) => v.toFixed(2).replace('.', sep);
function bestText(staff) {
    const c = compute(staff);
    return c.best < 0 ? '' : `${fmt(c.bestValue)} (${ROLES[c.best][2]})`;
}
module.exports = { ROLES, ATTRS, DEFAULT_LIMIT, DEFAULT_WEIGHTS, setSettings, getSettings, defaults, normalize, compute, bestValue, bestText, fmt, setDecimalSeparator, eligibleRoles };
