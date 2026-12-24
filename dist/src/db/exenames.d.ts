export interface ExeNames {
    /** the exe is a CM0102 3.9.68 family exe whose name places could be read */ readable: boolean;
    /** slot id (kind:first name, lower case) -> the names this exe looks for there, when they are not the clean exe's names */
    changed: Map<string, string[]>;
    /** number of slots whose name differs */ count: number;
}
/** A slot's id as adapt.ts makes it (the kind and the first spelling). */
export declare const slotId: (kind: string, alts: string[]) => string;
export declare function readExeNames(exe: string | Buffer): ExeNames;
/** The exe that belongs to a database folder (Data): in the folder itself, its parent (game\Data) or the parent's parent. The one with
 * the most changed names; null when none changed names (the clean exe, or an exe of another engine). */
export declare function findDbExe(dir: string): {
    file: string;
    names: ExeNames;
} | null;
