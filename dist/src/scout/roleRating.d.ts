export const ROLES: string[][];
/** [label, field, onStaff] in the order used by the weight tables (48 attributes, then the two feet). */
export const ATTRS: (string | number)[][];
export const DEFAULT_LIMIT: 12;
export namespace DEFAULT_WEIGHTS {
    let GK: number[];
    let D: number[];
    let WB: number[];
    let DM: number[];
    let M: number[];
    let W: number[];
    let AM: number[];
    let F: number[];
    let S: number[];
}
export function setSettings(s: any): void;
export function getSettings(): any;
export function defaults(): {
    limit: number;
    weights: any;
};
export function normalize(s: any): {
    limit: number;
    weights: any;
};
/** Returns {ratings:[one number 0-100 per role], eligible:[one bool per role], best:index or -1, bestValue} (cached per player and settings version). */
export function compute(staff: any): any;
export function bestValue(staff: any): any;
export function bestText(staff: any): string;
export function fmt(v: any): any;
export function setDecimalSeparator(s: any): void;
export function eligibleRoles(p: any): boolean[];
