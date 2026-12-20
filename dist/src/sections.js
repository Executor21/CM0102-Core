"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseSectionedPart = parseSectionedPart;
exports.sectionTable = sectionTable;
/*
 * Sectioned save parts (schema.json save.sectioned_parts, e.g. contract.dat and scout_manager.dat): a row of
 * sections, read in order. A section is a value, a count and its records, a fixed number of records, or a group
 * that repeats (schema.json save.sectioned_parts_note).
 */
const errors_1 = require("./errors");
const schema_1 = require("./schema");
const table_1 = require("./table");
const table_2 = require("./table");
function scalar(bytes, at, t) {
    return (0, table_1.readValue)(bytes, at, { type: t, size: (0, schema_1.scalarSize)(t) });
}
/** Reads the layout of a sectioned part. Throws when the bytes do not match the sections exactly. */
function parseSectionedPart(schema, partName, bytes) {
    const def = schema.save.sectioned_parts?.[partName];
    if (!def)
        throw new errors_1.CMError(`schema.json does not describe the part ${partName}`, "schema_part");
    let at = 0;
    const need = (n, what) => {
        if (at + n > bytes.length)
            throw new errors_1.CMError(`${partName}: the part ends inside ${what} (byte ${at})`, "section_bad");
    };
    const fieldOf = (siblings, ref) => {
        const [sec, field] = ref.split(".");
        const s = siblings.find((x) => x.name === sec);
        if (!s || !s.layout || s.recordsOffset === undefined || !s.rows)
            throw new errors_1.CMError(`${partName}: ${ref} is not before its use`, "section_bad");
        const f = s.layout.byName.get(field);
        if (!f)
            throw new errors_1.CMError(`${partName}: ${ref} is not a field`, "section_bad");
        return Number((0, table_1.readValue)(bytes, s.recordsOffset + f.offset, f));
    };
    const readList = (sections) => {
        const out = [];
        for (const s of sections) {
            const p = { name: s.name, offset: at, present: true };
            if (s.optional && at >= bytes.length) {
                p.present = false;
                out.push(p);
                continue;
            }
            if (s.if_field !== undefined && fieldOf(out, s.if_field) < (s.if_at_least ?? 0)) {
                p.present = false;
                out.push(p);
                continue;
            }
            if (s.value) {
                need((0, schema_1.scalarSize)(s.value), s.name);
                p.value = scalar(bytes, at, s.value);
                at += (0, schema_1.scalarSize)(s.value);
            }
            else {
                let n;
                if (s.count) {
                    need((0, schema_1.scalarSize)(s.count), s.name);
                    p.value = scalar(bytes, at, s.count);
                    n = Number(p.value);
                    at += (0, schema_1.scalarSize)(s.count);
                }
                else if (s.rows !== undefined)
                    n = s.rows;
                else if (s.count_field)
                    n = fieldOf(out, s.count_field);
                else
                    throw new errors_1.CMError(`${partName}: section ${s.name} has no count`, "section_bad");
                if (n < 0)
                    throw new errors_1.CMError(`${partName}: section ${s.name} has the count ${n}`, "section_bad");
                if (s.group) {
                    p.repeats = [];
                    for (let k = 0; k < n; k++)
                        p.repeats.push(readList(s.group));
                }
                else if (s.record) {
                    const L = (0, schema_1.recordLayout)(schema, s.record);
                    need(n * L.size, s.name);
                    p.layout = L;
                    p.recordsOffset = at;
                    p.rows = n;
                    at += n * L.size;
                }
            }
            out.push(p);
        }
        return out;
    };
    const sections = readList(def.sections);
    if (at !== bytes.length)
        throw new errors_1.CMError(`${partName}: ${bytes.length - at} bytes after the last section`, "section_bad");
    return { name: partName, sections, end: at };
}
/** A table over the records of one section (edits change the part's bytes in place) */
function sectionTable(part, bytes, section, onChange) {
    const s = typeof section === "string" ? part.sections.find((x) => x.name === section) : section;
    if (!s || !s.layout || s.recordsOffset === undefined || s.rows === undefined)
        throw new errors_1.CMError(`${part.name}: no records in section ${String(typeof section === "string" ? section : section.name)}`, "section_bad");
    return new table_2.Table(`${part.name}:${s.name}`, s.layout, [{ name: part.name, bytes, offset: s.recordsOffset, rows: s.rows, onChange }]);
}
