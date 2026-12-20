"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.neededNameHash = neededNameHash;
exports.neededNameText = neededNameText;
exports.neededNames = neededNames;
exports.checkNeededNames = checkNeededNames;
const text_1 = require("./text");
const sha256_1 = require("./sha256");
const neededNames_1 = require("./data/neededNames");
/** The hash that schema.json needed_names uses for a name */
function neededNameHash(name) {
    const b = (0, text_1.encodeTextBytes)(name);
    for (let i = 0; i < b.length; i++)
        if (b[i] >= 0x41 && b[i] <= 0x5a)
            b[i] += 0x20;
    return (0, sha256_1.sha256Hex)(b).slice(0, 16);
}
/** The text of a needed-name hash, or the hash itself when it is not known */
function neededNameText(hash) { return neededNames_1.NEEDED_NAME_TEXT[hash] ?? hash; }
const cache = new WeakMap();
/** Every entry of schema.json needed_names; [] when the schema has none (schema.json before Bosman 0.8.10) */
function neededNames(schema) {
    const hit = cache.get(schema);
    if (hit)
        return hit;
    const nn = schema.needed_names;
    const out = [];
    for (const [table, list] of Object.entries(nn?.tables ?? {}))
        for (const e of list)
            out.push({ table, key: e.key, hashes: e.names, names: e.names.map(neededNameText), why: e.why });
    cache.set(schema, out);
    return out;
}
/**
 * Checks that the data has a row for every needed name. `why` picks the reasons (default: "load", the names whose
 * absence stops a load). `exeNames` (exeNeededNames of the exe in use, same order as neededNames(schema)) replaces the
 * original names by those that exe looks for; null or left out: the original cm0102.exe 3.9.68.
 */
function checkNeededNames(t, schema, opts = {}) {
    const why = opts.why ?? ["load"];
    const all = neededNames(schema);
    const have = new Map();
    const hashesOf = (table) => {
        let s = have.get(table);
        if (s)
            return s;
        s = new Set();
        let tb = null;
        try {
            tb = t.table(table);
        }
        catch {
            tb = null;
        }
        if (tb && tb.hasField("name")) {
            const skip = opts.skipRows?.[table];
            for (let r = 0; r < tb.length; r++)
                if (!skip || !skip(r))
                    s.add(neededNameHash(tb.get(r, "name")));
        }
        have.set(table, s);
        return s;
    };
    const res = { checked: 0, missing: [], notLookedFor: [], renamed: [] };
    all.forEach((entry, i) => {
        if (!entry.why.some((w) => why.includes(w)))
            return;
        res.checked++;
        const rows = hashesOf(entry.table);
        const exe = opts.exeNames ? opts.exeNames[i] : null;
        if (exe && exe.length === 0) {
            res.notLookedFor.push(entry);
            return;
        }
        const lookedFor = exe ?? entry.names;
        const hashes = exe ? exe.map(neededNameHash) : entry.hashes;
        if (!hashes.some((h) => rows.has(h))) {
            res.missing.push({ entry, lookedFor });
            return;
        }
        if (exe && !exe.every((n) => entry.hashes.includes(neededNameHash(n))))
            res.renamed.push({ entry, lookedFor });
    });
    return res;
}
