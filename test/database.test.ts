import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import { Database, decodeText, encodeTextBytes, formatCmDate, staffName, shortPosition, positionRatingsOf } from "../src";
import { defaultSchema, openDatabase, writeDatabase, folderSource } from "../src/node";
import { DATA_DIRS, FIXTURES, skipNoGame, same, diffs, tmpDir, u8 } from "./helpers";

const schema = defaultSchema();

for (const dir of DATA_DIRS) {
  const label = path.basename(dir);

  test(`${label}: every table loads with the row counts of index.dat`, { skip: skipNoGame }, () => {
    const db = openDatabase(dir, schema);
    assert.deepEqual(db.problems, []);
    assert.deepEqual(db.check(), []);
    const names = db.tableNames();
    for (const t of ["club", "nation", "staff", "player", "non_player", "first_name", "second_name", "common_name", "club_comp", "stadium", "city", "comp_history"])
      assert.ok(names.includes(t), t);
    for (const n of names) {
      const t = db.table(n);
      const want = db.tableEntries(n).reduce((a, e) => a + e.count + (e.tableId === 16 ? Math.max(0, db.reserveNationComps) : 0), 0);
      assert.equal(t.length, want, n);
    }
    assert.equal(db.table("staff").layout.name, "staff_file");
    // ids equal rows in the SI databases
    for (const n of ["club", "player", "nation", "first_name"]) {
      const t = db.table(n);
      for (const r of [0, Math.floor(t.length / 2), t.length - 1]) assert.equal(t.get(r, "id"), r, `${n} ${r}`);
    }
    // a person reads as in the game's editor
    const staff = db.table("staff");
    const pl = db.table("player");
    let shown = 0;
    for (let r = 0; r < 2000 && shown < 3; r++) {
      const p = staff.link(r, "player", pl);
      if (p < 0) continue;
      const name = staffName(db, r);
      const pos = shortPosition(positionRatingsOf((f) => pl.get(p, f)));
      assert.ok(name.length > 0 && formatCmDate(staff.get(r, "born")).length === 10 && pos.length > 0);
      shown++;
    }
  });

  test(`${label}: every text of the name tables, clubs and nations encodes back to its bytes`, { skip: skipNoGame }, () => {
    const db = openDatabase(dir, schema);
    for (const [t, field] of [["first_name", "name"], ["second_name", "name"], ["common_name", "name"], ["club", "name"], ["club", "short_name"], ["nation", "name"]]) {
      const tab = db.table(t);
      const f = tab.field(field);
      for (const r of tab.rows()) {
        const b = tab.rowBytes(r).subarray(f.offset, f.offset + f.size);
        const s = decodeText(b);
        const e = encodeTextBytes(s);
        assert.ok(same(e, b.subarray(0, e.length)), `${t} ${r}`);
      }
    }
  });
}

test("Data: an edit writes only the bytes that changed, with a backup of each changed file", { skip: skipNoGame }, () => {
  const src = DATA_DIRS[0];
  const dir = tmpDir();
  for (const f of fs.readdirSync(src)) if (f.endsWith(".dat")) fs.copyFileSync(path.join(src, f), path.join(dir, f));
  const db = openDatabase(dir, schema);
  // nothing changed: nothing written
  assert.equal(writeDatabase(db, dir), null);
  const pl = db.table("player"), club = db.table("club"), staff = db.table("staff");
  pl.set(100, "finishing", (pl.get(100, "finishing") as number) === 20 ? 19 : (pl.get(100, "finishing") as number) + 1);
  club.set(5, "name", "Test Club Ελ".replace(" Ελ", ""));
  staff.set(7, "born", { day: 10, year: 1980, leap: 1 });
  const bk = writeDatabase(db, dir);
  assert.ok(bk && fs.existsSync(path.join(bk, "staff.dat")) && fs.existsSync(path.join(bk, "club.dat")));
  assert.equal(fs.readdirSync(bk).length, 2);
  const before = (f: string) => u8(fs.readFileSync(path.join(src, f))), after = (f: string) => u8(fs.readFileSync(path.join(dir, f)));
  const ds = diffs(before("staff.dat"), after("staff.dat"));
  const plOff = db.tableEntries("player")[0].offset + 100 * 70 + pl.field("finishing").offset;
  const bornOff = 7 * 157 + staff.field("born").offset;
  assert.ok(ds.includes(plOff) && ds.every((x) => x === plOff || (x >= bornOff && x < bornOff + 8)), String(ds));
  const dc = diffs(before("club.dat"), after("club.dat"));
  const nameOff = 5 * 581 + club.field("name").offset;
  assert.ok(dc.every((x) => x >= nameOff && x < nameOff + 51));
  for (const f of fs.readdirSync(src)) if (f.endsWith(".dat") && f !== "staff.dat" && f !== "club.dat") assert.ok(same(before(f), after(f)), f);
  const again = openDatabase(dir, schema);
  assert.equal(again.table("club").get(5, "name"), "Test Club");
  assert.deepEqual(again.table("staff").get(7, "born"), { day: 10, year: 1980, leap: 1 });
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a database written from a save (110-byte staff rows and a preferences table)", () => {
  const dir = path.join(FIXTURES, "db-save-form");
  const db = new Database(folderSource(dir), schema);
  const staff = db.table("staff");
  assert.equal(staff.layout.name, "staff");
  assert.equal(staff.length, 36);
  assert.equal(db.table("preferences").length, 36);
  const pl = db.table("player");
  assert.equal(pl.length, 30);
  let linked = 0;
  for (const r of staff.rows()) if (staff.link(r, "player", pl) >= 0) linked++;
  assert.ok(linked > 0);
});

test("values out of the range of their type are refused, and nothing changes", { skip: skipNoGame }, () => {
  const db = openDatabase(DATA_DIRS[0], schema);
  const pl = db.table("player");
  const before = pl.rowBytes(0).slice();
  assert.throws(() => pl.set(0, "finishing", 300), /0 to 255/);
  assert.throws(() => pl.set(0, "current_ability", 1.5));
  assert.throws(() => db.table("club").set(0, "name", "x".repeat(60)), /too long/);
  assert.throws(() => pl.get(0, "no_such_field"), /no field/);
  assert.ok(same(before, pl.rowBytes(0)));
  assert.equal(db.changedFiles().size, 0);
});
