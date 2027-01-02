# Changelog

Versions follow [Semantic Versioning](https://semver.org). Anything marked beta may still change.

## 0.1.0-beta.4 (2027-01-02)

### Added

- Your own accounts, categories and entry types. Add one in Settings or from the form, and it appears in every form. The app also knows the name when you say it: "রকেটে চা ২০ টাকা".
- Each account you add has its own balance on Home.
- An entry type of your own works like one of the eight built-in types, so balances stay right. Zakat works like an expense, an Eid bonus like income.
- Share as a picture, through WhatsApp, Messenger or any other app: a whole khata, the entries you select, or one entry. You see the picture before it is sent. It does not show your balances or accounts.
- Press and hold an entry to select several, then share them, put them in a khata, delete them or save them as CSV.
- Reports and each khata show which account the money came from. Reports also show the spending of each khata.

### Changed

- **Goods bought on credit now count as spending on the day you buy them.** Before, they were never counted, not even after you paid the shop. Totals for past months can go up because of this. Balances do not change.
- Backup files include your own lists. Backups from older versions still restore, but older versions cannot read a backup made by this one.
- CSV files have an "Own type" column at the end

### Updating

Install the new APK over the old one. Entries, khatas, balances and budgets stay.

## 0.1.0-beta.3 (2027-01-02)

### Added

- Khata (খাতা): a separate book for a tour, a market trip or an event. Each khata shows what was spent, what was bought on credit, and what is left of its optional budget.
- A khata can be renamed, closed, reopened or deleted. Deleting one keeps its entries.
- A khata field when adding or editing an entry. One choice covers every item in a spoken sentence.
- A khata filter in Entries, and the two khatas used last on Home

### Changed

- In Bangla, the category field is now called "কিসের খরচ". The old word, "খাত", looked too much like "খাতা".
- Backup files include khatas. Backups from older versions still restore, but older versions cannot read a backup made by this one.
- CSV files have a Khata column at the end. CSV files without it still import.

### Updating

Install the new APK over the old one. Entries, balances and budgets stay. Old entries start with no khata, and you can move them into one by editing them.

## 0.1.0-beta.2 (2026-12-31)

### Changed

- New app icon: tally marks whose heights rise and fall like a voice
- New README cover
- The Download button gives out the APK kept in `download/`

## 0.1.0-beta.1 (2026-12-31)

First Android version.

### Added

- Voice entry in Bangla and English through the phone's own speech service
- SQLite storage on the phone
- Search, filters and full editing, with a date for each entry
- A page for each person with credit and loans
- Monthly report with category budgets
- Backup, restore, CSV export and CSV import, including files from the old web version
- Dark colours and English text

### Fixed since the web version

- Amounts are read from spoken sentences. The old version never found one.
- English sentences are no longer split at the letter "n".
- "ধার দেওয়া" is saved as a loan you gave, not as an expense.
- CSV files have real line breaks.
