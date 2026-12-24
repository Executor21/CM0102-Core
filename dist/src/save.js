"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SaveGame = exports.GAME_DATE_OFFSET = void 0;
/*
 * A saved game: the container (container.ts) and its tables as schema.json names them.
 *
 *   const save = SaveGame.open(bytes, schema);
 *   const players = save.table("player");
 *   players.get(0, "current_ability");
 *   save.table("staff").set(5, "wage", 12000);
 *   const out = save.toBytes();          // only the changed parts differ from the file read
 */
const errors_1 = require("./errors");
const container_1 = require("./container");
const schema_1 = require("./schema");
const table_1 = require("./table");
const sections_1 = require("./sections");
const text_1 = require("./text");
/** general.dat holds the game's date after 3,944 bytes (from CM Scout, which reads it there; not in schema.json) */
exports.GAME_DATE_OFFSET = 3944;
class SaveGame {
    constructor(container, schema, opts = {}) {
        this.schema = schema;
        this.problems = [];
        this.tables = new Map();
        /** set when the save names another schema version than the schema in use and the caller allowed it */
        this.schemaMismatch = null;
        this.container = container;
        const mark = schema.save.schema_mark.part;
        if (container.has(mark)) {
            const L = (0, schema_1.recordLayout)(schema, mark);
            const b = container.read(mark);
            const f = L.byName.get(schema.save.schema_mark.field);
            const rel = L.byName.get("game_release");
            this.savedSchemaVersion = b.length >= f.offset + f.size ? Number((0, table_1.readValue)(b, f.offset, f)) : null;
            this.gameRelease = rel && b.length >= rel.offset + rel.size ? String((0, table_1.readValue)(b, rel.offset, rel)) : null;
            if (this.savedSchemaVersion !== null && this.savedSchemaVersion !== schema.schema_version) {
                const msg = `the save was written with schema version ${this.savedSchemaVersion}; the schema.json in use is version ${schema.schema_version}`;
                if (opts.otherSchemaVersion === "allow")
                    this.schemaMismatch = msg;
                else
                    throw new errors_1.CMError(`the save was written with schema version ${this.savedSchemaVersion}; the schema.json in use is version ${schema.schema_version}`, "schema_version");
            }
        }
        else {
            this.savedSchemaVersion = null;
            this.gameRelease = null;
        }
    }
    /** Opens a save. A Bosman save of another schema version is refused unless `otherSchemaVersion: "allow"` (read-only
     *  viewers that warn instead; then schemaMismatch says why values may be wrong). */
    static open(file, schema, opts = {}) {
        return new SaveGame(new container_1.SaveContainer(file), schema, opts);
    }
    /** true for a Bosman Edition save (it has parts named bosman_*) */
    get isBosman() { return this.container.parts.some((p) => p.name.toLowerCase().startsWith("bosman_")); }
    /** true when Bosman Editor (or another app that marks its changes) has changed the save */
    get isEdited() { return this.container.has(this.schema.save.edited_part.part); }
    /** The names of the tables that this save holds */
    tableNames() {
        return Object.entries(this.schema.tables).filter(([, t]) => t.save && t.save.parts.every((p) => this.container.has(p))).map(([k]) => k);
    }
    /** A table of the save, by its schema.json name (player, staff, club, nation, ...) */
    table(name) {
        const hit = this.tables.get(name);
        if (hit)
            return hit;
        const def = this.schema.tables[name]?.save;
        if (!def)
            throw new errors_1.CMError(`schema.json has no save table "${name}"`, "table");
        let L = (0, schema_1.recordLayout)(this.schema, def.record);
        if (def.ratings) {
            // in a save the rating fields hold relative bytes of the rule's type (s8), not the database's 0-20 (u8)
            const rel = new Set(def.ratings.fields.map((f) => f.name));
            const fields = L.fields.map((f) => (rel.has(f.name) ? { ...f, type: def.ratings.type } : f));
            const byField = new Map(L.fields.map((f, i) => [f, fields[i]]));
            // the other names of a field (aliases of an older schema.json, names of an older program) keep pointing at it
            L = { ...L, name: L.name, fields, byName: new Map([...L.byName].map(([n, f]) => [n, byField.get(f) ?? f])) };
        }
        const parts = def.parts.map((pn) => {
            if (!this.container.has(pn))
                throw new errors_1.CMError(`the save has no part ${pn}`, "sav_part");
            const bytes = this.container.read(pn);
            const rows = Math.floor(bytes.length / L.size);
            if (rows * L.size !== bytes.length) {
                this.problems.push({ table: name, part: pn, message: `${pn} holds ${bytes.length} bytes, not a whole number of ${L.size}-byte rows` });
            }
            return { name: pn, bytes, offset: 0, rows, onChange: () => this.container.markChanged(pn) };
        });
        const t = new table_1.Table(name, L, parts);
        this.tables.set(name, t);
        return t;
    }
    /** The layout of a sectioned part (contract.dat, scout_manager.dat) */
    sectioned(partName) {
        return (0, sections_1.parseSectionedPart)(this.schema, partName, this.container.read(partName));
    }
    /** The contracts of contract.dat (record "contract"); edits change the part in place */
    contracts() {
        const hit = this.tables.get("contract.dat:contracts");
        if (hit)
            return hit;
        const p = this.sectioned("contract.dat");
        const t = (0, sections_1.sectionTable)(p, this.container.read("contract.dat"), "contracts", () => this.container.markChanged("contract.dat"));
        this.tables.set("contract.dat:contracts", t);
        return t;
    }
    /** The game's date (general.dat) */
    get gameDate() {
        const b = this.container.read("general.dat");
        return (0, table_1.readValue)(b, exports.GAME_DATE_OFFSET, { type: "date", size: 8 });
    }
    /**
     * Adds or updates bosman_edited.dat (schema.json save.edited_part), which tells the Bosman Edition game that an
     * app changed the save. Opt-in: an app decides whether it marks its saves.
     */
    markEdited(appRelease) {
        const name = this.schema.save.edited_part.part;
        const L = (0, schema_1.recordLayout)(this.schema, name);
        const old = this.container.find(name);
        const b = new Uint8Array(Math.max(L.size, old?.size ?? 0));
        let count = 0;
        if (old) {
            const prev = this.container.read(name);
            b.set(prev.subarray(0, b.length));
            const f = L.byName.get("edit_count");
            if (prev.length >= f.offset + 4)
                count = Number((0, table_1.readValue)(prev, f.offset, f));
        }
        const d = new DataView(b.buffer);
        const at = (n) => L.byName.get(n).offset;
        d.setUint32(at("part_version"), 1, true);
        d.setUint32(at("length"), b.length, true);
        (0, text_1.writeText)(b, at("app_release"), L.byName.get("app_release").size, appRelease);
        d.setUint32(at("edit_count"), count + 1, true);
        d.setUint32(at("schema_version"), this.schema.schema_version, true);
        if (old)
            this.container.write(name, b);
        else
            this.container.add(name, b);
    }
    /** The bytes of the save, with every change */
    toBytes() { return this.container.toBytes(); }
}
exports.SaveGame = SaveGame;
