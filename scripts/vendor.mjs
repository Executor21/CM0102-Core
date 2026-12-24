// Copy the shared source of this library into an app:  node scripts/vendor.mjs <app folder> [parts: db,exe,save,scout,lib,titlecase] [folders for titlecase: a,b]
// db, exe, scout: the source folder src/<part> -> <app>/src/cm0102-core/<part> (db also brings text.ts, errors.ts and calc/dates.ts)
// save: the save/database reader (src without db, exe, scout) -> <app>/src/cm0102-core/ (TypeScript apps, e.g. CM Save Editor)
// lib: the compiled reader + scout parts (dist/src without db, exe) + schema -> <app>/lib/cm0102-core (JavaScript apps: CM Scout, CM3 Series Suite)
// The copy lands in <app>/src/cm0102-core/ and is never edited by hand: change it here, then run this again.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const app = process.argv[2];
if (!app) { console.error("usage: node scripts/vendor.mjs <app folder> [db,exe]"); process.exit(1); }
const parts = (process.argv[3] || "db,exe").split(",");
const tcDirs = (process.argv[4] || "src/renderer").split(",");
const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const version = JSON.parse(fs.readFileSync(path.join(here, "package.json"), "utf8")).version;
const SKIP = new Set(["db", "exe", "scout"]);
const dest = path.join(app, "src", "cm0102-core");
if (parts.includes("lib")) {
  const lib = path.join(app, "lib", "cm0102-core");
  fs.rmSync(lib, { recursive: true, force: true });
  fs.mkdirSync(path.join(lib, "dist"), { recursive: true });
  fs.cpSync(path.join(here, "dist", "src"), path.join(lib, "dist", "src"), { recursive: true, filter: (f) => !["db", "exe"].includes(path.basename(f)) || path.dirname(f) !== path.join(here, "dist", "src") });
  fs.cpSync(path.join(here, "schema"), path.join(lib, "schema"), { recursive: true });
  for (const f of ["LICENSE", "README.md", "package.json"]) fs.copyFileSync(path.join(here, f), path.join(lib, f));
  console.log(`cm0102-core ${version}: lib -> ${lib}`);
}
if (parts.includes("titlecase")) {
  // ui/titlecase.js (capital letters on every word of short labels) -> <app>/<folder>/titlecase.js, one file per window of the app
  for (const d of tcDirs) { fs.mkdirSync(path.join(app, d), { recursive: true }); fs.copyFileSync(path.join(here, "ui", "titlecase.js"), path.join(app, d, "titlecase.js")); console.log(`cm0102-core ${version}: titlecase -> ${path.join(app, d)}`); }
}
const src = parts.filter((p) => p !== "lib" && p !== "titlecase");
if (src.length) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const p of src) {
    if (p === "save") {
      for (const e of fs.readdirSync(path.join(here, "src"))) if (!SKIP.has(e)) fs.cpSync(path.join(here, "src", e), path.join(dest, e), { recursive: true });
      fs.cpSync(path.join(here, "schema"), path.join(dest, "schema"), { recursive: true });
      fs.copyFileSync(path.join(here, "LICENSE"), path.join(dest, "LICENSE"));
    } else fs.cpSync(path.join(here, "src", p), path.join(dest, p), { recursive: true });
    // db builds on the text and date code of the reader (src/db/text.ts, dates.ts): those three files come along, in their own places
    if (p === "db" && !parts.includes("save")) for (const f of ["text.ts", "errors.ts", "calc/dates.ts"]) { fs.mkdirSync(path.dirname(path.join(dest, f)), { recursive: true }); fs.copyFileSync(path.join(here, "src", f), path.join(dest, f)); }
  }
  fs.writeFileSync(path.join(dest, "VENDORED.md"), `# cm0102-core ${version}\n\nThis folder is a copy of the shared library cm0102-core (${src.join(", ")}). Do not edit it here:\nchange the library and run \`node scripts/vendor.mjs <app folder> ${src.join(",")}\` again.\n`);
  console.log(`cm0102-core ${version}: ${src.join(", ")} -> ${dest}`);
}
