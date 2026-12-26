declare const _exports: {
    writeCsv: typeof writeCsv;
    writeTxt: typeof writeTxt;
};
export = _exports;
/** columns: array of {id, caption}; getText(colId, staff) -> string */
declare function writeCsv(players: any, columns: any, getText: any): string;
declare function writeTxt(players: any, columns: any, getText: any): string;
