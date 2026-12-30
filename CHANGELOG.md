# Changelog

Versions follow [Semantic Versioning](https://semver.org). Anything marked beta may still change.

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
