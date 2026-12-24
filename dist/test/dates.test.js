"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const src_1 = require("../src");
(0, node_test_1.default)("dates: day of the year with the record's leap flag", () => {
    strict_1.default.deepEqual((0, src_1.cmDateToYmd)({ day: 0, year: 2001, leap: 0 }), { year: 2001, month: 1, day: 1 });
    strict_1.default.deepEqual((0, src_1.cmDateToYmd)({ day: 201, year: 2001, leap: 0 }), { year: 2001, month: 7, day: 21 });
    strict_1.default.deepEqual((0, src_1.cmDateToYmd)({ day: 59, year: 2000, leap: 1 }), { year: 2000, month: 2, day: 29 });
    strict_1.default.deepEqual((0, src_1.cmDateToYmd)({ day: 59, year: 2001, leap: 0 }), { year: 2001, month: 3, day: 1 });
    strict_1.default.equal((0, src_1.cmDateToYmd)({ day: 365, year: 2001, leap: 0 }), null);
    strict_1.default.deepEqual((0, src_1.ymdToCmDate)(2000, 12, 31), { day: 365, year: 2000, leap: 1 });
    strict_1.default.equal((0, src_1.formatCmDate)((0, src_1.ymdToCmDate)(1972, 2, 10)), "10/02/1972");
    strict_1.default.deepEqual((0, src_1.parseDate)("21.07.2001"), (0, src_1.ymdToCmDate)(2001, 7, 21));
    strict_1.default.deepEqual((0, src_1.parseDate)("2001-07-21"), (0, src_1.ymdToCmDate)(2001, 7, 21));
    strict_1.default.deepEqual((0, src_1.parseDate)("01/02/85"), (0, src_1.ymdToCmDate)(1985, 2, 1));
    strict_1.default.throws(() => (0, src_1.parseDate)("30/02/2001"));
    strict_1.default.equal((0, src_1.isConsistentCmDate)({ day: 10, year: 2001, leap: 1 }), false);
    strict_1.default.equal((0, src_1.compareCmDates)((0, src_1.ymdToCmDate)(2001, 1, 2), (0, src_1.ymdToCmDate)(2000, 12, 31)), 1);
});
(0, node_test_1.default)("dates: age as the game counts it (day of the year)", () => {
    const today = (0, src_1.ymdToCmDate)(2001, 7, 21);
    strict_1.default.equal((0, src_1.ageOn)((0, src_1.ymdToCmDate)(1979, 7, 21), today), 22);
    // 1980 is a leap year: 21 July is day 202 there and day 201 in 2001, so the game counts the birthday one day late
    strict_1.default.equal((0, src_1.ageOn)((0, src_1.ymdToCmDate)(1980, 7, 21), today), 20);
    strict_1.default.equal((0, src_1.ageOn)((0, src_1.ymdToCmDate)(1980, 7, 21), (0, src_1.ymdToCmDate)(2001, 7, 22)), 21);
    strict_1.default.equal((0, src_1.ageOn)((0, src_1.ymdToCmDate)(1980, 7, 23), today), 20);
    strict_1.default.equal((0, src_1.ageOn)((0, src_1.ymdToCmDate)(1981, 7, 22), today), 19);
    strict_1.default.equal((0, src_1.ageOn)({ day: 0, year: 1800, leap: 0 }, today), 127);
});
(0, node_test_1.default)("dates: CM Scout's text of a date follows the leap flag (29 February, and no day early in January and February)", () => {
    const { cmDateToString } = require("../src/scout/cmfunctions");
    for (const [y, leap] of [[2000, 1], [2001, 0]])
        for (let day = 0; day < 365 + leap; day++) {
            const d = (0, src_1.cmDateToYmd)({ day, year: y, leap });
            strict_1.default.equal(cmDateToString({ day, year: y, leap }), `${d.day}.${d.month}.${y}`);
        }
    strict_1.default.equal(cmDateToString({ day: 59, year: 2000, leap: 1 }), "29.2.2000");
    strict_1.default.equal(cmDateToString({ day: 365, year: 2001, leap: 0 }), "1.1.2001"); // past the year: counts on, as before
});
(0, node_test_1.default)("CM Scout: the random potentials -1 and -2 are chosen with negativePotential, and only in a database", () => {
    const { buildPredicates, defaultCriteria } = require("../src/scout/search");
    const c = defaultCriteria();
    strict_1.default.deepEqual(c.potential, [0, 200]);
    strict_1.default.deepEqual(c.negativePotential, { minus2: false, minus1: false });
    const pick = (kind, minus2, minus1, potential = [0, 200]) => {
        const p = buildPredicates({ ...defaultCriteria(), potential, negativePotential: { minus2, minus1 } }, { kind, nations: [], divisions: [], gameDate: { day: 0, year: 2001 } });
        return [-2, -1, 0, 5, 160, 200].filter(pa => p.every((f) => f({ Player: { PotentialAbility: pa } })));
    };
    strict_1.default.deepEqual(pick("database", false, false), [-2, -1, 0, 5, 160, 200]);
    strict_1.default.deepEqual(pick("database", true, true), [-2, -1]);
    strict_1.default.deepEqual(pick("database", true, false), [-2]);
    strict_1.default.deepEqual(pick("database", false, true), [-1]);
    strict_1.default.deepEqual(pick("database", false, false, [150, 200]), [160, 200]);
    strict_1.default.deepEqual(pick("database", true, false, [150, 200]), [-2, 160, 200]);
    strict_1.default.deepEqual(pick("save", true, true), [-2, -1, 0, 5, 160, 200]);
    strict_1.default.deepEqual(pick("save", true, true, [150, 200]), [160, 200]);
});
(0, node_test_1.default)("CM Scout: CSV lists quote the separator, quotes and line breaks", () => {
    const { writeCsv } = require("../src/scout/writers");
    strict_1.default.equal(writeCsv([{ a: 'O"Neil; J' }], [{ id: "a", caption: "Name" }, { id: "b", caption: "B" }], (id, s) => s[id] ?? ""), 'Name;B\r\n"O""Neil; J";\r\n');
});
