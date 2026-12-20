import test from "node:test";
import assert from "node:assert/strict";
import { decodeText, encodeTextBytes, writeText, canEncodeText, CMError } from "../src";

for (const enc of ["windows-1252"] as const) {
  test(`text (${enc}): every byte 1-255 decodes to one character and encodes back to itself`, () => {
    const all = Uint8Array.from({ length: 255 }, (_, i) => i + 1);
    const s = decodeText(all, 0, all.length, enc);
    assert.equal([...s].length, 255);
    assert.deepEqual(encodeTextBytes(s, enc), all);
  });
}

test("text: Windows-1252, as the game's files (0.1.1)", () => {
  assert.equal(decodeText(Uint8Array.from([0x8a, 0x75, 0x70, 0x75, 0x74])), "Šuput");
  assert.equal(decodeText(Uint8Array.from([0x50, 0x61, 0x77, 0x65, 0xb3])), "Pawe³");
  assert.equal(decodeText(Uint8Array.from([0x4f, 0x92, 0x42])), "O’B");
  assert.deepEqual(encodeTextBytes("Šš"), Uint8Array.from([0x8a, 0x9a]));
  assert.equal(canEncodeText("Čech"), false);
  assert.equal(canEncodeText("Ελλάδα"), false);
  assert.throws(() => encodeTextBytes("Ελλάδα"), CMError);
});

test("text: a field ends at its first 0 byte; writing pads with 0 and checks the length", () => {
  const b = Uint8Array.from([65, 66, 0, 67, 68]);
  assert.equal(decodeText(b, 0, 5), "AB");
  writeText(b, 0, 5, "xyzw");
  assert.deepEqual(b, Uint8Array.from([120, 121, 122, 119, 0]));
  assert.throws(() => writeText(b, 0, 5, "abcde"), /at most 4/);
  writeText(b, 0, 5, "abcde", { fill: true });
  assert.equal(decodeText(b, 0, 5), "abcde");
});
