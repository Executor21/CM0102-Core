# cm0102-core 2.7

Shared library for the CM Tools (Executor21): reads and writes the files of **Championship Manager 01/02** and
**CM 01/02 Bosman Edition**. TypeScript, no GUI.

**Runtime dependencies:** the readers of saves and databases, the calculations and the exe code need none. The Excel import and
export of `src/db` (`tableio.ts`, `fastxlsx.ts`, `fastxlsxwrite.ts`, `historyimport.ts`) need `exceljs` and `unzipper`.

> **Ελληνικά, σύντομα:** κοινή βιβλιοθήκη για όλα τα εργαλεία. Διαβάζει και γράφει saves (.sav, συμπιεσμένα και μη)
> και τη βάση (Data/*.dat) με ονόματα πεδίων από το schema.json του Bosman Edition, και έχει τους κοινούς υπολογισμούς
> (1-20 με το CA του ίδιου του παίκτη, ηλικίες, ημερομηνίες, θέσεις, κείμενο). Κάθε εγγραφή: προσωρινό αρχείο,
> έλεγχος, backup, ατομική αντικατάσταση. Τα CM Scout, CM Database Tool και Real Players Editor δεν αλλάζουν·
> μπορούν να την υιοθετήσουν σταδιακά. Ο Save Editor θα χτιστεί πάνω της.

## Νέο στην 1.0.0 (ελληνικά)

- Ο κώδικας της βάσης που είχαν χωριστά το CM Database Tool και το CM Database Builder (μοντέλο βάσης, Check και Fix, load checks, Adapt και Re-slot, import/export, euro.cfg, ονόματα του exe, κενή βάση) ζει πλέον εδώ, στο `src/db/`. Ο patcher του exe (Start Year, Patch Manager) είναι στο `src/exe/` μαζί με το patch check (`check.js`). Το κείμενο και οι ημερομηνίες του `src/db/` χτίζονται πάνω στο `src/text.ts` και στο `src/calc/dates.ts` (δεν υπάρχει δεύτερος πίνακας Windows-1252).
- Οι εφαρμογές παίρνουν αντίγραφο με `node scripts/vendor.mjs <φάκελος εφαρμογής>` (πάει στο `src/cm0102-core/`, δεν το πειράζεις στο χέρι). Το `ui/titlecase.js` (κεφαλαία στην αρχή κάθε λέξης των ετικετών) το παίρνουν όλες οι εφαρμογές με `node scripts/vendor.mjs <φάκελος εφαρμογής> titlecase [φάκελοι,...]` (προεπιλογή `src/renderer`).
- Οι δύο διαφορές του Builder είναι διακόπτες στο `src/db/config.ts`.

## Νέο στην 0.2.0 (ελληνικά)

- **Profiles παιχνιδιού.** `detectGame(φάκελος)` αναγνωρίζει το Championship Manager 01/02 (cm0102.exe + Data) και το
  CM 01/02 Bosman Edition (launcher + game/), από τον φάκελο εγκατάστασης, τον φάκελο game ή το ίδιο το exe. Δίνει έκδοση
  (3.9.68 / 0.8.10), exe, schema.json του παιχνιδιού, τις βάσεις του (Data, Data-3.9.60, Data-3.9.65 και οι δικές σου στο
  %APPDATA%\cm0102\Databases), τους φακέλους των saves και τους κανόνες του (`GAME_RULES`: χρονιά έναρξης, αν σταματά σε
  λάθος δανεισμό του player_setup.cfg, formats.tsv κ.λπ.).
- **Profile βάσης.** `databaseProfile(φάκελος)`: το όνομα με το οποίο την ξέρει το Bosman (από το SHA-256 του club.dat και
  staff.dat, άσχετα με το όνομα του φακέλου), τη σεζόν της, τη χρονιά για την οποία είναι γραμμένες οι ημερομηνίες της
  (2001 σχεδόν παντού, η χρονιά του exe στις παλιές βάσεις), τη μορφή του staff (157 ή 110 bytes), το exe που τη συνοδεύει
  (χρονιά έναρξης από το exe), και για κάθε παιχνίδι **ok / warn / no** με τους λόγους.
- **Ονόματα που ζητά το παιχνίδι.** Το παιχνίδι ψάχνει ~1.260 συλλόγους, χώρες, διοργανώσεις, βραβεία με το όνομά τους σε
  κάθε φόρτωμα· αν λείπει ένα, βγαίνει "index.cpp 5809". Ο έλεγχος γίνεται με το needed_names του Bosman 0.8.10, και με
  τα ονόματα που ζητά ένα αλλαγμένο exe (Saturn, παλιές βάσεις).
- Το schema.json είναι πλέον αυτό του Bosman 0.8.10 (ίδιο με το game/schema.json της εγκατάστασης): database_formats
  (staff format 2), ονόματα για πεδία που ήταν unknown (π.χ. comp_history.year), με τα παλιά ονόματα να δουλεύουν ακόμη.
- Δοκιμή: και οι 69 βάσεις των zip σου και οι 4 φάκελοι Data των δύο παιχνιδιών διαβάζονται ολόκληρες
  (1,31 δισ. τιμές, κάθε κείμενο γράφεται πίσω ίδιο). `node dist/examples/check-databases.js <φάκελος> report.md`.

## What it does

| Area | Module | Notes |
|---|---|---|
| Save container | `SaveContainer` (container.ts) | header 268,012 bytes, up to 1000 parts; versions 1/3 stored, 2/4 compressed; merged `.parts` files listed read-only |
| Compression | `rleDecode`, `rleEncode` (rle.ts) | the encoder gives the **same bytes as the game** (checked on every part of the test saves) |
| Saved game | `SaveGame` (save.ts) | every table of schema.json by name (`player`, `staff`, `club`, `nation`, `finance`, ...), game date, `contracts()`, sectioned parts, `markEdited()` (opt-in `bosman_edited.dat`) |
| Database | `Database` (database.ts) | index.dat and the .dat files; SI form (157-byte staff) and the save form (110-byte staff + preferences, table id 22) |
| Records | `Table` (table.ts) | `get` / `set` / `read` / `link` by field name; range checks; text, date, link, arrays; only the bytes of a changed field change |
| Text | text.ts | Windows-1252, as the game's files; every byte decodes and encodes back to itself |
| Ratings 1-20 | calc/ratings.ts | the schema rule with the player's **own** CA; `rawForRating` for editors; `ratingRange` |
| Dates and ages | calc/dates.ts | day-of-year dates, `ageOn` as the game counts (0x53ab90), parse / format |
| Positions | calc/positions.ts | "D/DM RC", "Defender/Defensive Midfielder (Right/Central)" as CM Scout shows them |
| Contracts | calc/contracts.ts | contract type, transfer status, squad status texts (as CM Scout) |
| Needed names | names.ts | schema.json needed_names: the records the game finds by name at every load; `checkNeededNames` (also with the names a changed exe looks for) |
| Game exes | exe.ts | original 3.9.68 / changed build / Bosman launcher / other; start year (0x13386); names a changed exe looks for |
| Profiles | profiles.ts, node/profiles.ts | `detectGame`, `findDatabases`, `databaseProfile`: name (Bosman's table of known databases), season, data year, staff form, own exe, ok / warn / no for each game |
| SHA-256 | sha256.ts | plain TypeScript, so the profiles also run in a renderer |
| Files on disk | `cm0102-core/dist/src/node` (node/io.ts) | `openSave`, `openDatabase`, `writeSave`, `writeDatabase`, `writeFileSafely`, `defaultSchema`, `gameSchema` |

The core (everything outside `node/`) uses only `Uint8Array` / `DataView`, so it also runs in an Electron renderer or
a browser bundle. `node/` adds the file system.

## Use

```ts
import { openSave, writeSave, defaultSchema, gameSchema } from "cm0102-core/dist/src/node";
import { staffName, playerRating, rawForRating, ratingContext, ageOn, shortPosition, positionRatingsOf } from "cm0102-core";

const schema = gameSchema("C:/Games/CM 01-02 Bosman Edition/game") ?? defaultSchema();
const save = openSave("C:/.../AEK 2001-07-25.sav", schema);
const staff = save.table("staff"), players = save.table("player");

const s = 1234, p = staff.link(s, "player", players);        // -1 = no player data
staffName(save, s);                                         // "Zinedine Zidane"
ageOn(staff.get(s, "born"), save.gameDate);                  // 29
const ctx = ratingContext(players, p);
playerRating(schema, "passing", players.get(p, "passing"), ctx);   // 19 (what the game shows)

// set Passing to 16 as the game will show it
players.set(p, "passing", rawForRating(schema, "passing", 16, ctx));
staff.set(s, "wage", 25000);
writeSave(save, "C:/.../AEK 2001-07-25.sav");               // temp file -> re-open and compare -> backups/ -> replace
```

Database:

```ts
const db = openDatabase("C:/Games/CM 01-02 Bosman Edition/game/Data");
db.table("club").set(5, "name", "New Name");
writeDatabase(db, "C:/.../Data");   // backups/<date-time>/ holds the old copies of the changed files
```

`node dist/examples/summary.js <file.sav | Data folder>` prints the best ten players.

Profiles:

```ts
import { detectGame, databaseProfile, findDatabases } from "cm0102-core/dist/src/node";

const game = detectGame("C:/Games/CM 01-02 Bosman Edition");   // kind "bosman", version "0.8.10", databases, rules
for (const dir of findDatabases("D:/CM Databases")) {
  const p = databaseProfile(dir);
  console.log(p.name, p.known?.name, p.season.text, p.games.original.status, p.games.bosman.status);
  for (const n of p.games.bosman.notes) console.log("  ", n.level, n.text);
}
```

`node dist/examples/check-databases.js <folder> [report.md] [report.json]` reads every database under a folder whole and
writes a report.

## Safety rules

- Nothing is written unless asked; reading a table changes nothing. An unchanged save written back is the same file,
  byte for byte. A change touches only the bytes of the changed fields (and, in a save, the stored form of that part
  and the offsets in the header).
- Every write goes to a temporary file in the same folder, is read back and checked (a save is opened again and every
  part compared), then the old file is copied into `backups/`, then the new one replaces it (rename, with retries for
  Windows locks). A database writes and checks **all** changed files before it replaces the first.
- Values are checked against the range of their field type; a text must fit its field and use characters the game can
  show. A link value past its table is read as "no record" (`link()` gives -1) and left as it is (schema.json rule).
- A Bosman save whose `bosman_schema.dat` names another schema version than the schema.json in use is refused.
- Rows of clubs, stadiums and cities are removed with `db/deletes.ts`. Whoever adds or removes rows moves the links with `db/links.ts` (`moveAllLinks`), never with a list of its own.

## The rating rule (and a difference from CM Scout)

In a save, 18 attributes are s8 bytes relative to the player's current ability (schema.json `tables.player.save.ratings`,
cm0102.exe 0x538bc0 / 0x543540 / 0x544380): `x = 10 + 0.05 (2 raw + a)`, `rating = trunc(clamp((x + 0.1 x²) / 3 + 0.5, 1, 20))`.
`a` is the CA, or **CA × 0.1** for: crossing, dribbling, finishing, marking, movement and vision of a goalkeeper rated 20,
and handling and reflexes of everyone with a goalkeeper rating below 15.

- Unscaled: identical to CM Scout 4.0.1 for every raw byte and CA 1-200 (test).
- Scaled ("low"): CM Scout uses `trunc(CA / 12)`, applies it from goalkeeper 15, and also to one on ones and throw ins.
  On the test saves about 2 % of the values the game's profile shows differ by that (mostly Reflexes of outfield
  players; also goalkeepers' Crossing, Finishing, etc.). The library follows schema.json (read from the game's code);
  it was not checked against the game's screen. One on ones, penalties and throw ins are never shown by the original
  game: their rule is the schema's inference.

## Not in schema.json (taken from elsewhere)

- The game date: `general.dat` at byte 3944 (as CM Scout reads it).
- Position, contract and squad status texts (CM Scout's CMFunctions).

## Build and tests

```
npm install
npm test          # tsc, then node --test (63 tests)
```

The tests use the real files of a game folder: `CM_TEST_GAME=<Bosman folder with game/Data*>`, `CM_TEST_SAVES=<folder
of .sav files>`, `CM_TEST_INSTALL=<folder with both games>` and `CM_TEST_DBS=<folder of databases>` (the full run). Without it, the tests that need them are skipped. They cover: every part of
the three test saves decodes and re-encodes to the game's own bytes; unchanged write = same file; one-field edits change
only those bytes, on disk too, with backups; stored <-> compressed conversion; contract.dat / scout_manager.dat read
exactly through their sections; Data, Data-3.9.60, Data-3.9.65 load with the counts of index.dat and every name / club /
nation text round-trips; ratings, ages and positions against CM Scout's rules on every player of the saves.

## Licences

- Library code: MIT (LICENSE).
- `schema/schema.json` is a copy of `packaging/schema.json` of CM 01/02 Bosman Edition 0.8.10 (GPL-3.0, the same file
  the game ships as `game/schema.json`). It is data that the library reads, kept as a separate file under its own
  licence; an app can read the player's own copy with `gameSchema()` instead.
- `test/fixtures/db-save-form` comes from CM Database Tool's test data (MIT).
- `src/data/knownDatabases.ts`: the names, seasons and file hashes of Bosman Edition's table of known databases
  (docs/research/rules-0.6.0/databases-signatures.tsv, GPL-3.0; facts only).
- `src/data/keysites.ts` and `src/data/neededNames.ts`: places and texts read from cm0102.exe 3.9.68 (keysites.ts from
  CM Database Tool 3.0.18).
