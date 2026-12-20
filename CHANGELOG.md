# Changelog — cm0102-core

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
