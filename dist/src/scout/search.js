/* Port of TPlayerSearch (SearchUnit.pas). Every active criterion filters the candidate list (logical AND). */
'use strict';
const F = require('./cmfunctions');
const S = require('./scout');
const RR = require('./roleRating');
/** Attribute search fields: key, dialog label, record ('p' player / 's' staff), field, dialog tab/column */
const ATTRIBUTES = [
    // Attributes 1, left column
    ['Acceleration', 'Acceleration', 'p', 'Acceleration', 1], ['Adaptability', 'Adaptability', 's', 'Adaptability', 1],
    ['Aggression', 'Aggression', 'p', 'Aggression', 1], ['Agility', 'Agility', 'p', 'Agility', 1],
    ['Ambition', 'Ambition', 's', 'Ambition', 1], ['Anticipation', 'Anticipation', 'p', 'Anticipation', 1],
    ['Balance', 'Balance', 'p', 'Balance', 1], ['Bravery', 'Bravery', 'p', 'Bravery', 1],
    ['Consistency', 'Consistency', 'p', 'Consistency', 1], ['Corners', 'Corners', 'p', 'Corners', 1],
    ['Creativity', 'Creativity', 'p', 'Vision', 1], ['Crossing', 'Crossing', 'p', 'Crossing', 1],
    // Attributes 1, right column
    ['Decisions', 'Decisions', 'p', 'Decisions', 1], ['Determination', 'Determination', 's', 'Determination', 1],
    ['Dirtiness', 'Dirtiness', 'p', 'Dirtiness', 1], ['Dribbling', 'Dribbling', 'p', 'Dribbling', 1],
    ['Finishing', 'Finishing', 'p', 'Finishing', 1], ['Flair', 'Flair', 'p', 'Flair', 1],
    ['Handling', 'Handling', 'p', 'Handling', 1], ['Heading', 'Heading', 'p', 'Heading', 1],
    ['Influence', 'Influence', 'p', 'Leadership', 1], ['ImportantMatches', 'Important Matches', 'p', 'ImportantMatches', 1],
    ['InjuryProneness', 'Injury Proneness', 'p', 'InjuryProneness', 1], ['Jumping', 'Jumping', 'p', 'Jumping', 1],
    // Attributes 2, left column
    ['LongShots', 'Long Shots', 'p', 'LongShots', 2], ['Loyalty', 'Loyalty', 's', 'Loyality', 2],
    ['Marking', 'Marking', 'p', 'Marking', 2], ['NaturalFitness', 'Natural Fitness', 'p', 'NaturalFitness', 2],
    ['OffTheBall', 'Off The Ball', 'p', 'Movement', 2], ['OneOnOnes', 'One On Ones', 'p', 'OneOnOnes', 2],
    ['Pace', 'Pace', 'p', 'PlayerPace', 2], ['Passing', 'Passing', 'p', 'Passing', 2],
    ['Penalties', 'Penalties', 'p', 'Penalties', 2], ['Positioning', 'Positioning', 'p', 'Positioning', 2],
    ['Pressure', 'Pressure', 's', 'Pressure', 2], ['Professionalism', 'Professionalism', 's', 'Professionalism', 2],
    // Attributes 2, right column
    ['Reflexes', 'Reflexes', 'p', 'Reflexes', 2], ['SetPieces', 'Set Pieces', 'p', 'FreeKicks', 2],
    ['Sportsmanship', 'Sportsmanship', 's', 'Sportsmanship', 2], ['Stamina', 'Stamina', 'p', 'Stamina', 2],
    ['Strength', 'Strength', 'p', 'Strength', 2], ['Tackling', 'Tackling', 'p', 'Tackling', 2],
    ['Teamwork', 'Teamwork', 'p', 'Teamwork', 2], ['Technique', 'Technique', 'p', 'Technique', 2],
    ['Temperament', 'Temperament', 's', 'Temperament', 2], ['ThrowIns', 'Throw Ins', 'p', 'ThrowIns', 2],
    ['Versatility', 'Versatility', 'p', 'Versatility', 2], ['WorkRate', 'Work Rate', 'p', 'WorkRate', 2],
];
const CONTRACT_OPTIONS = ['Free Transfer', 'Expired', 'Expiring', 'Unprotected'];
const TRANSFER_STATUS_OPTIONS = ['Transfer Listed By Club', 'Transfer Listed By Request', 'Listed For Loan'];
const SQUAD_STATUS_OPTIONS = F.SQUAD_SHORT;
const CONTRACT_TYPE_OPTIONS = ['Part Time Monthly Contract', 'Part Time Contract', 'Part Time Trial Contract',
    'Part Time Loan Contract', 'Full Time Monthly Contract', 'Full Time Contract', 'Full Time Trial Contract',
    'Full Time Loan Contract'];
function defaultCriteria() {
    const attrs = {};
    for (const a of ATTRIBUTES)
        attrs[a[0]] = [0, 20];
    return {
        name: '', age: [0, 0], nation: -1, euNational: false, based: -1, division: -1,
        pos: { goalkeeper: false, defender: false, midfielder: false, attacker: false, sweeper: false,
            defensiveMidfielder: false, attackingMidfielder: false, wingBack: false, freeRole: false,
            leftSide: false, central: false, rightSide: false },
        ability: [0, 200], potential: [0, 200], negativePotential: { minus2: false, minus1: false }, scoutRating: [0, 100], bestRole: [0, 100], roles: RR.ROLES.map(() => [0, 100]),
        homeRep: [0, 10000], currentRep: [0, 10000], worldRep: [0, 10000], clubRep: [0, 10000],
        contract: -1, bosman: false, notTransferArranged: false,
        nonPromotion: { on: false, active: false }, relegation: { on: false, active: false },
        nonPlaying: { on: false, active: false }, minimumFee: false, releaseFee: [0, 0],
        transferStatus: -1, squadStatus: -1, contractType: -1, value: [0, 0], wage: [0, 0], attrs,
    };
}
const POS_FIELDS = { goalkeeper: 'Goalkeeper', defender: 'Defender', midfielder: 'Midfielder', attacker: 'Attacker',
    sweeper: 'Sweeper', defensiveMidfielder: 'DefensiveMidfielder', attackingMidfielder: 'AttackingMidfielder',
    wingBack: 'WingBack', freeRole: 'FreeRole', leftSide: 'LeftSide', central: 'Central', rightSide: 'RightSide' };
/**
 * Builds the list of predicates for the active criteria.
 * Behaviour notes (vs. the Delphi original): a maximum of 0 on Age / Release Fee / Value / Wage means "no upper limit"
 * (the original removed every player when only a minimum was entered).
 */
function buildPredicates(c, db) {
    const preds = [];
    const gd = db.gameDate;
    const nations = db.nations, divisions = db.divisions;
    const upper = (max) => (max > 0 ? max : Infinity);
    if (c.name) {
        const needle = c.name.toLowerCase();
        preds.push((s) => (s.CommonName && s.CommonName.Name.toLowerCase().includes(needle)) ||
            (s.FirstName && s.SecondName && `${s.FirstName.Name} ${s.SecondName.Name}`.toLowerCase().includes(needle)));
    }
    if (c.age[0] > 0 || c.age[1] > 0) {
        const [mn, mx] = [c.age[0], upper(c.age[1])];
        preds.push((s) => { const a = F.cmAge(gd, s.DateOfBirth); return a >= mn && a <= mx; });
    }
    if (c.nation > -1) {
        const n = nations[c.nation];
        preds.push((s) => s.Nation === n || s.SecondNation === n);
    }
    if (c.euNational)
        preds.push((s) => (s.Nation && s.Nation.GroupMembership === 2) || (s.SecondNation && s.SecondNation.GroupMembership === 2));
    if (c.based > -1) {
        const n = nations[c.based];
        preds.push((s) => (s.ClubJob === null ? (s.Nation === n || s.SecondNation === n) : s.ClubJob.Nation === n));
    }
    if (c.division > -1) {
        const d = divisions[c.division];
        preds.push((s) => s.ClubJob !== null && s.ClubJob.Division === d);
    }
    for (const [k, field] of Object.entries(POS_FIELDS))
        if (c.pos[k])
            preds.push((s) => s.Player[field] >= 15);
    const range = (arr, defMin, defMax, get) => {
        if (arr[0] > defMin || arr[1] < defMax)
            preds.push((s) => { const v = get(s); return v >= arr[0] && v <= arr[1]; });
    };
    range(c.ability, 0, 200, (s) => s.Player.CurrentAbility);
    // Only a database holds the random potentials -1 and -2: a new game gives every player a real number, so a save has none.
    // Ticked ones are found alone, or next to the players of the Potential Ability range when that range was changed too.
    const np = (db.kind === 'database' && c.negativePotential) || {};
    const negative = [np.minus2 && -2, np.minus1 && -1].filter(Boolean);
    if (negative.length) {
        const [mn, mx] = c.potential, ranged = mn > 0 || mx < 200;
        preds.push((s) => { const v = s.Player.PotentialAbility; return negative.includes(v) || (ranged && v >= mn && v <= mx); });
    }
    else
        range(c.potential, 0, 200, (s) => s.Player.PotentialAbility);
    range(c.scoutRating, 0, 100, (s) => S.scoutRatingDbl(s));
    range(c.bestRole || [0, 100], 0, 100, (s) => Math.floor(RR.bestValue(s)));
    RR.ROLES.forEach((_, i) => range((c.roles && c.roles[i]) || [0, 100], 0, 100, (s) => Math.floor(RR.compute(s).ratings[i])));
    range(c.homeRep, 0, 10000, (s) => s.Player.HomeReputation);
    range(c.currentRep, 0, 10000, (s) => s.Player.CurrentReputation);
    range(c.worldRep, 0, 10000, (s) => s.Player.WorldReputation);
    if (c.clubRep[0] > 0 || c.clubRep[1] < 10000)
        preds.push((s) => s.ClubJob !== null && s.ClubJob.Reputation >= c.clubRep[0] && s.ClubJob.Reputation <= c.clubRep[1]);
    if (c.contract > -1) {
        switch (c.contract) {
            case 0:
                preds.push((s) => s.ClubJob === null);
                break;
            case 1:
                preds.push((s) => {
                    const k = s.Contract;
                    if (!k)
                        return false;
                    if (k.ContractExpires.year > gd.year)
                        return false;
                    return !(k.ContractExpires.year === gd.year && k.ContractExpires.day > gd.day);
                });
                break;
            case 2:
                preds.push((s) => {
                    const k = s.Contract;
                    if (!k)
                        return false;
                    if (k.ContractExpires.year > gd.year + 1)
                        return false;
                    return !(k.ContractExpires.year === gd.year + 1 && k.ContractExpires.day > gd.day);
                });
                break;
            case 3:
                preds.push((s) => {
                    const k = s.Contract;
                    if (!k)
                        return false;
                    if (k.DateStarted.year < 2001)
                        return false;
                    if (k.DateStarted.year === 2001 && k.DateStarted.day < 244)
                        return false;
                    const years = F.cmAge(k.DateStarted, s.DateOfBirth) >= 28 ? 2 : 3;
                    if (k.DateStarted.year + years > gd.year)
                        return false;
                    return !(k.DateStarted.year + years === gd.year && k.DateStarted.day > gd.day);
                });
                break;
            default: break;
        }
    }
    if (c.bosman)
        preds.push((s) => s.Contract !== null && s.Contract.LeavingOnBosman);
    if (c.notTransferArranged)
        preds.push((s) => s.Contract !== null && s.Contract.TransferArrangedFor === null);
    const clause = (opt, field) => {
        if (!opt.on)
            return;
        preds.push((s) => s.Contract !== null && (opt.active ? s.Contract[field] === 2 : s.Contract[field] >= 1));
    };
    clause(c.nonPromotion, 'NonPromotionRC');
    clause(c.relegation, 'RelegationRC');
    clause(c.nonPlaying, 'NonPlayingRC');
    if (c.minimumFee)
        preds.push((s) => s.Contract !== null && s.Contract.MinimumFeeRC >= 1);
    if (c.releaseFee[0] > 0 || c.releaseFee[1] > 0) {
        const [mn, mx] = [c.releaseFee[0], upper(c.releaseFee[1])];
        preds.push((s) => s.Contract !== null && s.Contract.ReleaseFee >= mn && s.Contract.ReleaseFee <= mx);
    }
    if (c.transferStatus > -1)
        preds.push((s) => s.Contract !== null && F.transferStatusIndex(s.Contract.TransferStatus) === c.transferStatus);
    if (c.squadStatus > -1)
        preds.push((s) => s.Contract !== null && F.squadStatusIndex(s.Contract.SquadStatus) === c.squadStatus);
    if (c.contractType > -1) {
        const allowed = [[0x81, 0xC1], [0x82, 0xC2], [0x85, 0xC5], [0x86, 0x87, 0xC6, 0xC7],
            [0x01, 0x41], [0x02, 0x42], [0x05, 0x45], [0x06, 0x07, 0x46, 0x47]][c.contractType];
        preds.push((s) => s.Contract !== null && allowed.includes(s.Contract.ContractType));
    }
    if (c.value[0] > 0 || c.value[1] > 0) {
        const [mn, mx] = [c.value[0], upper(c.value[1])];
        preds.push((s) => s.Value >= mn && s.Value <= mx);
    }
    if (c.wage[0] > 0 || c.wage[1] > 0) {
        const [mn, mx] = [c.wage[0], upper(c.wage[1])];
        preds.push((s) => s.Contract !== null && s.Contract.Wage >= mn && s.Contract.Wage <= mx);
    }
    for (const [key, , rec, field] of ATTRIBUTES) {
        const [mn, mx] = c.attrs[key];
        if (mn > 0 || mx < 20)
            preds.push(rec === 'p' ? (s) => s.Player[field] >= mn && s.Player[field] <= mx : (s) => s[field] >= mn && s[field] <= mx);
    }
    return preds;
}
/** Runs the search. `onProgress(pct)` is optional. Returns an array of staff records. */
async function searchPlayers(db, criteria, { onStatus, onProgress, yieldUI } = {}) {
    const preds = buildPredicates(criteria, db);
    const tick = () => new Promise((r) => setTimeout(r, 0));
    if (onStatus)
        onStatus('Checking Players');
    const out = [];
    const total = db.staff.length;
    for (let i = 0; i < total; i++) {
        const s = db.staff[i];
        if (s.Player === null)
            continue;
        let ok = true;
        for (let p = 0; p < preds.length; p++)
            if (!preds[p](s)) {
                ok = false;
                break;
            }
        if (ok)
            out.push(s);
        if (i % 4000 === 0) {
            if (onProgress)
                onProgress(Math.trunc(((i + 1) / total) * 100));
            if (yieldUI)
                await tick();
        }
    }
    if (onProgress)
        onProgress(100);
    return out;
}
module.exports = { ATTRIBUTES, CONTRACT_OPTIONS, TRANSFER_STATUS_OPTIONS, SQUAD_STATUS_OPTIONS, CONTRACT_TYPE_OPTIONS,
    defaultCriteria, buildPredicates, searchPlayers };
