export interface FastSheet {
    name: string;
    cols: string[];
    headerColors?: string[];
    levels?: number[];
    widths?: number[];
    dateCols?: Set<string>;
    freezeX?: number;
    filter?: boolean;
    rows: Iterable<Record<string, any>>;
    rowFill?: (index: number) => {
        fill?: string;
        cells?: Set<string>;
    } | undefined;
    onProgress?: (n: number) => void;
    boldHeader?: boolean;
}
export declare function writeFastXlsx(file: string, sheets: FastSheet[]): Promise<void>;
