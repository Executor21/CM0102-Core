import * as fs from "fs";
import * as path from "path";
import * as os from "os";

/** The game folder with the test saves and databases: CM_TEST_GAME, or the project's copy */
export const GAME = process.env.CM_TEST_GAME ?? "/mnt/project-files/Full Games Installation Folder/CM 01-02 Bosman Edition";
export const HAVE_GAME = fs.existsSync(GAME);
/** the test saves: CM_TEST_SAVES, else the .sav files of the game folder, else the project's Saves folder */
const SAVE_DIR = process.env.CM_TEST_SAVES ?? [GAME, "/mnt/project-files/Saves"].find((d) => fs.existsSync(d) && fs.readdirSync(d).some((f) => f.toLowerCase().endsWith(".sav")));
export const SAVES = SAVE_DIR ? fs.readdirSync(SAVE_DIR).filter((f) => f.toLowerCase().endsWith(".sav")).map((f) => path.join(SAVE_DIR, f)) : [];
export const DATA_DIRS = HAVE_GAME ? ["Data", "Data-3.9.60", "Data-3.9.65"].map((d) => path.join(GAME, "game", d)).filter((d) => fs.existsSync(path.join(d, "index.dat"))) : [];
export const FIXTURES = path.join(__dirname, "..", "..", "test", "fixtures");
export const skipNoGame = HAVE_GAME ? false : "test files not found (set CM_TEST_GAME)";

export function tmpDir(): string { return fs.mkdtempSync(path.join(os.tmpdir(), "cmcore-")); }
export function u8(b: Buffer): Uint8Array { return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); }
export function same(a: Uint8Array, b: Uint8Array): boolean { return Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength)); }
/** offsets where two equal-size arrays differ */
export function diffs(a: Uint8Array, b: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) out.push(i);
  return out;
}

const cache = new Map<string, Uint8Array>();
export function readCached(p: string): Uint8Array {
  let b = cache.get(p);
  if (!b) { b = u8(fs.readFileSync(p)); cache.set(p, b); }
  return b;
}
