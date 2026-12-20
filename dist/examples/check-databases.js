"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
/*
 * node dist/examples/check-databases.js <folder with databases> [report.md] [report.json]
 *
 * Opens every database under the folder (every folder with an index.dat) and checks that the library reads it whole:
 *   - index.dat and the files agree (Database.check), every table opens;
 *   - every field of every row reads (all tables, all rows);
 *   - every text decodes and encodes back to the same bytes;
 *   - every 25th row of every table written back with its own values changes no byte that matters (a text field may
 *     hold leftover bytes after its end byte: writing pads with 0, so only those may change);
 *   - its profile (profiles.ts): name, season, staff form, the exe that comes with it, and ok / warn / no for each game.
 * Prints one line a database and writes a Markdown and a JSON report.
 */
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const node_1 = require("../src/node");
const src_1 = require("../src");
const root = process.argv[2];
if (!root) {
    console.log("usage: node dist/examples/check-databases.js <folder> [report.md] [report.json]");
    process.exit(1);
}
const schema = (0, node_1.defaultSchema)();
const out = [];
function checkTable(t, r) {
    const L = t.layout;
    for (let row = 0; row < t.length; row++) {
        const bytes = t.rowBytes(row);
        for (const f of L.fields) {
            const v = t.get(row, f.name);
            r.values += f.count;
            if (f.type === "text") {
                const raw = bytes.subarray(f.offset, f.offset + f.size);
                const end = raw.indexOf(0) < 0 ? raw.length : raw.indexOf(0);
                const enc = (0, src_1.encodeTextBytes)(v);
                if (enc.length !== end || enc.some((b, i) => b !== raw[i]))
                    r.textMismatch++;
            }
        }
        if (row % 25 === 0) {
            const before = bytes.slice();
            const vals = L.fields.map((f) => t.get(row, f.name));
            L.fields.forEach((f, i) => t.set(row, f.name, vals[i]));
            const after = t.rowBytes(row);
            for (let i = 0; i < before.length; i++) {
                if (before[i] === after[i])
                    continue;
                const f = L.fields.find((x) => x.type === "text" && i >= x.offset && i < x.offset + x.size);
                const end = f ? before.subarray(f.offset, f.offset + f.size).indexOf(0) : -1;
                if (f && end >= 0 && i > f.offset + end)
                    r.setBackTail++;
                else
                    r.setBackBad++;
            }
            t.setRowBytes(row, before); // leave the bytes as they were
        }
    }
}
const dirs = (0, node_1.findDatabases)(root);
for (const dir of dirs) {
    const rel = path.relative(root, dir) || ".";
    const r = { folder: rel, ok: false, ms: 0, tables: 0, rows: 0, values: 0, textMismatch: 0, setBackBad: 0, setBackTail: 0, problems: [] };
    const t0 = Date.now();
    try {
        const db = (0, node_1.openDatabase)(dir, schema);
        for (const name of db.tableNames()) {
            const t = db.table(name);
            r.tables++;
            r.rows += t.length;
            checkTable(t, r);
        }
        const p = (0, node_1.databaseProfile)(dir, schema);
        r.problems = p.problems;
        const { names, ...rest } = p;
        r.profile = { ...rest, names: { original: names.original.missing.length, ownExe: names.ownExe ? names.ownExe.missing.length : null } };
        r.ok = r.textMismatch === 0 && r.setBackBad === 0;
    }
    catch (e) {
        r.error = e.message;
    }
    r.ms = Date.now() - t0;
    out.push(r);
    const p = r.profile;
    console.log([rel.padEnd(60).slice(0, 60), r.ok ? "read ok" : `FAIL ${r.error ?? ""}`, p ? `${p.season.text} ${p.known ? p.known.name : "-"}` : "",
        p ? `original ${p.games.original.status}, bosman ${p.games.bosman.status}` : "", `${r.ms} ms`].join(" | "));
}
const mark = { ok: "ok", warn: "warn", no: "no" };
const md = [];
md.push(`# cm0102-core: ${out.length} databases`, "");
md.push(`Read whole without a fault: ${out.filter((r) => r.ok).length} of ${out.length}. Values read: ${out.reduce((a, r) => a + r.values, 0).toLocaleString("en")}.`, "");
md.push("| Database | Read | Bosman name | Season | Dates for | Staff | Own exe | Original | Bosman |", "|---|---|---|---|---|---|---|---|---|");
for (const r of out) {
    const p = r.profile;
    md.push(`| ${r.folder} | ${r.ok ? "ok" : "FAIL " + (r.error ?? `text ${r.textMismatch}, set ${r.setBackBad}`)} | ${p?.known?.name ?? ""} | ${p ? `${p.season.text} (${p.season.source})` : ""} | ${p?.dataYear ?? ""} | ${p?.staffForm ?? ""} | ${p?.exe ? `${path.basename(p.exe.file)} (${p.exe.info.kind}${p.exe.info.startYear ? ", " + p.exe.info.startYear : ""})` : ""} | ${p ? mark[p.games.original.status] : ""} | ${p ? mark[p.games.bosman.status] : ""} |`);
}
md.push("", "## Notes per database", "");
for (const r of out) {
    const p = r.profile;
    if (!p)
        continue;
    const notes = [...p.games.original.notes.map((n) => `original ${n.level}: ${n.text}`), ...p.games.bosman.notes.map((n) => `bosman ${n.level}: ${n.text}`), ...r.problems.map((x) => `files: ${x}`)];
    if (!notes.length)
        continue;
    md.push(`**${r.folder}**`, "", ...notes.map((n) => `- ${n}`), "");
}
if (process.argv[3])
    fs.writeFileSync(process.argv[3], md.join("\n") + "\n");
if (process.argv[4])
    fs.writeFileSync(process.argv[4], JSON.stringify(out, null, 1));
const bad = out.filter((r) => !r.ok);
console.log(`\n${out.length - bad.length} of ${out.length} read whole${bad.length ? "; faults: " + bad.map((r) => r.folder).join(", ") : ""}`);
process.exitCode = bad.length ? 1 : 0;
