// Old databases (70-71): after Adapt every league place of the clean exe has its clubs. Needs env CM_RETRO_DATA (the 1970-71 Data folder) and CM_CLEAN_DATA (clean 3.9.68 Data), else skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { adaptPlan, adaptApply } from "../../src/db/adapt";
import { slotReport } from "../../src/db/reslot";

const RETRO = process.env.CM_RETRO_DATA, CLEAN = process.env.CM_CLEAN_DATA;
test("5.8: re-slot fills every league place of the clean exe for the nations that are played", { skip: !RETRO || !CLEAN }, () => {
  const plan = adaptPlan(RETRO!, CLEAN);
  assert.equal(plan.retro, true);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "reslot-")), dir = path.join(out, "o");
  const choices: Record<string, boolean> = {}; for (const it of plan.items) choices[it.id] = it.on;
  const r = adaptApply(RETRO!, dir, choices, { gameData: CLEAN, full: true, text: false });
  assert.ok(r.report.some(l => l.startsWith("RESLOT done")));
  const nations = plan.leagues.filter(l => l.playable).map(l => l.nation).filter(n => !/^(brazil|united states)$/i.test(n));
  const rep = slotReport(path.join(dir, "Data"), CLEAN!, nations);
  const short = rep.filter(x => x.have < x.want && /^(Finnish|Portuguese|Japanese J|Northern Irish|Irish|Turkish|Scottish|English|Italian)/.test(x.league));
  assert.deepEqual(short, []);
  fs.rmSync(out, { recursive: true, force: true });
});

// The Leinster Senior Cup of the exe has 16 places: 4 clubs of the Leinster Senior League and every Premier/First Division club whose stadium is in Leinster.
// A 13th club is written past the end of the table (0x636a80) and Windows closes the game without a message; the count is read from the FILES, not from the report.
test("exactly 12 Premier and First Division clubs of Ireland play in Leinster", { skip: !RETRO || !CLEAN }, () => {
  const plan = adaptPlan(RETRO!, CLEAN);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "leinster-")), dir = path.join(out, "o");
  const choices: Record<string, boolean> = {}; for (const it of plan.items) choices[it.id] = it.on;
  adaptApply(RETRO!, dir, choices, { gameData: CLEAN, full: true, text: false });
  const rd = (f: string) => fs.readFileSync(path.join(dir, "Data", f)), club = rd("club.dat"), comp = rd("club_comp.dat"), st = rd("stadium.dat"), ct = rd("city.dat");
  const text = (b: Buffer, o: number) => { const s = b.toString("latin1", o, o + 51); return s.slice(0, (s + "\0").indexOf("\0")); };
  let leinster = 0, clubs = 0;
  for (let o = 0; o + 581 <= club.length; o += 581) {
    const d = club.readInt32LE(o + 87); if (d < 0 || !/^Irish (Premier|First) Division$/.test(text(comp, d * 107 + 4))) continue;
    clubs++;
    const s = club.readInt32LE(o + 0x69); if (s < 0) continue;
    const c = st.readInt32LE(s * 78 + 0x38); if (c < 0) continue;
    if (/^(Dubl.*|Bray|Longford|Dundalk|Drogheda|Athlone|Kilkenny)$/.test(text(ct, c * 56 + 4))) leinster++;
  }
  assert.equal(clubs, 22);
  assert.equal(leinster, 12);
  fs.rmSync(out, { recursive: true, force: true });
});

// bra_cup..cpp 974: the Brazilian Cup needs 5 National First Division clubs in the state championships after the best club of each state has left the list.
test("the state championships of Brazil hold enough National First Division clubs for the Brazilian Cup", { skip: !RETRO || !CLEAN }, () => {
  const plan = adaptPlan(RETRO!, CLEAN);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "bracup-")), dir = path.join(out, "o");
  const choices: Record<string, boolean> = {}; for (const it of plan.items) choices[it.id] = it.on;
  adaptApply(RETRO!, dir, choices, { gameData: CLEAN, full: true, text: false });
  const club = fs.readFileSync(path.join(dir, "Data", "club.dat")), comp = fs.readFileSync(path.join(dir, "Data", "club_comp.dat"));
  const name = (i: number) => { const s = i < 0 ? "" : comp.toString("latin1", i * 107 + 4, i * 107 + 55); return s.slice(0, (s + "\0").indexOf("\0")); };
  const best = new Map<number, { rep: number; first: boolean }>(); let firstDiv = 0;
  for (let o = 0; o + 581 <= club.length; o += 581) {
    const state = club.readInt32LE(o + 96); if (!/^Brazilian .* State Championship$/.test(name(state))) continue;
    const first = name(club.readInt32LE(o + 87)) === "Brazilian National First Division", rep = club.readInt16LE(o + 128), b = best.get(state);
    if (first) firstDiv++;
    if (!b || rep > b.rep) best.set(state, { rep, first });
  }
  assert.equal(best.size, 12);
  assert.ok(firstDiv - [...best.values()].filter(b => b.first).length >= 5, `${firstDiv} First Division clubs in the state championships`);
  fs.rmSync(out, { recursive: true, force: true });
});

// The makers of 70-71 exchanged the names: the row "West Germany" holds the clubs and "Germany" is empty (the same for Soviet Union / Russia).
test("1.8: West Germany and the Soviet Union play in the leagues of Germany and Russia with their own clubs", { skip: !RETRO || !CLEAN }, () => {
  const plan = adaptPlan(RETRO!, CLEAN, undefined, true);
  assert.deepEqual(plan.oldNations.map(o => `${o.old}>${o.main}`).sort(), ["Soviet Union>Russia", "West Germany>Germany"]);
  for (const n of ["Germany", "Russia"]) assert.equal(plan.leagues.find(l => l.nation === n)?.playable, true);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "oldnat-")), dir = path.join(out, "o");
  const choices: Record<string, boolean> = {}; for (const it of plan.items) choices[it.id] = it.on;
  adaptApply(RETRO!, dir, choices, { gameData: CLEAN, full: true, text: false, playOld: true });
  assert.deepEqual(slotReport(path.join(dir, "Data"), CLEAN!, ["Germany", "Russia"]).filter(x => x.have < x.want), []);
  const rd = (f: string) => fs.readFileSync(path.join(dir, "Data", f)), club = rd("club.dat"), comp = rd("club_comp.dat"), nation = rd("nation.dat");
  const text = (b: Buffer, o: number) => { const s = b.toString("latin1", o, o + 51); return s.slice(0, (s + "\0").indexOf("\0")); };
  const nationOf = (name: string) => { for (let o = 0; o < nation.length; o += 290) if (text(nation, o + 4) === name) return o / 290; return -1; };
  const retro = fs.readFileSync(path.join(RETRO!, "nation.dat"));
  for (const [league, main, old] of [["German First Division", "Germany", "West Germany"], ["Russian Premier Division", "Russia", "Soviet Union"]]) {
    let own = 0, all = 0;
    for (let o = 0; o + 581 <= club.length; o += 581) {
      const d = club.readInt32LE(o + 87); if (d < 0 || text(comp, d * 107 + 4) !== league) continue;
      all++; const n = club.readInt32LE(o + 83); if (text(retro, n * 290 + 4) === old && nationOf(main) === n) own++;
    }
    assert.ok(all >= 16, `${league}: ${all}`); assert.equal(own, all);
  }
  fs.rmSync(out, { recursive: true, force: true });
});
