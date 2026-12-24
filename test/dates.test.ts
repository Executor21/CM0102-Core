import test from "node:test";
import assert from "node:assert/strict";
import { cmDateToYmd, ymdToCmDate, formatCmDate, parseDate, ageOn, isConsistentCmDate, compareCmDates } from "../src";

test("dates: day of the year with the record's leap flag", () => {
  assert.deepEqual(cmDateToYmd({ day: 0, year: 2001, leap: 0 }), { year: 2001, month: 1, day: 1 });
  assert.deepEqual(cmDateToYmd({ day: 201, year: 2001, leap: 0 }), { year: 2001, month: 7, day: 21 });
  assert.deepEqual(cmDateToYmd({ day: 59, year: 2000, leap: 1 }), { year: 2000, month: 2, day: 29 });
  assert.deepEqual(cmDateToYmd({ day: 59, year: 2001, leap: 0 }), { year: 2001, month: 3, day: 1 });
  assert.equal(cmDateToYmd({ day: 365, year: 2001, leap: 0 }), null);
  assert.deepEqual(ymdToCmDate(2000, 12, 31), { day: 365, year: 2000, leap: 1 });
  assert.equal(formatCmDate(ymdToCmDate(1972, 2, 10)), "10/02/1972");
  assert.deepEqual(parseDate("21.07.2001"), ymdToCmDate(2001, 7, 21));
  assert.deepEqual(parseDate("2001-07-21"), ymdToCmDate(2001, 7, 21));
  assert.deepEqual(parseDate("01/02/85"), ymdToCmDate(1985, 2, 1));
  assert.throws(() => parseDate("30/02/2001"));
  assert.equal(isConsistentCmDate({ day: 10, year: 2001, leap: 1 }), false);
  assert.equal(compareCmDates(ymdToCmDate(2001, 1, 2), ymdToCmDate(2000, 12, 31)), 1);
});

test("dates: age as the game counts it (day of the year)", () => {
  const today = ymdToCmDate(2001, 7, 21);
  assert.equal(ageOn(ymdToCmDate(1979, 7, 21), today), 22);
  // 1980 is a leap year: 21 July is day 202 there and day 201 in 2001, so the game counts the birthday one day late
  assert.equal(ageOn(ymdToCmDate(1980, 7, 21), today), 20);
  assert.equal(ageOn(ymdToCmDate(1980, 7, 21), ymdToCmDate(2001, 7, 22)), 21);
  assert.equal(ageOn(ymdToCmDate(1980, 7, 23), today), 20);
  assert.equal(ageOn(ymdToCmDate(1981, 7, 22), today), 19);
  assert.equal(ageOn({ day: 0, year: 1800, leap: 0 }, today), 127);
});

test("dates: CM Scout's text of a date follows the leap flag (29 February, and no day early in January and February)", () => {
  const { cmDateToString } = require("../src/scout/cmfunctions");
  for (const [y, leap] of [[2000, 1], [2001, 0]]) for (let day = 0; day < 365 + leap; day++) {
    const d = cmDateToYmd({ day, year: y, leap })!; assert.equal(cmDateToString({ day, year: y, leap }), `${d.day}.${d.month}.${y}`);
  }
  assert.equal(cmDateToString({ day: 59, year: 2000, leap: 1 }), "29.2.2000");
  assert.equal(cmDateToString({ day: 365, year: 2001, leap: 0 }), "1.1.2001");   // past the year: counts on, as before
});

test("CM Scout: the random potentials -1 and -2 are chosen with negativePotential, and only in a database", () => {
  const { buildPredicates, defaultCriteria } = require("../src/scout/search");
  const c = defaultCriteria(); assert.deepEqual(c.potential, [0, 200]); assert.deepEqual(c.negativePotential, { minus2: false, minus1: false });
  const pick = (kind: string, minus2: boolean, minus1: boolean, potential = [0, 200]) => {
    const p = buildPredicates({ ...defaultCriteria(), potential, negativePotential: { minus2, minus1 } }, { kind, nations: [], divisions: [], gameDate: { day: 0, year: 2001 } });
    return [-2, -1, 0, 5, 160, 200].filter(pa => p.every((f: any) => f({ Player: { PotentialAbility: pa } })));
  };
  assert.deepEqual(pick("database", false, false), [-2, -1, 0, 5, 160, 200]); assert.deepEqual(pick("database", true, true), [-2, -1]);
  assert.deepEqual(pick("database", true, false), [-2]); assert.deepEqual(pick("database", false, true), [-1]);
  assert.deepEqual(pick("database", false, false, [150, 200]), [160, 200]); assert.deepEqual(pick("database", true, false, [150, 200]), [-2, 160, 200]);
  assert.deepEqual(pick("save", true, true), [-2, -1, 0, 5, 160, 200]); assert.deepEqual(pick("save", true, true, [150, 200]), [160, 200]);
});

test("CM Scout: CSV lists quote the separator, quotes and line breaks", () => {
  const { writeCsv } = require("../src/scout/writers");
  assert.equal(writeCsv([{ a: 'O"Neil; J' }], [{ id: "a", caption: "Name" }, { id: "b", caption: "B" }], (id: string, s: any) => s[id] ?? ""), 'Name;B\r\n"O""Neil; J";\r\n');
});
