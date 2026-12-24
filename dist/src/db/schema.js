"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ATTRS = exports.ATTR_NAMES = exports.POSITIONS = exports.P_WORLD = exports.P_CUR = exports.P_HOME = exports.P_PA = exports.P_CA = exports.P_SQUADNO = exports.HIDDEN = exports.LAYOUTS = exports.JOB_PLAYER = exports.S_VALUATION = exports.S_CLASS = exports.S_SQUAD_TYPE = exports.S_HIDDEN = exports.S_VALUE = exports.S_WAGE = exports.S_EXPIRY = exports.S_JOINED = exports.S_JOB_CLUB = exports.S_CLUB = exports.S_JOB_NATION = exports.S_NATION_CONTRACTED = exports.S_GOALS = exports.S_CAPS = exports.S_NATION2 = exports.S_NATION1 = exports.S_YOB = exports.S_DOB = exports.S_COMMON = exports.S_SECOND = exports.S_FIRST = exports.S_ID = exports.NAME_FILE = exports.T_NAME = exports.T_PREFS = exports.T_PLAYER = exports.T_NONPLAYER = exports.T_STAFF = exports.USED_FILES = exports.PREF_SIZE = exports.PL_SIZE = exports.NP_SIZE = exports.OFFICIAL_SIZE = exports.COMP_SIZE = exports.NATION_SIZE = exports.CLUB_SIZE = exports.NAME_SIZE = exports.KNOWN_SIZES = void 0;
exports.JOB_NAMES = exports.CLUB_FIELDS = exports.NONPLAYER_FIELDS = exports.PLAYER_FIELDS = exports.STAFF_FIELDS = exports.N_STAFF = exports.N_CLUBS = exports.N_NAME = exports.SQUAD_SIZE = exports.R_PHYSIO = exports.R_SCOUT = exports.R_COACH = exports.R_SQUAD = exports.R_ASS = exports.R_MAN = exports.R_DIR = exports.R_CHAIR = exports.ROSTER_N = exports.ROSTER0 = exports.C_DISSTAFF = exports.C_FAVSTAFF = exports.C_PLC = exports.C_REP = exports.C_TRAINING = exports.C_MAXATT = exports.C_MINATT = exports.C_ATT = exports.C_CASH = exports.C_PROSTATUS = exports.C_RESDIV = exports.C_LASTPOS = exports.C_LASTDIV = exports.C_DIV = exports.C_NATION = exports.C_SHORT = exports.C_NAME = exports.NP_PREF_NAMES = exports.NP_ATTR_NAMES = exports.V1_PREF_STAFF = exports.V1_PREF_CLUBS = exports.PREF_STAFF = exports.PREF_CLUBS = exports.NP_FORMATION = exports.NP_PREF0 = exports.NP_ATTR0 = exports.NP_WORLD = exports.NP_CUR = exports.NP_HOME = exports.NP_PA = exports.NP_CA = void 0;
exports.REP_TABLE = exports.ALIASES = exports.READONLY_STAFF = exports.CLUB_COLS = exports.ALL_STAFF_COLS = exports.NONPLAYER_COLS = exports.PLAYER_COLS = exports.STAFF_BASE_COLS = void 0;
exports.KNOWN_SIZES = {
    "club.dat": 581,
    "nat_club.dat": 581,
    "nation.dat": 290,
    "continent.dat": 198,
    "officials.dat": 43,
    "stadium.dat": 78,
    "staff_comp.dat": 101,
    "city.dat": 56,
    "club_comp.dat": 107,
    "nation_comp.dat": 107,
    "first_names.dat": 60,
    "second_names.dat": 60,
    "common_names.dat": 60,
    "staff_history.dat": 17,
    "staff_comp_history.dat": 58,
    "club_comp_history.dat": 26,
    "nation_comp_history.dat": 26
};
exports.NAME_SIZE = 60;
exports.CLUB_SIZE = 581;
exports.NATION_SIZE = 290;
exports.COMP_SIZE = 107;
exports.OFFICIAL_SIZE = 43;
exports.NP_SIZE = 68;
exports.PL_SIZE = 70;
exports.PREF_SIZE = 52;
exports.USED_FILES = new Set([
    "club.dat",
    "nat_club.dat",
    "nation.dat",
    "first_names.dat",
    "second_names.dat",
    "common_names.dat",
    "club_comp.dat"
]);
exports.T_STAFF = 6;
exports.T_NONPLAYER = 9;
exports.T_PLAYER = 10;
exports.T_PREFS = 22;
exports.T_NAME = { first: 13, second: 14, common: 15 };
exports.NAME_FILE = { first: "first_names.dat", second: "second_names.dat", common: "common_names.dat" };
exports.S_ID = 0;
exports.S_FIRST = 4;
exports.S_SECOND = 8;
exports.S_COMMON = 12;
exports.S_DOB = 16;
exports.S_YOB = 24;
exports.S_NATION1 = 26;
exports.S_NATION2 = 30;
exports.S_CAPS = 34;
exports.S_GOALS = 35;
exports.S_NATION_CONTRACTED = 36;
exports.S_JOB_NATION = 40;
exports.S_CLUB = 57;
exports.S_JOB_CLUB = 61;
exports.S_JOINED = 62;
exports.S_EXPIRY = 70;
exports.S_WAGE = 78;
exports.S_VALUE = 82;
exports.S_HIDDEN = 86;
exports.S_SQUAD_TYPE = 94;
exports.S_CLASS = 95;
exports.S_VALUATION = 96;
exports.JOB_PLAYER = 11;
exports.LAYOUTS = {
    v1: { size: 157, pl_ptr: 145, np_ptr: 153, pf_ptr: null },
    v2: { size: 110, pl_ptr: 97, pf_ptr: 101, np_ptr: 105 }
};
exports.HIDDEN = [
    "adaptability",
    "ambition",
    "determination",
    "loyalty",
    "pressure",
    "professionalism",
    "sportsmanship",
    "temperament"
];
exports.P_SQUADNO = 4;
exports.P_CA = 5;
exports.P_PA = 7;
exports.P_HOME = 9;
exports.P_CUR = 11;
exports.P_WORLD = 13;
exports.POSITIONS = [
    ["gk", 15],
    ["sw", 16],
    ["d", 17],
    ["dm", 18],
    ["m", 19],
    ["am", 20],
    ["st", 21],
    ["wb", 22],
    ["right", 23],
    ["left", 24],
    ["centre", 25],
    ["fr", 26]
];
exports.ATTR_NAMES = [
    "acceleration",
    "aggression",
    "agility",
    "anticipation",
    "balance",
    "bravery",
    "consistency",
    "corners",
    "crossing",
    "decisions",
    "dirtiness",
    "dribbling",
    "finishing",
    "flair",
    "freekicks",
    "handling",
    "heading",
    "importantmatches",
    "injuryproneness",
    "jumping",
    "leadership",
    "leftfoot",
    "longshots",
    "marking",
    "movement",
    "naturalfitness",
    "oneonones",
    "pace",
    "passing",
    "penalties",
    "positioning",
    "reflexes",
    "rightfoot",
    "stamina",
    "strength",
    "tackling",
    "teamwork",
    "technique",
    "throwins",
    "versatility",
    "vision",
    "workrate"
];
exports.ATTRS = exports.ATTR_NAMES.map((n, i) => [n, 27 + i]);
exports.NP_CA = 4;
exports.NP_PA = 6;
exports.NP_HOME = 8;
exports.NP_CUR = 10;
exports.NP_WORLD = 12;
exports.NP_ATTR0 = 14;
exports.NP_PREF0 = 35;
exports.NP_FORMATION = 67;
/** favourite / disliked clubs and people: in the preferences record (v2) or inside the staff record (v1), six ids each */
exports.PREF_CLUBS = 4;
exports.PREF_STAFF = 28;
exports.V1_PREF_CLUBS = 97;
exports.V1_PREF_STAFF = 121;
exports.NP_ATTR_NAMES = [
    "attacking",
    "business",
    "coaching",
    "coaching_gks",
    "coaching_technique",
    "directness",
    "discipline",
    "free_roles",
    "interference",
    "judgement",
    "judging_potential",
    "man_handling",
    "marking_np",
    "motivating",
    "offside",
    "patience",
    "physiotherapy",
    "pressing",
    "resources",
    "tactics",
    "youngsters"
];
exports.NP_PREF_NAMES = ["pref_gk", "pref_sw", "pref_d", "pref_dm", "pref_m", "pref_am", "pref_st", "pref_wb"];
exports.C_NAME = 4;
exports.C_SHORT = 56;
exports.C_NATION = 83;
exports.C_DIV = 87;
exports.C_LASTDIV = 91;
exports.C_LASTPOS = 95;
exports.C_RESDIV = 96;
exports.C_PROSTATUS = 100;
exports.C_CASH = 101;
exports.C_ATT = 115;
exports.C_MINATT = 119;
exports.C_MAXATT = 123;
exports.C_TRAINING = 127;
exports.C_REP = 128;
exports.C_PLC = 130;
exports.C_FAVSTAFF = 155;
exports.C_DISSTAFF = 167;
exports.ROSTER0 = 191;
exports.ROSTER_N = 71;
exports.R_CHAIR = 0;
exports.R_DIR = 1;
exports.R_MAN = 4;
exports.R_ASS = 5;
exports.R_SQUAD = 6;
exports.R_COACH = 56;
exports.R_SCOUT = 61;
exports.R_PHYSIO = 68;
exports.SQUAD_SIZE = 50;
exports.N_NAME = 4;
exports.N_CLUBS = 134;
exports.N_STAFF = 136;
const F = (name, scope, kind, off, lo, hi) => ({ name, scope, kind, off, lo, hi });
exports.STAFF_FIELDS = [
    F("value", "s", "i", exports.S_VALUE, 0, 2 ** 31 - 1),
    F("wage", "s", "i", exports.S_WAGE, 0, 2 ** 31 - 1),
    F("caps", "s", "B", exports.S_CAPS, 0, 255),
    F("goals", "s", "B", exports.S_GOALS, 0, 255),
    ...exports.HIDDEN.map((n, i) => F(n, "s", "B", exports.S_HIDDEN + i, 0, 20))
];
exports.PLAYER_FIELDS = [
    F("squad_number", "p", "b", exports.P_SQUADNO, 0, 99),
    F("ca", "p", "h", exports.P_CA, 0, 200),
    F("pa", "p", "h", exports.P_PA, -2, 200),
    F("home_rep", "p", "h", exports.P_HOME, -1, 200),
    F("current_rep", "p", "h", exports.P_CUR, -1, 200),
    F("world_rep", "p", "h", exports.P_WORLD, -1, 200),
    ...exports.POSITIONS.map(([n, o]) => F(n, "p", "B", o, 0, 20)),
    ...exports.ATTRS.map(([n, o]) => F(n, "p", "B", o, 0, 20))
];
exports.NONPLAYER_FIELDS = [
    F("ca", "n", "h", exports.NP_CA, -1, 200),
    F("pa", "n", "h", exports.NP_PA, -2, 200),
    F("home_rep", "n", "h", exports.NP_HOME, 0, 200),
    F("current_rep", "n", "h", exports.NP_CUR, -1, 200),
    F("world_rep", "n", "h", exports.NP_WORLD, -1, 200),
    ...exports.NP_ATTR_NAMES.map((n, i) => F(n, "n", "B", exports.NP_ATTR0 + i, 0, 20)),
    ...exports.NP_PREF_NAMES.map((n, i) => F(n, "n", "i", exports.NP_PREF0 + 4 * i, -2e9, 2e9)),
    F("formation_preferred", "n", "b", exports.NP_FORMATION, -1, 127)
];
exports.CLUB_FIELDS = [
    F("last_position", "c", "b", exports.C_LASTPOS, 0, 50),
    F("professional_status", "c", "b", exports.C_PROSTATUS, 0, 3),
    F("cash", "c", "i", exports.C_CASH, -99999999, 149999999),
    F("attendance", "c", "i", exports.C_ATT, 0, 999999999),
    F("min_attendance", "c", "i", exports.C_MINATT, 0, 999999999),
    F("max_attendance", "c", "i", exports.C_MAXATT, 0, 999999999),
    F("training", "c", "b", exports.C_TRAINING, 0, 20),
    F("plc", "c", "b", exports.C_PLC, -1, 0)
];
exports.JOB_NAMES = {
    1: "Chairman",
    5: "Manager",
    6: "Assistant Manager",
    8: "Coach",
    9: "Scout",
    10: "Physio",
    11: "Player",
    12: "Player/Manager",
    13: "Player/Assistant Manager",
    14: "Player/Reserve Manager",
    15: "Player/Coach"
};
exports.STAFF_BASE_COLS = [
    "staff_id",
    "first_name",
    "second_name",
    "common_name",
    "dob",
    "year_of_birth",
    "nation1",
    "nation1_id",
    "nation2",
    "nation2_id",
    "club",
    "club_id",
    "club_job",
    "club_job_name",
    "contract_start",
    "contract_end",
    ...exports.STAFF_FIELDS.map((f) => f.name)
];
exports.PLAYER_COLS = [...exports.STAFF_BASE_COLS, ...exports.PLAYER_FIELDS.map((f) => f.name)];
exports.NONPLAYER_COLS = [...exports.STAFF_BASE_COLS, ...exports.NONPLAYER_FIELDS.map((f) => f.name)];
exports.ALL_STAFF_COLS = [...exports.STAFF_BASE_COLS, "is_player", "is_nonplayer"];
exports.CLUB_COLS = [
    "club_id",
    "long_name",
    "short_name",
    "nation",
    "nation_id",
    "division",
    "division_id",
    "last_division",
    "last_division_id",
    "reserve_division",
    "reserve_division_id",
    "reputation",
    ...exports.CLUB_FIELDS.map((f) => f.name)
];
exports.READONLY_STAFF = ["first_name", "second_name", "common_name"];
exports.ALIASES = {
    "first name": "first_name",
    "second name": "second_name",
    "common name": "common_name",
    "contract start": "contract_start",
    "contract end": "contract_end",
    "date joined club": "contract_start",
    "est. value": "value",
    "int caps": "caps",
    "int goals": "goals",
    "center": "centre",
    "right foot": "rightfoot",
    "left foot": "leftfoot",
    "current ability": "ca",
    "potential ability": "pa",
    "world reputation": "world_rep",
    "home reputation": "home_rep",
    "current reputation": "current_rep",
    "squad no.": "squad_number",
    "squad no": "squad_number",
    "club id": "club_id",
    "club long name": "long_name",
    "long name": "long_name",
    "short name": "short_name",
    "division id": "division_id",
    "reserve division id": "reserve_division_id",
    "last division id": "last_division_id",
    "reputation(0-20)": "reputation",
    "min attendance": "min_attendance",
    "max attendance": "max_attendance",
    "last position": "last_position",
    "professional status": "professional_status",
    "staff id": "staff_id",
    "date of birth": "dob",
    "nation 1": "nation1",
    "nation 2": "nation2"
};
exports.REP_TABLE = [0, 0, 35e3, 1e5, 15e4, 2e5, 3e5, 35e4, 4e5, 45e4, 475e3, 525e3, 575e3, 625e3, 7e5, 75e4, 775e3, 825e3, 875e3, 95e4, 1e6, 11e5, 12e5, 13e5, 14e5, 15e5, 16e5, 17e5, 18e5, 19e5, 2e6, 21e5, 21e5, 22e5, 22e5, 23e5, 23e5, 24e5, 24e5, 25e5, 25e5, 26e5, 26e5, 27e5, 27e5, 28e5, 28e5, 29e5, 29e5, 3e6, 3e6, 31e5, 31e5, 32e5, 34e5, 35e5, 36e5, 37e5, 39e5, 4e6, 42e5, 42e5, 45e5, 45e5, 47e5, 47e5, 48e5, 5e6, 52e5, 52e5, 54e5, 54e5, 55e5, 58e5, 58e5, 6e6, 6e6, 62e5, 63e5, 65e5, 65e5, 67e5, 67e5, 68e5, 7e6, 7e6, 72e5, 72e5, 75e5, 75e5, 75e5, 8e6, 8e6, 85e5, 85e5, 9e6, 9e6, 95e5, 95e5, 1e7, 1e7, 105e5, 11e6, 12e6, 12e6, 125e5, 13e6, 135e5, 14e6, 145e5, 15e6, 155e5, 16e6, 17e6, 17e6, 175e5, 18e6, 185e5, 19e6, 2e7, 2e7, 21e6, 22e6, 23e6, 24e6, 25e6, 255e5, 27e6, 28e6, 29e6, 3e7, 315e5, 32e6, 33e6, 35e6, 35e6, 36e6, 375e5, 38e6, 4e7, 4e7, 405e5, 42e6, 44e6, 44e6, 45e6, 48e6, 48e6, 48e6, 495e5, 5e7, 52e6, 52e6, 54e6, 54e6, 55e6, 56e6, 6e7, 6e7, 6e7, 6e7, 64e6, 64e6, 64e6, 64e6, 65e6, 7e7, 7e7, 7e7, 7e7, 7e7, 72e6, 72e6, 75e6, 75e6, 75e6, 8e7, 8e7, 8e7, 8e7, 8e7, 81e6, 85e6, 85e6, 9e7, 9e7, 1e8, 1e8, 1e8, 1e8, 1e8, 11e7, 11e7, 11e7, 11e7, 117e6, 12e7, 128e6, 18e7, 18e7, 18e7];
