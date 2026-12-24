import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import { SaveGame, SaveContainer, rleDecode, rleEncode, Database, formatCmDate, recordLayout } from "../src";
import { defaultSchema, writeSave, openSave } from "../src/node";
import { SAVES, skipNoGame, readCached, same, diffs, tmpDir } from "./helpers";

const schema = defaultSchema();

test("rle: synthetic round trip, long runs and bytes of 0x81 or more", () => {
  const data = new Uint8Array(1000);
  for (let i = 0; i < data.length; i++) data[i] = i < 300 ? 7 : i < 310 ? 0x90 : (i * 37) & 0xff;
  const enc = rleEncode(data);
  assert.deepEqual(rleDecode(enc, data.length).data, data);
  assert.deepEqual(rleEncode(Uint8Array.from([0x81])), Uint8Array.from([0x81, 0x81]));
  assert.deepEqual(rleEncode(Uint8Array.from([5, 5])), Uint8Array.from([0x82, 5]));
  assert.throws(() => rleDecode(Uint8Array.from([0x85]), 5));
});

for (const file of SAVES) {
  const base = path.basename(file);

  test(`${base}: every part decodes, and the encoder gives the game's own bytes`, { skip: skipNoGame }, () => {
    const c = new SaveContainer(readCached(file));
    for (const p of c.realParts()) {
      const data = c.read(p.name);
      assert.equal(data.length, p.size, p.name);
      if (c.compressed) {
        const enc = rleEncode(data);
        assert.ok(same(enc, p.raw.subarray(0, enc.length)), `${p.name}: re-encoded bytes differ from the file`);
        assert.ok(p.raw.length - enc.length <= 0, `${p.name}: ${p.raw.length - enc.length} bytes after the code`);
      }
    }
  });

  test(`${base}: written back without changes is the same file`, { skip: skipNoGame }, () => {
    const bytes = readCached(file);
    const s = SaveGame.open(bytes, schema);
    s.table("player"); s.table("staff"); // reading tables changes nothing
    assert.ok(same(s.toBytes(), bytes));
  });

  test(`${base}: tables, their row counts and the save's own index.dat`, { skip: skipNoGame }, () => {
    const s = SaveGame.open(readCached(file), schema);
    // a Bosman Edition save says its schema version; a save of the original game has no bosman_* part
    if (s.isBosman) assert.equal(s.savedSchemaVersion, 1); else assert.equal(s.savedSchemaVersion, null);
    const names = s.tableNames();
    for (const t of ["player", "staff", "club", "nation", "non_player", "first_name", "club_comp", "finance", "preferences"]) assert.ok(names.includes(t), t);
    for (const n of names) s.table(n);
    assert.deepEqual(s.problems, []);
    // the save's index.dat lists the same row counts
    const files = new Map<string, Uint8Array>();
    for (const p of s.container.realParts()) files.set(p.name.toLowerCase(), s.container.read(p.name));
    const db = new Database({ read: (n) => files.get(n.toLowerCase()) ?? null }, schema);
    const byFile = new Map<string, number>();
    for (const e of db.entries) if (e.count > 0) byFile.set(`${e.file.toLowerCase()}|${e.tableId}`, e.count);
    const staff = s.table("staff");
    assert.equal(byFile.get("staff.dat|6"), staff.length);
    assert.equal(byFile.get("player.dat|10"), s.table("player").length);
    // a few links that must hold
    const players = s.table("player");
    let linked = 0;
    for (const r of staff.rows()) { const p = staff.link(r, "player", players); if (p >= 0) { linked++; assert.equal(players.get(p, "id"), p); } }
    assert.ok(linked > 0);
    assert.match(formatCmDate(s.gameDate), /^\d\d\/07\/2001$/);
  });

  test(`${base}: contract.dat and scout_manager.dat read exactly through their sections`, { skip: skipNoGame }, () => {
    const s = SaveGame.open(readCached(file), schema);
    for (const part of ["contract.dat", "scout_manager.dat"]) {
      const p = s.sectioned(part);
      assert.equal(p.end, s.container.read(part).length);
    }
    const contracts = s.contracts();
    const staff = s.table("staff");
    assert.ok(contracts.length > 0);
    // contract.staff is a staff row, or -1 (the load sets it again from the staff that link to the contract)
    let ok = 0;
    for (const r of contracts.rows()) {
      const v = contracts.get(r, "staff") as number;
      assert.ok(v >= -1 && v < staff.length, `contract ${r}: staff ${v}`);
      if (v >= 0) ok++;
    }
    assert.ok(ok >= contracts.length - 5);
  });

  test(`${base}: one edited field changes only its bytes, in memory and on disk`, { skip: skipNoGame }, () => {
    const bytes = readCached(file);
    const s = SaveGame.open(bytes, schema);
    const players = s.table("player");
    const row = Math.floor(players.length / 2);
    const old = players.get(row, "current_ability") as number;
    players.set(row, "current_ability", old === 200 ? 199 : old + 1);
    const staff = s.table("staff");
    staff.set(3, "wage", (staff.get(3, "wage") as number) + 1000);
    const dir = tmpDir();
    const out = path.join(dir, base);
    assert.equal(writeSave(s, out), null);   // a new file: no backup
    const back = openSave(out, schema);
    const orig = SaveGame.open(bytes, schema);
    for (const p of orig.container.realParts()) {
      const a = orig.container.read(p.name), b = back.container.read(p.name);
      const d = diffs(a, b);
      if (p.name === "player.dat") assert.deepEqual(d.map((x) => x - row * 70), d.length === 1 ? [5] : [5, 6]);
      else if (p.name === "staff.dat") assert.ok(d.length >= 1 && d.length <= 4 && d.every((x) => x >= 3 * 110 + 78 && x < 3 * 110 + 82));
      else assert.equal(d.length, 0, p.name);
    }
    assert.equal(back.table("player").get(row, "current_ability"), old === 200 ? 199 : old + 1);
    // written again over itself: a backup of the old file is kept
    back.table("staff").set(3, "wage", staff.get(3, "wage"));
    const bk = writeSave(back, out);
    assert.ok(bk && fs.existsSync(bk));
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test(`${base}: stored <-> compressed keeps every part`, { skip: skipNoGame }, () => {
    const bytes = readCached(file);
    const s = SaveGame.open(bytes, schema);
    const was = s.container.compressed;
    s.container.setCompressed(!was);
    const other = new SaveContainer(s.toBytes());
    assert.equal(other.compressed, !was);
    other.setCompressed(was);
    const again = other.toBytes();
    const a = new SaveContainer(bytes), b = new SaveContainer(again);
    assert.deepEqual(b.realParts().map((p) => [p.name, p.size]), a.realParts().map((p) => [p.name, p.size]));
    for (const p of a.realParts()) assert.ok(same(a.read(p.name), b.read(p.name)), p.name);
    if (was) assert.ok(same(again, bytes), "compressed again: the same file as the game's");
  });

  test(`${base}: merged .parts files are listed and cannot be changed`, { skip: skipNoGame }, () => {
    const c = new SaveContainer(readCached(file));
    const v = c.parts.filter((p) => p.mergedIn);
    if (!c.parts.some((p) => p.name.toLowerCase().startsWith("bosman_"))) { assert.equal(v.length, 0); return; }   // only Bosman saves merge parts
    assert.ok(v.length > 0);
    assert.throws(() => c.markChanged(v[0].name), /merged|inside/);
  });
}

test("markEdited adds bosman_edited.dat, and counts later edits", { skip: skipNoGame }, () => {
  const file = SAVES[0];
  const s = SaveGame.open(readCached(file), schema);
  assert.equal(s.isEdited, false);
  s.markEdited("CM Tools 0.1.0");
  const t = SaveGame.open(s.toBytes(), schema);
  assert.equal(t.isEdited, true);
  t.markEdited("CM Tools 0.1.1");
  const u = SaveGame.open(t.toBytes(), schema);
  const L = recordLayout(schema, "bosman_edited.dat");
  const b = u.container.read("bosman_edited.dat");
  const dv = new DataView(b.buffer, b.byteOffset);
  assert.equal(b.length, L.size);
  assert.equal(dv.getUint32(L.byName.get("edit_count")!.offset, true), 2);
  assert.equal(dv.getUint32(L.byName.get("schema_version")!.offset, true), 1);
});

test("a save of another schema version is refused", { skip: skipNoGame }, (t) => {
  const s = SAVES.map((f) => SaveGame.open(readCached(f), schema)).find((x) => x.container.has("bosman_schema.dat"));
  if (!s) return t.skip("no saved game of Bosman Edition");
  const b = s.container.read("bosman_schema.dat");
  new DataView(b.buffer, b.byteOffset).setUint32(8, 2, true);
  s.container.markChanged("bosman_schema.dat");
  assert.throws(() => SaveGame.open(s.toBytes(), schema), /schema version 2/);
});
