"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.REPORT_COLUMNS = void 0;
exports.edCheckReport = edCheckReport;
const linkcheck_1 = require("./linkcheck");
const tableio_1 = require("./tableio");
exports.REPORT_COLUMNS = ["severity", "check", "finding", "file", "record", "field", "file_offset", "value", "table_size", "confidence", "correction", "side_effects", "explanation"];
async function edCheckReport(checks, file, texts = {}) {
    const col = (c) => texts.columns?.[c] ?? c, out = [];
    for (const c of checks) {
        const t = texts.checks?.[c.id] ?? {}, fix = c.fix ? t.fix ?? c.fix : "", hand = texts.byHand ?? "By hand";
        const add = (finding, more = {}) => {
            const r = { severity: texts.severity?.[c.level] ?? c.level, check: t.title ?? c.title, finding, file: "", record: "", field: "", file_offset: "", value: "", table_size: "", confidence: "", correction: fix || hand, side_effects: fix ? t.sideEffects ?? c.sideEffects ?? "" : "", explanation: t.info ?? c.info, ...more };
            out.push(Object.fromEntries(exports.REPORT_COLUMNS.map(k => [col(k), String(r[k])])));
        };
        if (c.shifts?.length)
            for (const [i, s] of c.shifts.entries())
                add(texts.items?.[c.id]?.[i] ?? (0, linkcheck_1.shiftText)(s), { file: s.field === "official.city" ? "officials.dat" : s.field === "club.second_stadium" ? "club.dat" : "club_comp_history.dat", field: s.field, confidence: "PROBABLE" });
        else if (c.links?.length)
            for (const [i, f] of c.links.entries())
                add(texts.items?.[c.id]?.[i] ?? (0, linkcheck_1.findingText)(f), { file: f.file, record: `${f.row}`, field: f.field, file_offset: f.offset, value: f.value, table_size: f.limit, confidence: f.confidence, ...(fix && !f.fixable ? { correction: hand, side_effects: "" } : {}) });
        else
            for (const x of c.items)
                if (x)
                    add(x);
    }
    await (0, tableio_1.writeTable)(file, exports.REPORT_COLUMNS.map(col), out, ";", "Check");
    return out.length;
}
