export declare const CONFIG: {
    /** blank database: keep the latest season of every competition's history (not an empty file) and recompute wrong counters (Database Builder) */
    blankKeepsLastSeason: boolean;
    /** the name the ORIGINAL cm0102.exe looks for, of a record that the app renamed together with the exe (Database Builder). The checks and the
     *  fixed league sizes go by the original name, so a renamed league keeps its rules. Default: the name itself. */
    originalName: (kind: string, name: string) => string;
    /** the year in which the game of this database starts: ages, the U21 rule and the last sensible year of a history count from it (Time Machine in Database Builder). */
    startYear: number;
    /** clubs that the league code needs in a division (original name), when its size was changed (League Sizes in Database Builder). Default: the number of the original game. */
    divisionClubs: (name: string, normal: number) => number;
};
