export declare const HISTORY_COLUMNS: {
    competitions: string[];
    awards: string[];
};
export declare function historyTemplate(dir: string, file: string, lang?: "en" | "el"): Promise<{
    file: string;
}>;
