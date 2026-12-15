# Importing the foundation's data

The hackathon runs on fictional data. The real data is handed over later by the Fidaa Foundation, as
spreadsheets or exports. This document describes how to load it: **file formats**, the **dry run**, the
**command line tool** and the **back-office screen**. Both entry points use the same code
(`src/lib/importer.ts`), so they accept the same files and report the same errors.

## Principles

- **Two steps.** A file is first *planned* (validated row by row, nothing written), then *applied*.
- **All or nothing.** The whole file is written in one database transaction. If a single row is invalid,
  nothing is imported: fix the file and run it again.
- **Create or update.** A martyr row without `public_id` creates a new record and receives the next
  permanent identifier (`ATH-0001`, `ATH-0002`…). A row with an existing `public_id` updates that record.
  A `public_id` that does not exist is an error (identifiers are assigned by the platform, never by the file).
- **Nothing is published by accident.** `status` defaults to `draft`. Records become public only when the
  file says `published` or when staff publish them in the back office.
- **Traceable.** Every import writes one entry in the tamper-evident audit journal (who, which file, how
  many rows created and updated). Imports run from the command line are signed `cli`.
- Search columns (the Arabic / Latin name keys) and the content fingerprint of each record are recomputed
  automatically. Imported rows are never flagged as demo data.

## Files

- **CSV**, UTF-8 (with or without BOM). The first line holds the column names. The delimiter is detected:
  `,` or `;` (spreadsheets with a French locale export `;`). Fields may be quoted, and a quoted field may
  contain line breaks, the delimiter, and doubled quotes (`""`).
- **JSON**: an array of flat objects using the same keys as the CSV columns.
- Column order is free. Unknown columns are reported as a warning and ignored. Empty optional cells are fine.
- **Dates**: `YYYY-MM-DD` (also accepted: `DD/MM/YYYY` and `9 جانفي 2011`). Impossible or future dates are rejected.
- **Coordinates**: decimal degrees, `.` or `,` as decimal separator. Latitude must be between 30 and 38 and
  longitude between 7 and 12 (Tunisia), which catches swapped columns.
- **Governorate** (`region`): its code (`kasserine`, `sidi-bouzid`, `ben-arous`…) or its name in Arabic,
  French or English (`القصرين`, `ولاية القصرين`, `Kasserine`). An unknown governorate is an error.

### Martyrs

| Column | Required | Notes |
|---|---|---|
| `public_id` | no | empty = create; `ATH-0001` = update that record |
| `first_name_ar`, `last_name_ar` | **yes** | Arabic is the reference spelling |
| `first_name_fr`, `last_name_fr` | no | Latin spelling, used by the French / English interface and by search |
| `father_name_ar`, `father_name_fr` | no | father's name alone, without "بن" |
| `official_number` | no | rank on the official list of martyrs (`07` is read as 7) |
| `marital_status` | no | `single`, `married`, `divorced`, `widowed`, or the Arabic word (`متزوج`…); shown to staff only |
| `birth_date`, `birth_place_ar`, `birth_place_fr` | no | |
| `death_date`, `death_place_ar`, `death_place_fr` | no | date and place of martyrdom |
| `death_lat`, `death_lng` | no | both or neither; an approximate location is enough |
| `region` | no | governorate |
| `bio_ar`, `bio_fr`, `bio_en` | no | short biography; only text provided by the foundation or the family |
| `status` | no | `draft` (default) or `published` |

Also checked: birth date not after the date of martyrdom; a `public_id` appearing twice in the file.

### Memorials

| Column | Required | Notes |
|---|---|---|
| `slug` | no | empty or unknown = create (the slug is derived from the Latin name); existing slug = update |
| `name_ar` | **yes** | |
| `name_fr`, `name_en` | no | |
| `story_ar`, `story_fr`, `story_en` | no | the story of the memorial |
| `address_ar`, `address_fr`, `address_en` | no | an empty translation falls back to another language |
| `region` | no | governorate |
| `lat`, `lng` | **yes** | exact position: the field visitor's walk relies on it |
| `status` | no | `draft` (default) or `published` |
| `martyr_public_ids` | no | identifiers of the linked martyrs, separated by `\|` (`ATH-0001\|ATH-0002`) |

On creation each memorial receives its QR code, which never changes afterwards. On update, the list in
`martyr_public_ids` **replaces** the memorial's links. Import the martyrs first, then the memorials, so the
identifiers exist.

### Samples

Fictional rows only, ready to try:

- [`samples/martyrs.sample.csv`](samples/martyrs.sample.csv) (includes a quoted multi-line field)
- [`samples/martyrs.sample.json`](samples/martyrs.sample.json)
- [`samples/monuments.sample.csv`](samples/monuments.sample.csv) (`;` delimiter, decimal commas)
- [`samples/martyr-record.template.docx`](samples/martyr-record.template.docx): a fictional record sheet showing the
  expected fields. The importer does not read Word files; copy the values into a CSV or JSON file.

## Command line

```bash
# 1. dry run: validates and prints the report, writes nothing
npm run import -- --kind martyrs --file data/martyrs.csv --dry-run

# 2. apply
npm run import -- --kind martyrs --file data/martyrs.csv
npm run import -- --kind monuments --file data/monuments.json
```

Inside the Docker installation, run it in the application container, with the file placed in a mounted folder:

```bash
docker compose exec app npm run import -- --kind martyrs --file /data/import/martyrs.csv --dry-run
```

The report lists the number of rows read, to create and to update, then every problem with its **line
number** and **column**:

```
kind: martyrs
rows read: 3
to create: 0
to update: 0
errors: 6  warnings: 1
  line 1 [foo] عمود غير معروف (تمّ تجاهله)
  line 2 [public_id] لا يوجد ملف بهذا المعرّف: ATH-9999 (اترك الخانة فارغة لإنشاء ملف جديد)
  line 3 [first_name_ar] حقل إجباري
  line 3 [death_date] تاريخ غير صالح (المطلوب: YYYY-MM-DD)
```

Exit codes: `0` success (or clean dry run), `1` the file has errors and nothing was written, `2` wrong arguments.
The database is taken from `DATABASE_URL`.

## Back-office screen

**فضاء الإدارة ← استيراد المعطيات** (`/admin/import`), reserved to the system administrator (permission `import`).

1. Choose the kind (martyrs or memorials) and the CSV / JSON file (up to 12 MB or 20 000 rows; use the
   command line beyond that).
2. **معاينة**: the dry run. The screen shows the counts, a sample of the rows, the warnings, and every error
   with its line and column. Nothing is written.
3. **تأكيد الاستيراد** appears only when the file has no error. The server validates the file again before
   writing: the preview is never trusted.

## Before loading the real data: remove the demo data

Every fictional row created by `npm run db:seed -- --demo` carries `is_demo = true`. On the same screen,
**حذف البيانات التجريبية** deletes all of them (martyrs, memorials, testimonies, timeline events, and the
candles lit for those records) after the word `DEMO` is typed as confirmation. Real records, staff
accounts and the audit journal are not touched, and the removal itself is recorded in the journal.

Recommended order for the official launch:

1. back up the database;
2. remove the demo data;
3. dry-run, then import the martyrs file;
4. dry-run, then import the memorials file;
5. review the drafts in the back office and publish.
