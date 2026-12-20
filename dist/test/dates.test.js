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
