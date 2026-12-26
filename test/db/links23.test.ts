// The list of links in db/links.ts is the one of schema/schema.json.
import { test } from "node:test"; import assert from "node:assert/strict"; import * as fs from "fs"; import * as path from "path";
import { LINKS, moveLinks } from "../../src/db/links";
const FILE: Record<number, string> = { 0: "club.dat", 1: "nat_club.dat", 4: "nation.dat", 5: "stadium.dat", 7: "officials.dat", 11: "staff_comp.dat", 12: "club_comp.dat", 16: "nation_comp.dat", 17: "staff_history.dat", 18: "staff_comp_history.dat", 19: "club_comp_history.dat", 20: "nation_comp_history.dat", 21: "city.dat" };
test("2.3: links.ts names every link to a stadium, city and club that the schema knows outside staff.dat", () => {
  const s = JSON.parse(fs.readFileSync(path.join(process.cwd(), "schema/schema.json"), "utf8")), show = (a: string[]) => [...a].sort();
  for (const target of ["stadium", "city", "club"] as const) {
    const want: string[] = [];
    for (const t of Object.values<any>(s.tables)) for (const id of t.database?.table_ids ?? []) if (FILE[id]) { const r = s.records[t.database.record], at = r.fields.filter((f: any) => f.target === target).flatMap((f: any) => Array.from({ length: f.count }, (_, k) => f.offset + 4 * k)); if (at.length) want.push(`${FILE[id]} ${r.size} ${at}`); }
    assert.deepEqual(show(LINKS[target].map(p => `${p.file} ${p.size} ${p.at}`)), show(want), target);
  }
  const b = Buffer.alloc(24); b.writeInt32LE(5, 4); b.writeInt32LE(9, 16); assert.equal(moveLinks(b, { file: "", size: 12, at: [4] }, v => v > 6 ? v - 1 : v), 1); assert.equal(b.readInt32LE(16), 8); assert.equal(b.readInt32LE(4), 5);
});
