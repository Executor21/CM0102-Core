"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.staffName = staffName;
exports.playerRowOf = playerRowOf;
exports.staffAge = staffAge;
exports.ratingContext = ratingContext;
const dates_1 = require("./dates");
/** "Common" or "First Second", as the game shows a name */
function staffName(t, staffRow, order = "first second") {
    const staff = t.table("staff");
    const nameOf = (field, table) => {
        const nt = t.table(table);
        const r = staff.link(staffRow, field, nt);
        return r < 0 ? "" : nt.get(r, "name");
    };
    const common = nameOf("common_name", "common_name");
    if (common)
        return common;
    const first = nameOf("first_name", "first_name"), second = nameOf("second_name", "second_name");
    if (order === "second, first")
        return first && second ? `${second}, ${first}` : second || first;
    return `${first} ${second}`.trim();
}
/** The player row of a staff row, or -1 */
function playerRowOf(t, staffRow) {
    return t.table("staff").link(staffRow, "player", t.table("player"));
}
/** The age of a staff member on a date (the game's rule, dates.ts ageOn) */
function staffAge(t, staffRow, today) {
    return (0, dates_1.ageOn)(t.table("staff").get(staffRow, "born"), today);
}
/** What the rating functions need of a player row */
function ratingContext(players, playerRow) {
    return { currentAbility: players.get(playerRow, "current_ability"), goalkeeper: players.get(playerRow, "goalkeeper") };
}
