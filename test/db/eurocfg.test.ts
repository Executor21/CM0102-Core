import { test } from "node:test";
import * as assert from "node:assert";
import { filterEuroCfg } from "../../src/db/eurocfg";

const N = [{ name: "england", clubs: 20 }, { name: "germany", clubs: 0 }, { name: "west germany", clubs: 18 }, { name: "slovakia", clubs: 5 }, { name: "czechoslovakia", clubs: 9 }, { name: "spain", clubs: 0 }];
test("euro.cfg: only headers with exactly one nation that has clubs stay", () => {
  const raw = "*England\r\nArsenal\r\nChelsea\r\n\r\n*West Germany\r\nBayern\r\n*Czechoslovakia\r\nSparta\r\n*Spain\r\nReal\r\n*Nowhere\r\nX\r\n";
  const r = filterEuroCfg(raw, N);
  assert.strictEqual(r.kept, 1);
  assert.strictEqual(r.dropped.length, 4);
  assert.ok(r.text.startsWith("*England\r\nArsenal"));
  assert.ok(!/Bayern|Sparta|Real|X\r/.test(r.text));
});
test("euro.cfg: a file with no safe header becomes empty (the game then reads nothing)", () => {
  assert.strictEqual(filterEuroCfg("*Spain\nReal\n", N).text, "");
});
