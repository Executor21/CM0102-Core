import { Schema } from "../schema";
import { SaveGame } from "../save";
import { Database, FileSource } from "../database";
/** The schema.json that comes with the library (from CM 01/02 Bosman Edition 0.8.7) */
export declare function defaultSchema(): Schema;
/** The schema.json of a game folder (the folder of cm0102.exe), or null when it has none */
export declare function gameSchema(gameFolder: string): Schema | null;
export declare function openSave(file: string, schema?: Schema): SaveGame;
/** A FileSource over a folder; names match without regard to case (as on Windows) */
export declare function folderSource(dir: string): FileSource;
export declare function openDatabase(dir: string, schema?: Schema): Database;
/** Renames over `target`, retrying while Windows holds a lock; falls back to copying in place */
export declare function replaceFile(tmp: string, target: string): void;
export interface WriteOptions {
    /** copy the file it replaces into this folder first (default: a "backups" folder next to the file); false for none */
    backup?: string | false;
    /** checks the bytes read back from the temporary file; throws to stop the write */
    verify?: (written: Uint8Array) => void;
}
/** Writes a file safely (see the top of this file). Returns the path of the backup, or null. */
export declare function writeFileSafely(target: string, bytes: Uint8Array, opts?: WriteOptions): string | null;
/**
 * Writes a save. The check opens the written file and compares every part with the save in memory.
 * `file` may be the file it was read from (then a backup is kept) or a new file.
 */
export declare function writeSave(save: SaveGame, file: string, opts?: {
    backup?: string | false;
}): string | null;
/**
 * Writes the changed files of a database into its folder. A backup of each file goes into
 * <folder>/backups/<date-time>/ first (unless backup: false). Returns the backup folder, or null.
 */
export declare function writeDatabase(db: Database, dir: string, opts?: {
    backup?: string | false;
}): string | null;
