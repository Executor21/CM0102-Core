// 2.7: Brazil can be chosen while its Champions Cup is switched off: Adapt and the check tell. Needs CM_CLEAN_DATA and the original cm0102.exe in the folder above it.
import { test } from "node:test"; import assert from "node:assert/strict"; import * as fs from "fs"; import * as os from "os"; import * as path from "path";
import { adaptApply } from "../../src/db/adapt";
import { edValidate } from "../../src/db/validate";
const CLEAN = process.env.CM_CLEAN_DATA || "", EXE = path.join(CLEAN, "..", "cm0102.exe");
test("2.7: Brazil off but not hidden is told by Adapt and by the check; hidden or on it is not", { skip: !CLEAN || !fs.existsSync(EXE) }, () => {
  for (const [leaguesOff, hideLeagues, bad] of [[["Brazil"], false, true], [["Brazil"], true, false], [["Greece"], false, false]] as const) {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "cmbr-")), r = adaptApply(CLEAN, out, {}, { gameData: CLEAN, exe: EXE, leaguesOff: [...leaguesOff], hideLeagues, full: true });
    assert.equal(r.report.some(l => l.startsWith("WARNING: the Brazilian Champions Cup")), bad); const c = edValidate(path.join(out, "Data")).find(x => x.id === "brazil_cup")!; assert.equal(c.count, bad ? 1 : 0); assert.equal(c.level, "warn"); fs.rmSync(out, { recursive: true, force: true });
  }
});
