export declare function contractTypeText(t: number): string;
export type TransferStatus = "listed_by_club" | "listed_by_request" | "listed_for_loan" | null;
export declare function transferStatus(s: number): TransferStatus;
export declare const SQUAD_STATUS_TEXT: string[];
/** Index into SQUAD_STATUS_TEXT, or -1 */
export declare function squadStatusIndex(s: number): number;
