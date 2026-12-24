// Copy the shared source of this library into an app:  node scripts/vendor.mjs <app folder> [parts: db,exe,save]
// The copy lands in <app>/src/cm0102-core/ and is never edited by hand: change it here, then run this again.
import fs from "fs";
import path from "path";
const app = process.argv[2];
if (!app) { console.error("usage: node scripts/vendor.mjs <app folder> [db,exe]"); process.exit(1); }
const parts = (process.argv[3] || "db,exe").split(",");
const here = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const version = JSON.parse(fs.readFileSync(path.join(here, "package.json"), "utf8")).version;
const dest = path.join(app, "src", "cm0102-core");
fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });
for (const p of parts) fs.cpSync(path.join(here, "src", p), path.join(dest, p), { recursive: true });
fs.writeFileSync(path.join(dest, "VENDORED.md"), `# cm0102-core ${version}\n\nThis folder is a copy of the shared library cm0102-core (${parts.join(", ")}). Do not edit it here:\nchange the library and run \`node scripts/vendor.mjs <app folder>\` again.\n`);
console.log(`cm0102-core ${version}: ${parts.join(", ")} -> ${dest}`);
