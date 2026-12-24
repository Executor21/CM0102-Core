"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isLeap = void 0;
exports.iso = iso;
exports.dateGet = dateGet;
exports.dayOfYear = dayOfYear;
exports.dateSet = dateSet;
exports.validParts = validParts;
exports.parseDate = parseDate;
const binary_1 = require("./binary");
const dates_1 = require("../calc/dates");
exports.isLeap = dates_1.isLeapYear;
function iso(y, m, d) {
    return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
/** Same logic as the Transfer Tool (Date::validate + Date::get). "" = no date. */
function dateGet(buf, off) {
    let day = buf.readInt16LE(off);
    const year = buf.readInt16LE(off + 2);
    let leap = buf.readInt32LE(off + 4);
    if (year <= 1900 || year > 9000)
        return "";
    if (leap < 0 || leap > 1)
        leap = 0;
    if (leap === 1 && !(0, exports.isLeap)(year)) {
        leap = 0;
        if (day > 58)
            day -= 1;
    }
    else if (leap === 0 && (0, exports.isLeap)(year)) {
        leap = 1;
        if (day > 58)
            day += 1;
    }
    day = Math.max(0, Math.min(day, leap ? 365 : 364));
    const r = (0, dates_1.cmDateToYmd)({ day, year, leap }); // the day is inside the year and the flag agrees with it: always a date
    return iso(r.year, r.month, r.day);
}
function dayOfYear(y, m, d) {
    return (0, dates_1.ymdToCmDate)(y, m, d).day;
}
function dateSet(buf, off, isoDate) {
    const [y, m, d] = isoDate.split("-").map(Number);
    buf.writeInt16LE(dayOfYear(y, m, d), off);
    buf.writeInt16LE(y, off + 2);
    buf.writeInt32LE((0, exports.isLeap)(y) ? 1 : 0, off + 4);
}
function validParts(y, m, d) {
    return y >= 100 && y <= 9999 && (0, dates_1.isValidYmd)(y, m, d); // (years below 100 never were dates here)
}
/** Accepts YYYY-MM-DD, DD.MM.YYYY, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YY. Returns ISO. */
function parseDate(input) {
    const s = String(input).trim();
    if (/^\d{5}(\.0+)?$/.test(s) && +s >= 10000 && +s <= 80000) {
        const dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86400000); // Excel serial date
        return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    }
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(s);
    let y, mo, d;
    if (m) {
        y = +m[1];
        mo = +m[2];
        d = +m[3];
    }
    else if ((m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s))) {
        d = +m[1];
        mo = +m[2];
        y = +m[3];
    }
    else if ((m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2})$/.exec(s))) {
        d = +m[1];
        mo = +m[2];
        y = +m[3];
        y += y >= 69 ? 1900 : 2000;
    }
    else
        throw new binary_1.CMError(`bad date "${s}" (use DD/MM/YYYY)`);
    if (!validParts(y, mo, d))
        throw new binary_1.CMError(`bad date "${s}" (that day does not exist)`);
    return iso(y, mo, d);
}
