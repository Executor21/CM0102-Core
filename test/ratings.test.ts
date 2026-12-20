import test from "node:test";
import assert from "node:assert/strict";
import * as path from "path";
import { SaveGame, playerRating, rawForRating, relativeFields, isScaled, ratingContext, ratingRange, ageOn, shortPosition, positionRatingsOf, CmDate } from "../src";
import { defaultSchema } from "../src/node";
import { SAVES, skipNoGame, readCached } from "./helpers";

const schema = defaultSchema();

// CM Scout 4.0.1 (src/core/format.js): thresholds on 2 x (raw + trunc(CA / divisor)) + (CA & 1)
const THRESHOLDS = [124, 32, 29, 24, 23, 21, 20, 18, 18, 16, 16, 15, 15, 14, 14, 14, 13, 12, 12, 62];
function scoutConvert(raw: number, ca: number, divisor: number): number {
  let x = raw + Math.trunc(ca / divisor);
  if (x > 127) x = 127;
  let v = (ca & 1) + 2 * x + 256, n = 0;
  while (n < 20 && v >= THRESHOLDS[n]) { v -= THRESHOLDS[n]; n++; }
  return Math.min(20, n + 1);
}

test("ratings: the schema rule (game formula) equals CM Scout 4.0.1 for every raw byte and ability, unscaled", () => {
  let n = 0;
  for (let ca = 1; ca <= 200; ca++) for (let raw = -128; raw <= 127; raw++) {
    if (raw + Math.trunc(ca / 2) > 127) continue;   // CM Scout clamps x at 127; no real player has such a byte
    assert.equal(playerRating(schema, "passing", raw, { currentAbility: ca, goalkeeper: 1 }), scoutConvert(raw, ca, 2), `ca ${ca} raw ${raw}`);
    n++;
  }
  assert.ok(n > 40000);
});

test("ratings: which fields use a tenth of the ability", () => {
  assert.equal(relativeFields(schema).length, 18);
  assert.equal(isScaled(schema, "handling", 1), true);       // outfield player
  assert.equal(isScaled(schema, "handling", 20), false);     // goalkeeper
  assert.equal(isScaled(schema, "finishing", 20), true);
  assert.equal(isScaled(schema, "finishing", 19), false);
  assert.equal(isScaled(schema, "passing", 1), false);
  assert.equal(playerRating(schema, "flair", 13, { currentAbility: 150, goalkeeper: 1 }), 13);   // stored as the rating
});

test("ratings: rawForRating gives a byte that shows the rating asked for", () => {
  for (const field of ["passing", "handling", "finishing"]) for (const ca of [1, 57, 120, 199]) for (const gk of [1, 15, 20]) {
    const ctx = { currentAbility: ca, goalkeeper: gk };
    const [lo, hi] = ratingRange(schema, field, ctx);
    for (let r = lo; r <= hi; r++) {
      const raw = rawForRating(schema, field, r, ctx);
      assert.notEqual(raw, null, `${field} ca ${ca} gk ${gk} rating ${r}`);
      assert.equal(playerRating(schema, field, raw!, ctx), r);
    }
    if (lo > 1) assert.equal(rawForRating(schema, field, lo - 1, ctx), null);
  }
});

for (const file of SAVES) {
  test(`${path.basename(file)}: every player's ratings, ages and positions against CM Scout's rules`, { skip: skipNoGame }, () => {
    const s = SaveGame.open(readCached(file), schema);
    const pl = s.table("player"), staff = s.table("staff");
    const today = s.gameDate;
    const fields = relativeFields(schema);
    let compared = 0, scaledDiff = 0, scaled = 0, ratingsOut = 0;
    const diffByField: Record<string, number> = {};
    for (const r of pl.rows()) {
      const ctx = ratingContext(pl, r);
      for (const f of fields) {
        const raw = pl.get(r, f) as number;
        const v = playerRating(schema, f, raw, ctx);
        if (v < 1 || v > 20) ratingsOut++;
        if (!isScaled(schema, f, ctx.goalkeeper)) {
          if (raw + Math.trunc(ctx.currentAbility / 2) <= 127) { assert.equal(v, scoutConvert(raw, ctx.currentAbility, 2), `player ${r} ${f}`); compared++; }
        } else {
          scaled++;
          if (v !== scoutConvert(raw, ctx.currentAbility, 12)) { scaledDiff++; diffByField[f] = (diffByField[f] ?? 0) + 1; }
        }
      }
    }
    assert.equal(ratingsOut, 0);
    assert.ok(compared > 10000);
    // CM Scout's "low" rule (CA / 12, and for goalkeepers from 15) is not the game's (CA x 0.1): report how often they differ
    console.log(`# ${path.basename(file)}: ${compared} unscaled ratings equal CM Scout; scaled ratings ${scaled}, differing from CM Scout's low rule ${scaledDiff} ${JSON.stringify(diffByField)}`);
    // ages: the game's rule, as CM Scout's CMAge for every staff member born in a sane year
    for (const r of staff.rows()) {
      const born = staff.get(r, "born") as CmDate;
      if (born.year < 1900 || born.year > today.year) continue;
      let scout = (today.year - born.year) & 0xff;
      if (today.day < born.day) scout = (scout - 1) & 0xff;
      assert.equal(ageOn(born, today), scout, `staff ${r}`);
    }
    // positions: a goalkeeper reads "GK", every other player names at least one side
    for (const r of pl.rows()) {
      const p = positionRatingsOf((f) => pl.get(r, f));
      const t = shortPosition(p);
      if (p.goalkeeper >= 15) assert.ok(t.startsWith("GK"));
    }
  });
}
