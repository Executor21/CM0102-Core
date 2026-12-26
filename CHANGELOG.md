# Changelog — cm0102-core

## 2.7.0
- **`db/links.ts`: the one map of the links.** Every place of every file that holds the number of another record, staff.dat too, checked against schema/schema.json by a test. `moveAllLinks` gives the links to a stadium, city, club or competition their new numbers in the whole database, with `rowsAdded` for an insert and `rowsRemoved` for a delete. `countLinks` says how many point to a record. `db/linkcheck.ts`, `db/adapt.ts` and `db/swap.ts` use it and have no lists of their own.
- **`db/deletes.ts`, new:** `planDelete` says what a delete of clubs, stadiums or cities does and why it cannot be done, without writing. `deleteRows` does it, one or many rows with one backup. A stadium or city in use needs another one in its place (`to`), the people of a club stay without a club (`people: "free"`). Moved here from CM Database Builder, with more reasons to refuse: divisions and cups that would have too few clubs. euro.cfg and player_setup.cfg are in the same backup.
- **Fixed, `db/swap.ts`:** when a swap made new clubs, the rivals of the national teams, the favourite and disliked clubs of people and the club history kept the old numbers of the national teams.
- **`db/onoff.ts`: `brazilCupClosed`.** The Brazilian Champions Cup switched off while Brazil can be chosen closes the game. Adapt writes a warning in its report, and the check has a new finding, `brazil_cup`.
- Tests: `test/db/deletes27.test.ts` compares every link before and after on whole databases, `test/db/brazil27.test.ts`.

## 2.6.0
- **`db/comps.ts` and `db/compsdata.json`, new:** promotion and relegation of 20 nations, and 51 cups. `placeChoices`, `placeOn`, `placePatch` for the first, `cupChoices`, `cupStates`, `cupPatch` for the second. They read who plays where and return the bytes of the exe; no database file changes. For a cup, the function that makes its rounds is written again in its own place as a short loop with a table of 49 bytes a round. No new section, no empty space of the exe is used. Only values that the game was seen to play come out, the rest is refused with a reason.
- `germanCupFilling`: how many clubs of the lower divisions the German Cup takes, from the size of its two divisions and of the cup.
- `db/sizesdata.json`: Germany (Second Division with 20 clubs, season 1981-82). `SizeChoice.season`.
- Tests: `test/db/comps26.test.ts`.

## 2.5.0
- **`db/config.ts`: `startYear`** (2001). The checks (dates of birth, career years, under-21 players), the fixes and the editor count from it, so a database that starts in 1980 is judged as one of 1980. `U21_FIRST_YEAR` is now the function `u21FirstYear()`, `GAME_YEAR` is gone.
- `db/historyimport.ts`: `importHistoryData` takes the rows from memory (`FileData`), for programs that bring their own winners. A competition whose rows begin after the last one of the file is no longer left out. With a start year, a competition between nations that began later keeps one row with the year before the start (the game asks for it: "fifa_confed 881").
- Tests: `test/db/startyear25.test.ts`.

## 2.4.0
- **`db/linkcheck.ts`, new:** `linkChecks` goes through every link of the database files (the places of `db/links.ts` and all others, compared with schema/schema.json by a test) and returns each wrong one with file, record, field, place in the file, value, size of the table, confidence and what the game does with it: past the end of a table (split into links that the game follows, ignores or answers with an error box), award history, clubs and national teams in each other's place, people in the list of a club that is not theirs. `fixLinks` sets the ones that a record can do without to "none".
- **Links that a deletion moved** (Database Builder up to 2.9: city of referees, second stadium, third place of the club competitions): `findShift` recognises them from the nations of all such links together. No false alarm in 57 databases. It cannot say which single link is wrong.
- **Award lines written over each other**, found in the community updates from April 2017 on: the third place holds the start of the next line. Found and cleared.
- `db/validate.ts`: the link checks are part of `edValidate` and `edValidateFix` (one backup with the other fixes). `Check.items` has every finding, not only 25; the link checks also give `links`, `shifts` and `sideEffects`. When a person's player or staff data does not exist, the check says so (`links_box`) instead of stopping with an error.
- **`db/checkreport.ts`, new:** `edCheckReport` writes the result as xlsx or csv, one line for each finding.
- Tests: `test/db/linkcheck24.test.ts`.

## 2.3.0
- **`db/sizes.ts` and `db/sizesdata.json`, new:** league sizes of 1980-81 for England, Greece, Italy, Russia and Croatia. `sizeChoices` says what a database has, `previewSizes` what would move, `writeSizes` moves the clubs (best up, weakest down, no more than needed) and returns the bytes of the exe. The bytes: counts, memory, dates of the rounds (a short loop with a table in the place of the old date calls), Greek, Russian and Croatian Cup, Coppa Italia, no real fixtures of 2001-02 for a Serie A of 16.
- `db/config.ts`: `divisionClubs`, the clubs that a division needs now. `db/rules.ts` (`minClubs`) and `db/swap.ts` (places of a swap) ask it.
- **`db/links.ts`, new:** every place outside staff.dat that holds the number of a stadium, a city or a club, checked against schema/schema.json by a test, and `moveLinks`, which gives them their new numbers after a delete.
- Tests: `test/db/sizes23.test.ts`, `test/db/links23.test.ts`.

## 2.2.0
- **`db/oldnations.ts`, new:** `oldNationChoices` says which old nations a database can bring back, `writeOldNation` does it: change of names with the switched-off row, titles of the national teams by year, clubs, people, cities, officials and competitions of the nations of today, names of competitions and awards, counters, euro.cfg. `takeCompetitions` moves the competitions of a nation after its place has changed hands. East Germany is made from the German clubs of its cities.
- **`db/europlaces.ts`, new:** the exe hands out the places in the European cups by the rank of 51 nations. `europeanPlaces` counts what each round gets, `euroPlacesPatch` gives the numbers of the exe that a database with fewer nations needs. A short round stops the new game with "comp_stats..cpp 1664".
- **`db/oldclubs.ts`, new:** `clubsWithoutNation` lists the clubs without a nation with the nation that fits, `wakeClubs` gives it to them. Import History uses the same code, so the counter of the nation and the reputation of the club follow there too.
- `db/swap.ts`: option `order` (which clubs go to which division), `placeOfNation`, `orderWith`, `redealLeague` (deals the divisions of a nation again without a swap). `db/places.ts`: `placeFor`. `db/database.ts`: `copyNationNames`.
- `db/eurocfg.ts`: "Slovakia" is found inside "Czechoslovakia" only when the capitals fit, as the game does.
- Tests: `test/db/oldnations22.test.ts`.

## 2.1.0
- **`db/historyimport.ts`, new:** `previewHistory` and `importHistory` put winners, second and third places and awards of an xlsx or csv file into the history files. Without `start` the newest row of every competition stays and only earlier seasons are filled in; with `start` the history is cut at the last season before the game. The shift between real and stored years is found for every competition by comparing winners (Greece: 1981 for 1981-82). `readSeason` reads "1981-82". Award winners who are not in the database become name rows without a nation. Clubs without a nation that become the last holders get the nation of the competition: the game stops with "virtual_staff..cpp 195" when it takes one without a nation into a cup.
- **`db/historytemplate.ts`, new:** `historyTemplate` writes the file to fill in, with a guide in English or Greek.
- **`db/movedates.ts`, new:** `previewMoveDates` and `moveDates` move the years of competitions, awards, births, contracts and careers. 1900 in a person's record means "no date" and never moves.
- `fixHistoryWinners` takes the year for the holders that it adds.
- `dist/src/exe/core/check.js` and `hookfalse.json` were missing from dist. README names the two packages that the Excel part needs.
- Tests: `test/db/history21.test.ts`.

## 2.0.0
- **Fix, start years before 2001 (`exe/core/startyear.js`):** the fixed date 1 January 1997 in the shopping lists of the computer clubs moves with the start year (1980: 1976), at 0x43ce77 and 0x439bbc. Before, in a game that starts before 1997 the lists were never cleaned, coaches got into the places of the players and the game stopped with "transfer_manager..cpp 10691". `writeYear` still writes exactly what CM0102Patcher writes; the addition is `writeLongAgo`. `inspect` returns `longAgoRight`. From 2001 on nothing changes.

## 1.9.0
- **`db/places.ts`, new, and the option `places` of `adaptApply`:** nations of old databases that have clubs with players but no league in the clean exe take the place of nations that are not needed: Yugoslavia (Croatia), Czechoslovakia (South Korea), Hungary (Japan), East Germany (Finland), Bulgaria (Northern Ireland). `adaptPlan` returns `places` with the squads of both nations. Only with an exe. The divisions are filled in the order of the original database, the competitions of the nation keep their row and history, and names, awards and the nations asked for in the league and cup code follow. Works with `keepNames`, `hideLeagues` and changed files only. Without the option the result is the same as in 1.8.
- **`db/swap.ts` + `db/swapdata.json`:** the nation swap of CM Database Builder is in the core now, with an entry for Adapt (`NationSwapArgs.adapt`). The Builder still uses its own copy.
- Tests: `test/db/reslot.test.ts`.

## 1.8.0
- **Adapt, option `playOld` (`db/adapt.ts`, replaces `keepAlias`):** in CM 65-66, 70-71, 77-78 and 84-85 the rows "West Germany" and "Soviet Union" hold the clubs, and "Germany" and "Russia" are empty. The two rows exchange their texts while Adapt works, so the leagues and cups of Germany and Russia get the clubs of the old nations. At the end the database has its own names again and the two nation keys of the exe look for the other name (without an exe the nations are called Germany and Russia). `adaptPlan` returns `oldNations`; `findOldNations` finds them (at least 12 squads, none in the present nation). Off by default: the result without it is the same as in 1.7.
- **`db/reslot.ts`:** the clubs that are left over go to the nation's own lower division also when the database gives it another name ("Soviet Lower Division").
- Tests: `test/db/reslot.test.ts`.

## 1.7.0
- **Fix, new names (`db/database.ts`):** the game keeps one run of rows per nation in the name tables, the last one, for the names of the new players. `getName` wrote a new name at the end of the table with the nation of the person, so that nation was left with one name (Poland: 1,727 second names became 1) and its new players got names of other nations. A new row now has no nation (-1, as 72 rows of the original database) unless it is the nation's first name or the table ends with its names. Fault found by [maxevans60, CM 01/02 Bosman Edition](https://github.com/maxevans60/cm0102-bosman-edition).
- `reserveNames`: many people of a new nation in one import get their names in one run. `setNameNation`: another nation for a name row never splits the names of a nation.
- **Check `name_runs` and its fix (`repairNames`):** nations whose names are in several places. The longest run stays, the other rows lose the nation; no row moves and nobody's name changes. Found in 4 of 72 databases: Summer 2004, Summer 2006, CM 70-71 v3, CM 91-92 (one nation).
- Tests: `test/db/fixes17.test.ts`.

## 1.6.0
- **Fix, names in the exe (`exe/data/names.json`, `db/keysites.ts`, `data/keysites.ts`):** 16 addresses only looked like the pointer of a name and are out of the lists. 15 are in the table of random numbers (harmless). One, 0x4c61dd, is code of `ConmebolSeeding::update_for_new_season`: a new name for the award "French Second Division Team of the Week" changed four bytes of it. `pristine.json` keeps the original bytes of all 16 places, so an exe that was changed by an earlier version is still put right.

## 1.5.0
- **Scout, random potentials:** the search range of the potential ability is 0 - 200 again. The random potentials of a database are chosen with `negativePotential: { minus2, minus1 }`: ticked ones are found alone, or next to the players of the range when the range was changed too. A saved game has none (the game gives every player a number at the start), so there the choice does nothing.

## 1.4.0
- **Fix, Re-slot (Republic Of Ireland crash in old databases):** when new clubs were added, the last step (exactly 12 Premier and First Division clubs in Leinster) was written to the old copy of club.dat and lost. With 13 the game wrote past the table of the Leinster Senior Cup and closed without a message.
- **Fix, Adapt (Brazilian Cup error 974 in 77-78):** enough clubs of the National First Division are in the state championships.
- **Fix, Adapt:** when clubs or nations are added the national teams move to higher ids; the staff and players of the national teams, their history, favourite clubs, rivals and the winners of all competitions now follow them. `AdaptResult.dataDir` is the Data folder that was written.
- **Fix, deleting or merging people:** the favourite and disliked people, and the preferred players of a manager, get their new numbers (both layouts of the people). `Database.prefsOff(sid)` gives the place of the preferences.
- **Fix, bulk edit:** adding to or taking from a value leaves the random codes (PA -1, -2, attribute 0) as they are and never makes one.
- **Fix, merge of many pairs:** pairs that share a person become one person.
- **Fix, saving a club or a competition:** a rival or a winner that was not changed keeps its id when two teams have the same name; the under-21 competitions get under-21 teams.
- **Fix, names in the exe (`exe/core/dbnames.js`):** a new name for a competition no longer renames another one whose name is its second spelling (Belgian Third Division, Swedish Second Division, Portuguese Second Division B).
- Fixes: impossible dates in player_setup.cfg are refused; a new non-player has no preferred players (-1, was person 0); the csv delimiter is found when a quoted text holds another one; Restore leaves `index.dat.before_history` alone; a new blank database does not copy the journal; no temporary file stays after a failed backup.
- **Scout:** the search default for the potential ability starts from -2, so the random potentials (-1, -2) are found; January and February dates of leap years were one day early; csv texts with `;` or quotes are quoted.
- `CONFIG.originalName` (Database Builder): the checks and fixed league sizes can go by the original name of a renamed record.
- `scripts/vendor.mjs` works in folders with spaces in their names. New tests `test/db/fixes14.test.ts`; the reslot tests also count Leinster and Brazil from the files.

## 1.3.0
- **Patch check in the library:** `src/exe/core/check.js` (with `src/exe/data/hookfalse.json`) is now here once; CM Start Year and CM Patch Manager carried two identical copies. Both apps already took the patcher, guard, start-year and database-names code from here (`src/cm0102-core/exe`); every patched exe they make is byte-identical to before (SHA-256 of 575 / 668 exes compared with the baseline of the old code).
- **One `titlecase.js`:** `ui/titlecase.js` (capital letter at the start of every word of the short labels) was twelve identical copies in the apps (and four in CM3 Series Suite). `node scripts/vendor.mjs <app> titlecase [folders]` copies it into an app.
- **One model of the database records:** the offsets, sizes and signs that `src/db/schema.ts` uses (staff, player, non-player, club) are tested against `schema.json` with the overlay of `src/schema.ts` (`test/db/model.test.ts`): a field cannot move in one and not in the other.
- **Text and dates:** `src/db/text.ts` has no table of its own any more (it reads and writes with `src/text.ts`); `src/db/dates.ts` is built on `src/calc/dates.ts`. Same results (every byte, every day of every year 1895-9005 compared with the earlier code).
- **Adapt To CM0102 and Re-slot count the clubs from index.dat**, like the database model since 1.2: the 1-3 extra rows after the clubs of October 2003, October 2004 (2004T), Summer 2004 and September 2005 are left out of the result (they are not clubs) and the report says so. The output for the other 67 databases is identical.

## 1.2.0
- **Database fields with CM Database Tool's names and signs** (`recordLayout(schema, name, { dbNames: true })`, used by `Database` for database files only; saves and plain layouts are unchanged): `squad_number`, `formation_preferred`, `last_position`, `professional_status`, `training`, `plc` are read as signed bytes (255 = -1); staff `caps`, `goals`, `squad_type`, `class`, `valuation` and `year_of_birth` (schema.json calls it `age`; in a database it holds the year); the 21 non-player attributes (`attacking` ... `youngsters`); club `cash`, `attendance`, `min_attendance`, `max_attendance`. The old schema names stay usable as aliases (same bytes). `test/overlay.test.ts`.
- `save.ts`: the rating fields of a save's player table are retyped without losing the other names of a field (aliases).
- **DB Tool club row count fixed:** `src/db/database.ts` takes the number of clubs from index.dat, not from the length of club.dat. October 2003, October 2004 (2004T), Summer 2004 and September 2005 have 1-3 extra rows after the clubs, which moved the national teams (nat_club ids) of those databases by 1-3. (Adapt To CM0102 and Re-slot still count rows from the file; they are not used on those databases.)
- Checked: CM Scout, CM3 Series Suite (98/99, 99/00, 00/01 saves) and CM Save Editor give identical output to 1.1 (every cell of every column; 25 Save Editor tests), PA -1/-2 shown as before.

## 1.1.0
- **Scout code in the library** (`src/scout`, plain JavaScript, compiled to `dist/src/scout`): `scoutWeights`, `roleRating`, `search`, `scout`, `columnDefs`, `cmfunctions`, `pls`, `plsTrailer`, `inmatch`, `writers`: the ten files that CM Scout 4.4 and CM3 Series Suite 2.1 carried as identical copies. `inmatch.setRelative(list)` gives it the app's names of the relative attribute fields (it used to read them from the app's `format.js`).
- `scripts/vendor.mjs` has two new parts: `save` (the save and database reader as TypeScript source into `src/cm0102-core/`, for CM Save Editor) and `lib` (the compiled reader and the scout parts into `lib/cm0102-core/`, for CM Scout and CM3 Series Suite).
- The reader of saves and databases is unchanged from 1.0 (the CA to shown-attributes rule, `calc/ratings`, was already here: CM Scout, CM3 Series Suite and CM Save Editor now all use it from here).
- Checked: CM Scout and CM3 Series Suite show every cell of every column identically before and after (a CM 01/02 save, a 3.9.68 database folder, the 98/99, 99/00 and 00/01 saves); CM Save Editor's 25 tests pass with the same bytes written.

## 1.0.0
- **One library for the apps.** The code that CM Database Tool and CM Database Builder both carried (about 30 identical files and 10 that had drifted apart) now lives here once:
  - `src/db/` (Node only; Buffer and fs): the database model (`Database`, schema constants, Windows-1252 text, dates), rows, the editor / world / extras / tools API, xlsx / csv import and export, compare and merge, Check and Fix (`validate`, `fixers`, `fixers2`, `fixers3`), the load checks (`loadchecks`, `loaddata`), Adapt To CM0102 and Re-slot (`adapt`, `reslot`), the Big On-Off Switch, euro.cfg (`eurocfg`), exe key names (`exenames`, `gameexe`, `gamekeys`, `keysites`), blank databases (`blank`, `blank_template.json`).
  - `src/exe/`: the exe patcher of CM Start Year and CM Patch Manager (`patcher`, `guard`, `startyear`, `dbnames`) with their data files.
  - The save/database reader of 0.2 (renderer-safe, schema.json driven) is unchanged.
- Where the two apps differed on purpose there is one switch in `src/db/config.ts` (default = CM Database Tool): `blankKeepsLastSeason` (the Builder keeps the latest season of every competition history in a blank database and recomputes wrong counters) and `dbnames.setRoomAbove(n)` (the Builder leaves 16 KB of empty room above the new names in the exe).
- The Builder's additions are in for both apps: `importPeople` (merge by name and date of birth), club filters by condition, continent in the nation record, `withKeyRename`, write hooks `Database.guard` / `Database.after`.
- `node scripts/vendor.mjs <app folder> [db,exe]` copies the shared source into `<app>/src/cm0102-core/` (the apps bundle it with esbuild; the copy is never edited by hand).
- Tests: the 140 tests of CM Database Tool 6.1 moved to `test/db/` (they need `CM_CLEAN_DATA`, the Data folder of a clean CM0102, for 13 of them), plus the 63 of 0.2. `npm test`.
- No behaviour change for any app; checked by running the same operations (load, save, Check, Fix, Adapt, export) on 71 databases with the old and the new code.
- Known, not changed here: CM Database Tool counts club rows from the file length instead of index.dat in four databases (October 2003, 2004T, Summer 2004, September 2005), which shifts the three national-team places of those; the schema-driven `Database` of 0.2 is right.

## 0.2.0
- Game profiles: `detectGame` recognises Championship Manager 01/02 and the Bosman Edition (version, exe, schema, databases, saves folders, rules).
- Database profiles: `databaseProfile` (name from the SHA-256 of club.dat and staff.dat, season, date year, staff format, own exe, ok/warn/no per game).
- Names the game looks for (needed names, ~1,260) checked with the Bosman 0.8.10 `needed_names` and with the names a changed exe asks for.
- schema.json is now the Bosman 0.8.10 one (database_formats, staff format 2, more field names; old names still work).
- Tested on 73 database folders and 4 saves (see "test-report 73 databases.md"). 63 tests.

## 0.1.1
- Text is Windows-1252 only (the old Czech map was wrong).

## 0.1.0
- First version: reads and writes saves (.sav, stored and compressed; the RLE encoder gives the game's bytes) and Data/*.dat with field names from schema.json; shared calculations (1-20 ratings with the player's own CA, ages, dates, positions, text); safe writes (temp file, verify, backup, atomic rename).
