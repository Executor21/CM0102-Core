/* Port of CMFunctions.pas */
'use strict';
const DELPHI_EPOCH = Date.UTC(1899, 11, 30); // TDateTime 0
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/**
 * "D.M.YYYY". The month table follows the record's own leap flag, as the game's does. (The Delphi original used the table of 1900 for every
 * year, so January and February of a leap year came out a day early.) A day outside the year counts on, as in the original.
 */
function cmDateToString(d) {
    const leap = d.leap === 1;
    if (d.day >= 0 && d.day < (leap ? 366 : 365)) {
        let day = d.day, m = 0;
        for (; m < 12; m++) {
            const n = MONTH_DAYS[m] + (m === 1 && leap ? 1 : 0);
            if (day < n)
                break;
            day -= n;
        }
        return `${day + 1}.${m + 1}.${d.year}`;
    }
    let days = 2 + d.day;
    if (d.leap === 1)
        days -= 1;
    const dt = new Date(DELPHI_EPOCH + days * 86400000);
    return `${dt.getUTCDate()}.${dt.getUTCMonth() + 1}.${d.year}`;
}
/** CMAge: Byte arithmetic like the original. */
function cmAge(today, born) {
    let r = (today.year - born.year) & 0xff;
    if (today.day < born.day)
        r = (r - 1) & 0xff;
    return r;
}
function shortPosition(p) {
    let r = '';
    const add = (s) => { r = r ? `${r}/${s}` : s; };
    if (p.Goalkeeper > 14)
        r = 'GK';
    if (p.Sweeper > 14)
        add('SW');
    if (p.Defender > 14)
        add('D');
    if (p.DefensiveMidfielder > 14)
        add('DM');
    if (p.Midfielder > 14 && p.DefensiveMidfielder <= 14 && p.AttackingMidfielder <= 14)
        add('M');
    if ((p.AttackingMidfielder > 14 && p.DefensiveMidfielder <= 14 && (p.Attacker <= 14 || (p.Attacker > 14 && p.Midfielder > 14))) ||
        (p.WingBack > 14 && p.DefensiveMidfielder <= 14 && (p.Attacker <= 14 || (p.Attacker > 14 && p.Midfielder > 14))))
        add('AM');
    if (p.Attacker > 14) {
        if (p.AttackingMidfielder > 14 || p.LeftSide > 14 || p.RightSide > 14 || p.FreeRole > 14)
            add('F');
        else
            add('S');
    }
    if (p.Goalkeeper < 15) {
        let sites = '';
        if (p.RightSide > 14)
            sites = 'R';
        if (p.LeftSide > 14)
            sites += 'L';
        if (p.Central > 14)
            sites += 'C';
        r = `${r} ${sites}`;
    }
    return r;
}
function fullPosition(p) {
    let r = '';
    const add = (s) => { r = r ? `${r}/${s}` : s; };
    if (p.Goalkeeper > 14)
        r = 'Goalkeeper';
    if (p.Sweeper > 14)
        add('Sweeper');
    if (p.Defender > 14)
        add('Defender');
    if (p.DefensiveMidfielder > 14)
        add('Defensive Midfielder');
    if (p.Midfielder > 14 && p.DefensiveMidfielder <= 14 && p.AttackingMidfielder <= 14)
        add('Midfielder');
    if ((p.AttackingMidfielder > 14 && p.DefensiveMidfielder <= 14 && (p.Attacker <= 14 || (p.Attacker > 14 && p.Midfielder > 14))) ||
        (p.WingBack > 14 && p.DefensiveMidfielder <= 14 && (p.Attacker <= 14 || (p.Attacker > 14 && p.Midfielder > 14))))
        add('Attacking Midfielder');
    if (p.Attacker > 14) {
        if (p.AttackingMidfielder > 14 || p.LeftSide > 14 || p.RightSide > 14 || p.FreeRole > 14)
            add('Forward');
        else
            add('Striker');
    }
    if (p.Goalkeeper < 15) {
        const sides = [];
        if (p.RightSide > 14)
            sides.push('Right');
        if (p.LeftSide > 14)
            sides.push('Left');
        if (p.Central > 14)
            sides.push('Central');
        r += ` (${sides.join('/')})`;
    }
    return r;
}
function contractTypeToStr(t) {
    const part = (t & 0x80) !== 0;
    const base = t & 0x3f;
    const prefix = part ? 'Part Time' : 'Full Time';
    if (base === 0)
        return 'Invalid';
    if (base === 1)
        return `${prefix} Monthly Contract`;
    if (base === 2)
        return `${prefix} Contract`;
    if (base === 3 || base === 4)
        return 'N/A';
    if (base === 5)
        return `${prefix} Trial Contract`;
    if (base === 6 || base === 7)
        return `${prefix} Loan Contract`;
    return `${prefix} Contract`;
}
function transferStatusToStr(s) {
    if ((s & 1) === 1)
        return 'Transfer listed by club';
    if ((s & 8) === 8)
        return 'Transfer listed by request';
    if ((s & 2) === 2)
        return 'Listed for loan';
    return 'Unknown';
}
const SQUAD_MASKS = [240, 224, 208, 192, 176, 160, 144, 128, 112];
const SQUAD_SHORT = ['Uncertain', 'Indispensable To The Club', 'Important First Team Player',
    'Used In A Squad Rotation System', 'Backup For The First Team', 'Hot Prospect For The Future',
    'Decent Young Player', 'Not Needed By The Club', 'On Trial'];
const SQUAD_LONG = ['Uncertain', 'This player is indispensable to the club', 'This player is important first team player',
    'This player is used in a squad rotation system', 'This player is backup for the first team',
    'This player is hot prospect for the future', 'This player is decent young player',
    'This player is not needed by the club', 'This player is on trial'];
/** Index (0..8) of the squad status, or -1 */
function squadStatusIndex(s) {
    for (let i = 0; i < SQUAD_MASKS.length; i++)
        if ((s & SQUAD_MASKS[i]) === 0)
            return i;
    return -1;
}
const squadStatusToStr = (s) => { const i = squadStatusIndex(s); return i < 0 ? '' : SQUAD_SHORT[i]; };
const squadStatusToLongStr = (s) => { const i = squadStatusIndex(s); return i < 0 ? '' : SQUAD_LONG[i]; };
/** Transfer status index (0 club, 1 request, 2 loan) or -1 */
function transferStatusIndex(s) {
    if ((s & 1) === 1)
        return 0;
    if ((s & 8) === 8)
        return 1;
    if ((s & 2) === 2)
        return 2;
    return -1;
}
module.exports = {
    cmDateToString, cmAge, shortPosition, fullPosition, contractTypeToStr, transferStatusToStr,
    squadStatusToStr, squadStatusToLongStr, squadStatusIndex, transferStatusIndex,
    SQUAD_SHORT,
};
