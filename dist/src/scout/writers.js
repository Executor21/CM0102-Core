/* Port of TextWriter.pas: CSV (';' separated) and fixed-width TXT export of the visible columns. */
'use strict';
/** columns: array of {id, caption}; getText(colId, staff) -> string */
function writeCsv(players, columns, getText) {
    // a text with the separator, a quote or a line break goes in quotes, so that every value stays in its own column
    const cell = (t) => { t = String(t ?? ''); return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const lines = [columns.map((c) => cell(c.caption)).join(';')];
    for (const s of players)
        lines.push(columns.map((c) => cell(getText(c.id, s))).join(';'));
    return lines.join('\r\n') + '\r\n';
}
function writeTxt(players, columns, getText) {
    const rows = players.map((s) => columns.map((c) => getText(c.id, s)));
    const sizes = columns.map((c, i) => {
        let m = c.caption.length;
        for (const r of rows)
            if (r[i].length > m)
                m = r[i].length;
        return m + 1;
    });
    const cell = (i, text) => (i === 0 ? '' : '| ') + text + ' '.repeat(sizes[i] - text.length);
    const out = ['***This list was automatically written by CM Scout***', ''];
    out.push(columns.map((c, i) => cell(i, c.caption)).join('') + '|');
    out.push(sizes.map((sz, i) => (i === 0 ? '' : '| ') + ' '.repeat(sz)).join('') + '|');
    for (const r of rows)
        out.push(r.map((t, i) => cell(i, t)).join('') + '|');
    return out.join('\r\n') + '\r\n';
}
module.exports = { writeCsv, writeTxt };
