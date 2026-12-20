"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUPPORTED_SCHEMA_VERSIONS = void 0;
exports.scalarSize = scalarSize;
exports.loadSchema = loadSchema;
exports.recordLayout = recordLayout;
exports.ratingRule = ratingRule;
/*
 * schema.json of CM 01/02 Bosman Edition (packaging/schema.json, shipped in the game folder as game/schema.json).
 * It names every field of the database and save records, the tables, the parts of a save and the rating rule.
 * The library reads files only through it. An app may pass the schema.json of the player's own game folder
 * (loadSchema) or use the copy that comes with the library (defaultSchema in ./node).
 *
 * Version rule (schema.json "about"): an app of schema_version n reads every file of version n and ignores keys it
 * does not know. This library knows version 1.
 */
const errors_1 = require("./errors");
exports.SUPPORTED_SCHEMA_VERSIONS = [1];
const SCALAR_SIZE = { s8: 1, u8: 1, s16: 2, u16: 2, s32: 4, u32: 4, s64: 8, f32: 4, f64: 8 };
function scalarSize(t) { return SCALAR_SIZE[t]; }
/** Checks a parsed schema.json and returns it typed. Throws when its version is not one this library reads. */
function loadSchema(json) {
    const s = (typeof json === "string" ? JSON.parse(json) : json);
    if (!s || typeof s !== "object" || typeof s.schema_version !== "number" || !s.records || !s.tables || !s.save || !s.database)
        throw new errors_1.CMError("this is not a schema.json of CM 01/02 Bosman Edition", "schema_bad");
    if (!exports.SUPPORTED_SCHEMA_VERSIONS.includes(s.schema_version))
        throw new errors_1.CMError(`schema.json has schema version ${s.schema_version}; this library reads version ${exports.SUPPORTED_SCHEMA_VERSIONS.join(", ")}`, "schema_version");
    if (s.byte_order !== "little")
        throw new errors_1.CMError("schema.json: byte order is not little endian", "schema_bad");
    return s;
}
const layoutCache = new WeakMap();
/**
 * The layout of a record of the schema (records, or own_parts of a save, by name). Checks that the fields fit.
 *
 * schema.json from Bosman 0.8.10 on gives named_records: the same record with names for some of its unknown bytes
 * (nation_names_1: unknown_075 becomes several named fields). The layout takes the last (most complete) named record of
 * the record, so a table shows the named fields; the base record's field names that it split stay usable as aliases
 * (byName), so code written for an older schema.json still reads and writes the same bytes. `named: false` gives the
 * base record as it is.
 */
function recordLayout(schema, name, opts = {}) {
    const named = opts.named !== false;
    let cache = layoutCache.get(schema);
    if (!cache) {
        cache = new Map();
        layoutCache.set(schema, cache);
    }
    const ck = named ? name : name + "\u0000base";
    const hit = cache.get(ck);
    if (hit)
        return hit;
    const compile = (rname) => {
        const rec = schema.records[rname] ?? schema.save.own_parts[rname];
        if (!rec || typeof rec !== "object" || !Array.isArray(rec.fields))
            throw new errors_1.CMError(`schema.json has no record "${rname}"`, "schema_record");
        const fields = rec.fields.map((f) => {
            const one = f.type === "text" ? f.size : f.size / f.count;
            if (!Number.isInteger(one) || one <= 0 || f.offset + f.size > rec.size)
                throw new errors_1.CMError(`schema.json: field ${rname}.${f.name} does not fit its record`, "schema_bad");
            return { name: f.name, offset: f.offset, type: f.type, size: one, count: f.type === "text" ? 1 : f.count, target: f.target };
        });
        return { name, size: rec.size, fields, byName: new Map(fields.map((f) => [f.name, f])) };
    };
    let layout = compile(name);
    const list = named ? schema.named_records?.[name] : undefined;
    if (list && list.length) {
        const base = layout;
        const n = compile(list[list.length - 1]);
        if (n.size === base.size) {
            const byName = new Map(n.byName);
            for (const f of base.fields)
                if (!byName.has(f.name))
                    byName.set(f.name, f);
            layout = { name, size: n.size, fields: n.fields, byName, namedAs: list[list.length - 1] };
        }
    }
    cache.set(ck, layout);
    return layout;
}
/** The rating rule of the player table (save form), or null when the schema has none. */
function ratingRule(schema) {
    return schema.tables.player?.save?.ratings ?? null;
}
