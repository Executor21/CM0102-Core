export interface EuroNation {
    name: string;
    clubs: number; /** the name as it is written: strstr looks at capitals, so "*Czechoslovakia" does not hold "Slovakia" */
    written?: string;
}
export interface EuroCfgResult {
    text: string;
    kept: number;
    dropped: {
        header: string;
        why: string;
    }[];
}
/** Looks at every header of the file: `nations` are the European nations of the database (name and number of clubs). Unsafe headers and their club lists are left out. */
export declare function filterEuroCfg(raw: string, nations: EuroNation[]): EuroCfgResult;
/** the European nations of a database: nation.dat (290-byte rows, name +4, continent +113) and the clubs per nation (club.dat, 581-byte rows, nation +83) */
export declare function euroNations(nbuf: Buffer, cbuf: Buffer, nameOf: (i: number) => string): EuroNation[];
