"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_test_1 = __importDefault(require("node:test"));
const strict_1 = __importDefault(require("node:assert/strict"));
const src_1 = require("../src");
for (const enc of ["windows-1252"]) {
    (0, node_test_1.default)(`text (${enc}): every byte 1-255 decodes to one character and encodes back to itself`, () => {
        const all = Uint8Array.from({ length: 255 }, (_, i) => i + 1);
        const s = (0, src_1.decodeText)(all, 0, all.length, enc);
        strict_1.default.equal([...s].length, 255);
        strict_1.default.deepEqual((0, src_1.encodeTextBytes)(s, enc), all);
    });
}
(0, node_test_1.default)("text: Windows-1252, as the game's files (0.1.1)", () => {
    strict_1.default.equal((0, src_1.decodeText)(Uint8Array.from([0x8a, 0x75, 0x70, 0x75, 0x74])), "Šuput");
    strict_1.default.equal((0, src_1.decodeText)(Uint8Array.from([0x50, 0x61, 0x77, 0x65, 0xb3])), "Pawe³");
    strict_1.default.equal((0, src_1.decodeText)(Uint8Array.from([0x4f, 0x92, 0x42])), "O’B");
    strict_1.default.deepEqual((0, src_1.encodeTextBytes)("Šš"), Uint8Array.from([0x8a, 0x9a]));
    strict_1.default.equal((0, src_1.canEncodeText)("Čech"), false);
    strict_1.default.equal((0, src_1.canEncodeText)("Ελλάδα"), false);
    strict_1.default.throws(() => (0, src_1.encodeTextBytes)("Ελλάδα"), src_1.CMError);
});
(0, node_test_1.default)("text: a field ends at its first 0 byte; writing pads with 0 and checks the length", () => {
    const b = Uint8Array.from([65, 66, 0, 67, 68]);
    strict_1.default.equal((0, src_1.decodeText)(b, 0, 5), "AB");
    (0, src_1.writeText)(b, 0, 5, "xyzw");
    strict_1.default.deepEqual(b, Uint8Array.from([120, 121, 122, 119, 0]));
    strict_1.default.throws(() => (0, src_1.writeText)(b, 0, 5, "abcde"), /at most 4/);
    (0, src_1.writeText)(b, 0, 5, "abcde", { fill: true });
    strict_1.default.equal((0, src_1.decodeText)(b, 0, 5), "abcde");
});
