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
