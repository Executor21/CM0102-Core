// Core tests: the save/database tests (tsc, dist/) and the "db" tests (esbuild bundle, dist-test/).
import { build } from "esbuild";
import { execSync } from "child_process";
import fs from "fs";
const run = c => execSync(c, { stdio: "inherit" });
run("npx tsc -p .");
fs.rmSync("dist-test", { recursive: true, force: true });
const tests = fs.readdirSync("test/db").filter(f => f.endsWith(".test.ts")).map(f => "test/db/" + f);
await build({ entryPoints: tests, outdir: "dist-test", bundle: true, platform: "node", format: "cjs", target: "node22", external: ["exceljs", "electron"], logLevel: "warning" });
let bad = 0;
for (const c of ["node --test dist/test/*.test.js", "node --test dist-test/*.test.js"]) { try { run(c); } catch { bad++; } }
process.exit(bad ? 1 : 0);
