// One model of the database records: the offsets, sizes and signs that CM Database Tool's code (src/db/schema.ts) uses are the ones of
// schema.json (with the overlay of src/schema.ts). If a field of the one moves, this fails.
import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import { recordLayout, loadSchema } from "../../src/schema";
import * as S from "../../src/db/schema";
import { isLeap, dateGet, dayOfYear, validParts, iso } from "../../src/db/dates";
import { decodeText, encodeText, canEncodeCp } from "../../src/db/text";
import { decodeText as coreDecode, encodeTextBytes } from "../../src/text";

const schema = loadSchema(JSON.parse(fs.readFileSync(path.join(process.cwd(), "schema", "schema.json"), "utf8")));
const TYPE: Record<S.Kind, string> = { i: "s32", h: "s16", b: "s8", B: "u8" };
const SCHEMA_NAME: Record<string, string> = {
  ca: "current_ability", pa: "potential_ability", home_rep: "home_reputation", current_rep: "current_reputation", world_rep: "world_reputation",
  gk: "goalkeeper", sw: "sweeper", d: "defender", dm: "defensive_midfielder", m: "midfielder", am: "attacking_midfielder", st: "attacker", wb: "wing_back",
  right: "right_side", left: "left_side", fr: "free_role",
};
function check(rec: string, fields: S.Field[]): void {
  const L = recordLayout(schema, rec, { dbNames: true });
  const flat = new Map(L.fields.map((f) => [f.name.replace(/_/g, ""), f]));
  for (const f of fields) {
    if (f.name.startsWith("pref_")) { const g = L.byName.get("staff")!; assert.equal(g.offset + 4 * S.NP_PREF_NAMES.indexOf(f.name), f.off, f.name); continue; }
    const g = L.byName.get(SCHEMA_NAME[f.name] ?? f.name) ?? flat.get(f.name);
    assert.ok(g, `${rec}.${f.name} is in schema.json`);
    assert.equal(g.offset, f.off, `${rec}.${f.name} offset`);
    assert.equal(g.type, TYPE[f.kind], `${rec}.${f.name} type`);
    assert.equal(g.count, 1);
  }
}
test("the field offsets and signs of the database code are those of schema.json", () => {
  check("staff", S.STAFF_FIELDS); check("staff_file", S.STAFF_FIELDS);
  check("player", S.PLAYER_FIELDS); check("non_player", S.NONPLAYER_FIELDS); check("club", S.CLUB_FIELDS);
  assert.equal(recordLayout(schema, "staff").size, S.LAYOUTS.v2.size);
  assert.equal(recordLayout(schema, "staff_file").size, S.LAYOUTS.v1.size);
  assert.equal(recordLayout(schema, "player").size, S.PL_SIZE);
  assert.equal(recordLayout(schema, "non_player").size, S.NP_SIZE);
  assert.equal(recordLayout(schema, "club").size, S.CLUB_SIZE);
  assert.equal(recordLayout(schema, "nation").size, S.NATION_SIZE);
});

test("the staff record constants are those of schema.json", () => {
  const L = recordLayout(schema, "staff", { dbNames: true });
  const at = (n: string) => L.byName.get(n)!.offset;
  assert.equal(at("year_of_birth"), S.S_YOB); assert.equal(at("caps"), S.S_CAPS); assert.equal(at("goals"), S.S_GOALS);
  assert.equal(at("squad_type"), S.S_SQUAD_TYPE); assert.equal(at("class"), S.S_CLASS); assert.equal(at("valuation"), S.S_VALUATION);
  const C = recordLayout(schema, "club", { dbNames: true });
  for (const [n, o] of [["cash", S.C_CASH], ["attendance", S.C_ATT], ["min_attendance", S.C_MINATT], ["max_attendance", S.C_MAXATT], ["training", S.C_TRAINING], ["plc", S.C_PLC], ["last_position", S.C_LASTPOS], ["professional_status", S.C_PROSTATUS]] as [string, number][]) assert.equal(C.byName.get(n)!.offset, o, n);
});

test("text and dates of the database code are built on the shared code and keep their results", () => {
  // text: every byte reads to the same character as the shared table and back to itself
  for (let b = 1; b < 256; b++) { const buf = Buffer.from([b]); assert.equal(decodeText(buf, 0, 1), coreDecode(buf, 0, 1)); assert.equal(encodeText(decodeText(buf, 0, 1), 2)[0], b); assert.equal(encodeTextBytes(decodeText(buf, 0, 1))[0], b); }
  assert.equal(canEncodeCp(0x10c), false); assert.equal(canEncodeCp(0x8a), false); assert.equal(canEncodeCp(0x81), true); assert.equal(canEncodeCp(0x160), true);
  // dates: the earlier code of this file, kept here as the reference
  const refLeap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const refGet = (day: number, year: number, leap: number): string => {
    if (year <= 1900 || year > 9000) return "";
    if (leap < 0 || leap > 1) leap = 0;
    if (leap === 1 && !refLeap(year)) { leap = 0; if (day > 58) day -= 1; } else if (leap === 0 && refLeap(year)) { leap = 1; if (day > 58) day += 1; }
    day = Math.max(0, Math.min(day, leap ? 365 : 364));
    const d = new Date(Date.UTC(year, 0, 1 + day));
    return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  };
  const buf = Buffer.alloc(8);
  for (let y = 1895; y <= 9005; y += (y < 2100 ? 1 : 37)) {
    assert.equal(isLeap(y), refLeap(y));
    for (const leap of [-1, 0, 1, 2]) for (let day = -3; day <= 368; day++) {
      buf.writeInt16LE(day, 0); buf.writeInt16LE(y, 2); buf.writeInt32LE(leap, 4);
      assert.equal(dateGet(buf, 0), refGet(day, y, leap), `${day}/${y}/${leap}`);
    }
  }
  const refDoy = (y: number, m: number, d: number) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000);
  const refValid = (y: number, m: number, d: number) => { if (!(m >= 1 && m <= 12 && d >= 1 && y >= 1 && y <= 9999)) return false; const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
  for (const y of [1, 4, 100, 400, 1900, 1999, 2000, 2001, 2004, 2100, 9999, 10000]) for (let m = 0; m <= 13; m++) for (let d = 0; d <= 32; d++) {
    assert.equal(validParts(y, m, d), refValid(y, m, d), `${y}-${m}-${d}`);
    if (refValid(y, m, d) && y > 99) assert.equal(dayOfYear(y, m, d), refDoy(y, m, d));
  }
});
