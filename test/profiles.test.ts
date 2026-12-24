import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import { createHash } from "crypto";
import {
  sha256Hex, neededNameHash, neededNames, checkNeededNames, exeInfo, exeNeededNames, ORIGINAL_EXE_SHA256, START_YEAR_OFFSET,
  knownDatabase, profileDatabase, recordLayout, seasonText, Database,
} from "../src";
import { defaultSchema, openDatabase, detectGame, databaseProfile, findDatabases, folderSource } from "../src/node";
import { FIXTURES, u8, tmpDir } from "./helpers";

const schema = defaultSchema();
const FULL = process.env.CM_TEST_INSTALL ?? "/mnt/project-files/Full Games Installation Folder";
const BOSMAN = path.join(FULL, "CM 01-02 Bosman Edition");
const ORIGINAL = path.join(FULL, "Championship Manager 01-02");
const haveBosman = fs.existsSync(path.join(BOSMAN, "game", "schema.json"));
const haveOriginal = fs.existsSync(path.join(ORIGINAL, "cm0102.exe"));
const skipB = haveBosman ? false : "Bosman Edition folder not found (CM_TEST_INSTALL)";
const skipO = haveOriginal ? false : "Championship Manager 01-02 folder not found (CM_TEST_INSTALL)";

test("sha256: the same digest as Node's crypto, at every block boundary", () => {
  for (const n of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000, 70000]) {
    const b = new Uint8Array(n).map((_, i) => (i * 131 + n) & 0xff);
    assert.equal(sha256Hex(b), createHash("sha256").update(b).digest("hex"), String(n));
  }
});

test("schema 0.8.10: needed_names, database_formats and named records are there", () => {
  const nn = neededNames(schema);
  assert.ok(nn.length > 1200);
  // every hash has its text, and the text hashes back to it
  for (const e of nn) e.hashes.forEach((h, i) => assert.equal(neededNameHash(e.names[i]), h, e.names[i]));
  assert.ok(nn.some((e) => e.table === "nation" && e.names.includes("Holland")));
  assert.equal(neededNameHash("HOLLAND"), neededNameHash("holland"));
  const nation = recordLayout(schema, "nation");
  assert.equal(nation.namedAs, "nation_names_1");
  // an old field name of the base record still reads its bytes
  assert.ok(nation.byName.has("unknown_075"));
  const base = recordLayout(schema, "nation", { named: false });
  assert.equal(nation.byName.get("unknown_075")!.offset, base.byName.get("unknown_075")!.offset);
  assert.ok(recordLayout(schema, "comp_history").byName.has("year"));
});

test("a database written from a save (fixture): staff in the 110-byte form", () => {
  const db = openDatabase(path.join(FIXTURES, "db-save-form"), schema);
  assert.equal(db.staffForm, "save");
});

test("exe: the original 3.9.68, a changed start year, a changed name", { skip: skipO }, () => {
  const b = u8(fs.readFileSync(path.join(ORIGINAL, "cm0102.exe")));
  const i = exeInfo(b);
  assert.equal(i.sha256, ORIGINAL_EXE_SHA256);
  assert.equal(i.kind, "original");
  assert.equal(i.startYear, 2001);
  assert.equal(exeNeededNames(b, neededNames(schema)), null);   // looks for every name as they are
  const c = b.slice();
  c[START_YEAR_OFFSET] = 2017 & 0xff; c[START_YEAR_OFFSET + 1] = 2017 >> 8;
  // "Holland" -> "Hollanx" in the text the code points at
  const pat = Buffer.from("\0Holland\0", "latin1");
  const at = Buffer.from(c.buffer, c.byteOffset, c.byteLength).indexOf(pat);
  assert.ok(at > 0);
  c[at + 7] = "x".charCodeAt(0);
  const j = exeInfo(c);
  assert.equal(j.kind, "changed");
  assert.equal(j.startYear, 2017);
  const names = exeNeededNames(c, neededNames(schema))!;
  const k = neededNames(schema).findIndex((e) => e.names.includes("Holland"));
  assert.deepEqual(names[k], ["Hollanx"]);
  // the 3.9.68 data has Holland, so with that exe the name is missing
  const db = openDatabase(path.join(ORIGINAL, "Data"), schema);
  assert.equal(checkNeededNames(db, schema).missing.length, 0);
  const r = checkNeededNames(db, schema, { exeNames: names });
  assert.deepEqual(r.missing.map((m) => m.lookedFor), [["Hollanx"]]);
});

test("needed names: a renamed nation stops the load in both games", { skip: skipO }, () => {
  const db = openDatabase(path.join(ORIGINAL, "Data"), schema);
  const nation = db.table("nation");
  const row = [...nation.rows()].find((r) => nation.get(r, "name") === "Holland")!;
  nation.set(row, "name", "Netherlands");
  const p = profileDatabase(db, schema, { name: "renamed" });
  assert.equal(p.names.original.missing.length, 1);
  assert.equal(p.games.original.status, "no");
  assert.equal(p.games.bosman.status, "no");
  assert.match(p.games.bosman.notes[0].text, /Holland/);
});

test("detectGame: Bosman Edition from its folder, its game folder or its exe", { skip: skipB || (fs.existsSync(path.join(BOSMAN, "game", "Data-3.9.60")) ? false : "this Bosman Edition has no Data-3.9.60 folder") }, () => {
  const user = tmpDir();
  fs.mkdirSync(path.join(user, "Databases", "My DB"), { recursive: true });
  for (const f of fs.readdirSync(path.join(BOSMAN, "game", "Data-3.9.60"))) fs.copyFileSync(path.join(BOSMAN, "game", "Data-3.9.60", f), path.join(user, "Databases", "My DB", f));
  for (const where of [BOSMAN, path.join(BOSMAN, "game"), path.join(BOSMAN, "CM 01-02 Bosman Edition.exe")]) {
    const g = detectGame(where, { userFolder: user })!;
    assert.equal(g.kind, "bosman");
    assert.match(g.version ?? "", /^0\.\d+\.\d+$/);
    assert.equal(g.schemaFrom, "game");
    assert.equal(g.exe!.info.kind, "original");
    assert.equal(g.rules.ownStartYear, true);
    assert.deepEqual(g.databases.map((d) => [d.label, d.builtIn]), [["3.9.68", true], ["3.9.60", true], ["3.9.65", true], ["My DB", false]]);
    assert.deepEqual(g.saveFolders, [user]);
  }
  // the copied database is Bosman's "3.9.60", whatever its folder is called
  const p = databaseProfile(path.join(user, "Databases", "My DB"), schema);
  assert.equal(p.known?.name, "3.9.60");
  assert.equal(p.name, "My DB");
});

test("detectGame: the original game", { skip: skipO }, () => {
  const g = detectGame(ORIGINAL)!;
  assert.equal(g.kind, "original");
  assert.equal(g.version, "3.9.68");
  assert.equal(g.startYear, 2001);
  assert.equal(g.rules.badLoanLinesStop, true);
  assert.deepEqual(g.databases.map((d) => d.label), ["Data"]);
  assert.equal(detectGame(path.join(ORIGINAL, "Data")), null);
});

test("database profile: the 3.9.68 data is ok in both games", { skip: skipO }, () => {
  const p = databaseProfile(path.join(ORIGINAL, "Data"), schema);
  assert.equal(p.known?.name, "3.9.68");
  assert.equal(p.known?.role, "official_base");
  assert.deepEqual([p.season.year, p.season.source, p.dataYear], [2001, "bosman", 2001]);
  assert.equal(p.staffForm, "file");
  assert.equal(p.exe?.info.kind, "original");
  assert.equal(p.games.original.status, "ok");
  assert.equal(p.games.bosman.status, "ok");
  assert.ok(p.counts.player > 50000);
});

test("database profile: a retro database with its own exe (start year 1970)", { skip: skipO }, () => {
  // a copy of the 3.9.68 data with a changed exe next to it whose start year is 1970, and a marker of CM Start Year
  const dir = tmpDir(), data = path.join(dir, "Data");
  fs.mkdirSync(data);
  for (const f of fs.readdirSync(path.join(ORIGINAL, "Data"))) if (/\.dat$/i.test(f)) fs.copyFileSync(path.join(ORIGINAL, "Data", f), path.join(data, f));
  const exe = u8(fs.readFileSync(path.join(ORIGINAL, "cm0102.exe"))).slice();
  exe[START_YEAR_OFFSET] = 1970 & 0xff; exe[START_YEAR_OFFSET + 1] = 1970 >> 8;
  fs.writeFileSync(path.join(dir, "cm7071.exe"), exe);
  const p = databaseProfile(data, schema);
  assert.equal(p.known?.name, "3.9.68");         // the data itself is still Bosman's 3.9.68
  assert.equal(p.exe?.info.startYear, 1970);
  assert.equal(p.dataYear, 1970);
  assert.equal(p.games.bosman.status, "no");
  assert.ok(p.games.bosman.notes.some((n) => n.code === "season"));
  fs.writeFileSync(path.join(data, "CM Start Year.json"), JSON.stringify({ dataYear: 2001, exeYear: 1970 }));
  assert.equal(databaseProfile(data, schema).dataYear, 2001);
});

test("known databases: Bosman's table by SHA-256 of club.dat and staff.dat", () => {
  const k = knownDatabase("32da1bc33450a1c73d9e3f4ffcd11fde2866ba7ff0f228f4effb2052856ecd87", "297d674bdb512546f2c12c174600ea2ba91768dfe4f97bcb6767e39eb99db8b4");
  assert.deepEqual(k, { name: "3.9.68", style: "n/a", season: 2001, role: "official_base" });
  assert.equal(knownDatabase("00", "00"), null);
  assert.equal(seasonText(2017), "2017/18");
  assert.equal(seasonText(1999), "1999/00");
});

// The full run over many databases: CM_TEST_DBS=<folder> (e.g. the 69 databases of the project's Databases zips)
const DBS = process.env.CM_TEST_DBS;
test("every database under CM_TEST_DBS opens, reads whole and has a profile", { skip: DBS ? false : "set CM_TEST_DBS" }, () => {
  const dirs = findDatabases(DBS!);
  assert.ok(dirs.length > 0);
  for (const d of dirs) {
    const db = new Database(folderSource(d), schema);
    assert.deepEqual(db.check(), [], d);
    for (const n of db.tableNames()) { const t = db.table(n); if (t.length) t.read(t.length - 1); }
    const p = databaseProfile(d, schema);
    assert.ok(["ok", "warn", "no"].includes(p.games.bosman.status));
  }
});
