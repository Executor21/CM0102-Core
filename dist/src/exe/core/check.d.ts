export function checkExe(buf: any, ctx?: {}): ({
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
export function checkHooks(buf: any): {
    level: string;
    kind: string;
    at: number;
    target: number;
    why: string;
}[];
export function checkRules(buf: any, ctx: any): {
    level: string;
    kind: string;
    id: string;
    label: string;
    why: string;
}[];
export function newProblems(before: any, after: any, ctxBefore: any, ctxAfter?: any): ({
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
export function describe(p: any): string;
export function hookSites(buf: any): {
    at: number;
    len: number;
    target: number;
}[];
export function sections(buf: any): {
    va: number;
    vsize: number;
    raw: number;
    rsize: number;
}[];
