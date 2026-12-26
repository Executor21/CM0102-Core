// Core 2.6: Promotion And Relegation, and Cups. Needs env CM_CLEAN_DATA for what reads the database, CM_CLEAN_EXE for the bytes; else skipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as api from "../../src/db/api";
import * as DATA from "../../src/db/compsdata.json";
import * as SIZES from "../../src/db/sizesdata.json";

const CLEAN = process.env.CM_CLEAN_DATA, EXE = process.env.CM_CLEAN_EXE, D: any = (DATA as any).default ?? DATA, Z: any = (SIZES as any).default ?? SIZES, ROW = 49;
type B = { at: number; old: string; new: string };
const len = (b: B) => b.old.length / 2, touch = (x: B[], y: B[]) => x.some(p => y.some(q => p.at < q.at + len(q) && q.at < p.at + len(p)));
const cupBytes = (key: string): B[] => D.cups[key].shapes.flatMap((s: any) => [{ at: s.at, old: s.old, new: s.new }, ...s.extra]);

test("2.6: the bytes fit the original exe", { skip: !EXE }, () => {
  const b = fs.readFileSync(EXE!), fits = (l: B[], who: string) => { for (const x of l) { assert.equal(b.subarray(x.at, x.at + len(x)).toString("hex"), x.old, `${who} ${x.at.toString(16)}`); assert.equal(x.old.length, x.new.length); } };
  for (const [n, p] of Object.entries<any>(D.places)) for (const o of p.options) fits(o.bytes, n); for (const n of Object.keys(D.cups)) { fits(cupBytes(n), n); if (D.cups[n].off !== undefined) assert.equal(b[D.cups[n].off], 0x74, n); }
  for (const g of api.germanCupFilling(new Map([["GerCup", { shape: 1 }]]), ["Germany"])!.bytes) assert.equal(b.subarray(g.at, g.at + 4).toString("hex"), g.old);
});
test("2.6: what goes down comes up, and no part touches another", () => {
  const parts: [string, B[]][] = [...Object.entries<any>(D.places).map(([n, p]) => ["places " + n, p.options.flatMap((o: any) => o.bytes)] as [string, B[]]), ...Object.keys(D.cups).map(n => ["cup " + n, cupBytes(n)] as [string, B[]]), ...Object.entries<any>(Z).map(([n, p]) => ["sizes " + n, p.bytes] as [string, B[]])], hits: string[] = [];
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (touch(parts[i][1], parts[j][1])) hits.push(`${parts[i][0]} - ${parts[j][0]}`);
  assert.deepEqual(hits, ["places Italy - sizes Italy"]);   // the one byte of the Italian Cup: both write the same value
  const one = (l: B[]) => l.find(b => D.places.Italy.options[0].bytes.some((x: B) => x.at === b.at))!; assert.equal(one(Z.Italy.bytes).new, D.places.Italy.options[0].bytes.find((x: B) => x.at === one(Z.Italy.bytes).at).new);
  for (const [n, p] of Object.entries<any>(D.places)) for (const places of [p.game, ...p.options.map((o: any) => o.places)]) if (!["Croatia", "Belgium"].includes(n)) for (let i = 1; i < places.length; i++) { const [up, po] = places[i], [, , down, out] = places[i - 1]; assert.equal(up + (po && !down ? 1 : 0), out, `${n} ${i}`); if (down) assert.ok(po || n === "Holland", n); }
});
test("2.6: a patch for every option of every nation, nothing for the game's own", () => {
  for (const n of Object.keys(D.places)) { D.places[n].options.forEach((_: any, i: number) => { const p = api.placePatch(n, i)!; assert.equal(api.placeOn(n, [p]), i, n); }); assert.equal(api.placePatch(n, -1), null); assert.equal(api.placeOn(n, []), -1); }
  assert.throws(() => api.placePatch("England", 9), /no such rules/); assert.throws(() => api.placePatch("Wales", 0), /cannot change/);
});
test("2.6: the table of a cup gets what was chosen and nothing else", () => {
  const s = D.cups.EngFaCup.shapes[0], n = s.rounds.length, was = Buffer.from(s.new, "hex"), row = (b: Buffer, i: number) => b.subarray(s.table + i * ROW, s.table + (i + 1) * ROW), formats = Array(n).fill("game"); formats[2] = "single"; formats[n - 2] = "legs";
  const p = api.cupPatch("EngFaCup", { formats })!, b = Buffer.from(p.bytes[0].new, "hex"); assert.equal(p.bytes[0].at, s.at); assert.ok(b.subarray(0, s.table).equals(was.subarray(0, s.table)));
  for (let i = 0; i < n; i++) assert.equal(row(b, i).equals(row(was, i)), i !== 2 && i !== n - 2, String(i)); assert.equal(row(b, 2).readUInt16LE(6) & 3, 3); assert.equal(row(b, 2)[25], 0); assert.equal(row(b, n - 2)[26], 2); assert.equal(row(b, n - 2).readInt32LE(12), 0);
  const money = s.rounds.map((_: any, i: number) => [i * 1000, i]) as [number, number][], m = Buffer.from(api.cupPatch("EngFaCup", { money })!.bytes[0].new, "hex"); for (let i = 0; i < n; i++) assert.deepEqual([row(m, i).readInt32LE(32), row(m, i).readInt32LE(36)], money[i]);
  assert.equal(api.cupPatch("EngFaCup", {}), null); assert.equal(api.cupPatch("EngFaCup", { formats: Array(n).fill("game") }), null);
});
test("2.6: what was not played is refused", () => {
  const n = D.cups.EngFaCup.shapes[0].rounds.length; assert.throws(() => api.cupPatch("EngFaCup", { off: true }), /cannot be taken out/); assert.throws(() => api.cupPatch("EngFaTrophy", { off: true }), /cannot be taken out/); assert.throws(() => api.cupPatch("EuroCup", { off: true }), /cannot change/);
  assert.throws(() => api.cupPatch("EngFaCup", { formats: ["legs"] }), /rounds/); assert.throws(() => api.cupPatch("EngFaCup", { shape: 3 }), /no such number/); assert.throws(() => api.cupPatch("EngFaCup", { money: Array(n).fill([-1, 0]) }), /whole number/); assert.throws(() => api.cupPatch("EngFaCup", { money: [[1, 1]] }), /rounds/);
  assert.deepEqual(api.cupPatch("EngCharity", { off: true })!.bytes, [{ at: D.cups.EngCharity.off, old: "74", new: "eb" }]);
  let tight = 0; for (const [k, c] of Object.entries<any>(D.cups)) c.shapes[0].rounds.forEach((r: number[], i: number) => { if (r[2] >= 10) return; tight++; const f = Array(c.shapes[0].rounds.length).fill("game"); f[i] = "legs"; assert.throws(() => api.cupPatch(k, { formats: f }), /no room/, k); }); assert.ok(tight > 0);
});
test("2.6: the German Cup takes as many lower clubs as the two divisions leave", () => {
  const of = (shape: number, sized: string[]) => { const p = api.germanCupFilling(new Map([["GerCup", shape ? { shape } : {}]]), sized); return p ? Buffer.from(p.bytes[0].new, "hex").readUInt32LE(0) / 6 : 28; };
  assert.deepEqual([of(0, []), of(0, ["Germany"]), of(1, []), of(1, ["Germany"])], [28, 26, 92, 90]);
});
test("2.6: the window gets every nation and cup of the clean database", { skip: !CLEAN }, () => {
  const p = api.placeChoices(CLEAN!, []), c = api.cupChoices(CLEAN!, [], []); assert.equal(p.length, 20); assert.equal(c.length, 51); assert.ok([...p, ...c].every(x => !x.why)); assert.ok(p.every(x => x.on === -1)); assert.ok(c.every(x => !x.changed && x.shapes.every(s => !s.why)));
  const fa = c.find(x => x.key === "EngFaCup")!; assert.equal(fa.shapes[0].rounds[fa.shapes[0].rounds.length - 1].round, -3); assert.ok(!fa.canStop); assert.ok(fa.shapes[0].rounds.every(r => r.formats[0] === "game" && r.money.every(m => m >= 0)));
});
