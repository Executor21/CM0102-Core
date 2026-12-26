// Core 2.2: old nations, clubs without a nation, places in the European cups. Needs env CM_CLEAN_DATA (clean 3.9.68 Data), else skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as api from "../../src/db/api";
import { Database } from "../../src/db/database";
import * as S from "../../src/db/schema";

const CLEAN = process.env.CM_CLEAN_DATA, skip = !CLEAN, NATION = S.NATION_SIZE, CLUB = S.CLUB_SIZE;
const copy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "cm22-")); fs.cpSync(CLEAN!, d, { recursive: true }); return d; };
const nationOf = (db: Database, club: string) => { const c = db.clubNames.indexOf(club); assert.ok(c >= 0, club); return db.nationName(db.cbuf.readInt32LE(c * CLUB + S.C_NATION)); };
/** clubs and people of a nation, counted apart from its counters */
const count = (db: Database, nation: string) => { const n = db.nations.indexOf(nation); let clubs = 0, people = 0; for (let c = 0; c < db.nDom; c++) if (db.cbuf.readInt32LE(c * CLUB + S.C_NATION) === n) clubs++; for (let s = 0; s < db.nStaff; s++) if (db.sbuf.readInt32LE(s * db.L.size + S.S_NATION1) === n) people++; return { clubs, people, says: [db.nbuf.readInt16LE(n * NATION + S.N_CLUBS), db.nbuf.readInt32LE(n * NATION + S.N_STAFF)] }; };
/** winners of a competition of national teams: year -> nation */
const winners = (d: string, comp: RegExp) => { const db = new Database(d), h = fs.readFileSync(path.join(d, "nation_comp_history.dat")), nc = fs.readFileSync(path.join(d, "nation_comp.dat")), out = new Map<number, string>(); for (let o = 0; o < h.length; o += 26) { const c = h.readInt32LE(o + 4) - db.comps.length, name = c < 0 ? "" : nc.toString("latin1", c * 107 + 4, c * 107 + 55).split("\0")[0]; if (!comp.test(name)) continue; const t = h.readInt32LE(o + 10) - db.nDom; out.set(h.readUInt16LE(o + 8), db.nationName(t % db.nations.length)); } return out; };

test("2.2: the clean database can bring six old nations back", { skip }, () => {
  const l = api.oldNationChoices(CLEAN!); assert.deepEqual(l.map(c => c.key + " " + c.state), ["soviet ready", "west ready", "east ready", "czechoslovakia ready", "yugoslavia ready", "zaire ready"]);
  assert.equal(l[0].parts.length, 14); assert.equal(l[2].place, "Finland"); assert.equal(l[3].place, "South Korea"); assert.equal(l[4].place, "Croatia");
});
test("2.2: Soviet Union with everybody, titles by year, counters right", { skip }, () => {
  const d = copy(), was = new Database(d), r0 = count(was, "Russia"), u0 = count(was, "Ukraine"); let told: any[] = [], euro: string | null = "";
  const r = api.writeOldNation(d, { key: "soviet", merge: true, rename: true }, (x, e) => { told = x; euro = e; }), db = new Database(d), s = count(db, "Soviet Union");
  assert.ok(told.some(x => x.kind === "nation" && x.from === "Russia" && x.to === "Soviet Union")); assert.ok(told.some(x => x.from === "Soviet Union" && x.to === "Russia")); assert.ok(euro && /\*Soviet Union/.test(euro) && !/\*Ukraine/.test(euro));
  assert.equal(nationOf(db, "Dinamo Kiev"), "Soviet Union"); assert.equal(s.clubs, r0.clubs + r.clubs); assert.ok(r.people >= u0.people && s.people >= r0.people + r.people);
  for (const n of ["Soviet Union", "Ukraine", "Russia"]) { const c = count(db, n); assert.deepEqual([c.clubs, c.people], c.says, n); } assert.deepEqual([count(db, "Ukraine").clubs, count(db, "Ukraine").people], [0, 0]);
  assert.ok(db.comps.includes("Soviet Top League") && !db.comps.includes("Russian Premier Division")); assert.throws(() => api.writeOldNation(d, { key: "soviet", merge: true }), /already/);
});
test("2.2: West Germany keeps the titles until 1990, Germany those after it, and East Germany has its clubs", { skip }, () => {
  const d = copy(); api.writeOldNation(d, { key: "west", rename: true }); const r = api.writeOldNation(d, { key: "east" }), db = new Database(d), w = winners(d, /^FIFA World Cup$/);
  for (const y of [1954, 1974, 1990]) assert.equal(w.get(y), "West Germany", String(y)); assert.equal(winners(d, /^European Football Championship$/).get(1996), "Germany");
  assert.equal(r.source, "West Germany"); assert.equal(nationOf(db, "FC Hansa Rostock"), "East Germany"); assert.equal(nationOf(db, "FC Bayern München"), "West Germany"); assert.equal(db.nbuf.readInt32LE(db.nations.indexOf("East Germany") * NATION + 113), db.nbuf.readInt32LE(db.nations.indexOf("West Germany") * NATION + 113));
});
test("2.2: Kastoria is Greek again and only once", { skip }, () => {
  const d = copy(), l = api.clubsWithoutNation(d), k = l.find(c => c.name === "Kastoria")!, n = count(new Database(d), "Greece"); assert.deepEqual([k.nation, k.why], ["Greece", "titles"]); assert.ok(l.length > 1500);
  assert.throws(() => api.wakeClubs(d, [{ club: k.id, nation: "Atlantis" }]), /not in the database/); assert.throws(() => api.wakeClubs(d, [{ club: k.id, nation: "Soviet Union" }]), /switched off/);
  api.wakeClubs(d, [{ club: k.id, nation: "Greece" }]); const db = new Database(d), g = count(db, "Greece"); assert.equal(nationOf(db, "Kastoria"), "Greece"); assert.equal(g.clubs, n.clubs + 1); assert.equal(g.says[0], n.says[0] + 1); assert.ok(db.cbuf.readInt16LE(k.id * CLUB + S.C_REP) > 0);
  assert.equal(api.clubsWithoutNation(d).length, l.length - 1); assert.throws(() => api.wakeClubs(d, [{ club: k.id, nation: "Greece" }]), /has a nation already/);
});
test("2.2: the European cups fill up, with the numbers of the game or with new ones", { skip }, () => {
  assert.deepEqual(api.europeanPlaces(new Array(51).fill(20)).rounds, [16, 18, 19, 18]); assert.equal(api.euroPlacesPatch(new Database(CLEAN!)).patch, null);
  const d = copy(); for (const key of ["soviet", "yugoslavia"]) api.writeOldNation(d, { key, merge: true }); const e = api.euroPlacesPatch(new Database(d)); assert.equal(e.short, false); assert.ok(e.patch && e.patch.bytes.length > 0);
});
