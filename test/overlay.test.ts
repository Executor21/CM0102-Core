import test from "node:test";
import assert from "node:assert/strict";
import { recordLayout, loadSchema } from "../src/schema";
import * as fs from "fs";
import * as path from "path";

const schema = loadSchema(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "schema", "schema.json"), "utf8")));

test("database layouts carry CM Database Tool's names and signs; the old names still reach the same bytes", () => {
  const club = recordLayout(schema, "club", { dbNames: true });
  for (const [n, type] of [["last_position", "s8"], ["professional_status", "s8"], ["training", "s8"], ["plc", "s8"], ["cash", "s32"], ["attendance", "s32"]]) assert.equal(club.byName.get(n)!.type, type, n);
  assert.equal(club.byName.get("cash")!.offset, 101);
  assert.equal(club.byName.get("unknown_064")!.offset, 100);   // old name kept
  const np = recordLayout(schema, "non_player", { dbNames: true });
  assert.equal(np.byName.get("youngsters")!.offset, 34);
  assert.equal(np.byName.get("formation_preferred")!.type, "s8");
  assert.equal(np.byName.get("unknown_0e")!.offset, 14);
  assert.equal(recordLayout(schema, "player", { dbNames: true }).byName.get("squad_number")!.type, "s8");
  const st = recordLayout(schema, "staff", { dbNames: true });
  for (const n of ["caps", "goals", "squad_type", "class", "valuation", "year_of_birth", "age", "b22"]) assert.ok(st.byName.has(n), n);
  assert.equal(recordLayout(schema, "staff_file", { dbNames: true }).byName.get("goals")!.offset, 35);
  // the record's size and every byte stay covered once
  for (const r of ["club", "non_player", "player", "staff", "staff_file"]) {
    const L = recordLayout(schema, r, { dbNames: true }), base = recordLayout(schema, r);
    assert.equal(L.size, base.size);
    let end = -1;
    for (const f of L.fields) { assert.ok(f.offset >= end, `${r}.${f.name} overlaps`); end = f.offset + f.size * f.count; }
  }
});

test("saves and plain layouts are not changed by the database names", () => {
  assert.equal(recordLayout(schema, "club").byName.get("plc"), undefined);
  assert.equal(recordLayout(schema, "staff").byName.has("year_of_birth"), false);
});
