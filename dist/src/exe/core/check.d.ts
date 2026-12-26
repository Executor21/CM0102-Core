declare const _exports: {
    checkExe: typeof checkExe;
    checkHooks: typeof checkHooks;
    checkRules: typeof checkRules;
    newProblems: typeof newProblems;
    describe: typeof describe;
    hookSites: typeof hookSites;
    sections: typeof sections;
};
export = _exports;
declare function sections(buf: any): {
    va: number;
    vsize: number;
    raw: number;
    rsize: number;
}[];
declare function hookSites(buf: any): {
    at: number;
    len: number;
    target: number;
}[];
declare function checkHooks(buf: any): {
    level: string;
    kind: string;
    at: number;
    target: number;
    why: string;
}[];
declare function checkRules(buf: any, ctx: any): {
    level: string;
    kind: string;
    id: string;
    label: string;
    why: string;
}[];
declare function checkExe(buf: any, ctx?: {}): ({
    level: string;
    kind: string;
    at: number;
    target: number;
    why: string;
} | {
    level: string;
    kind: string;
    id: string;
    label: string;
    why: string;
})[];
declare function newProblems(before: any, after: any, ctxBefore: any, ctxAfter?: any): ({
    level: string;
    kind: string;
    at: number;
    target: number;
    why: string;
} | {
    level: string;
    kind: string;
    id: string;
    label: string;
    why: string;
})[];
declare function describe(p: any): string;
