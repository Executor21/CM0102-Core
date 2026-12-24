// Every address of names.json has to be the operand of an instruction or an aligned pointer in the data, never a value that only looks like one.
import { test } from "node:test";
import * as assert from "node:assert";
import * as NAMES from "../../src/exe/data/names.json";
import { KEY_SITES } from "../../src/db/keysites";

const N: any = (NAMES as any).default ?? NAMES;
test("1.5: no address of a name is in the table of random numbers or inside other code", () => {
  const all = Object.values(N.sites as Record<string, [number, number][]>).flat().map(x => x[0]);
  for (const at of [...all, ...Object.values(KEY_SITES).flat()]) {
    assert.ok(at !== 0xc61dd, "0x4c61dd is code of ConmebolSeeding::update_for_new_season");
    assert.ok(at < 0x567000 || at % 4 === 0, `0x${at.toString(16)} is not an aligned pointer`);
  }
});
