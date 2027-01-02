<p align="center">
  <img src="docs/images/cover.jpg" alt="Hisab Kotha open on a phone, lying on a hand-written notebook with the same entries" width="100%">
</p>

<h1 align="center">Hisab Kotha</h1>

<p align="center">
  An Android money notebook in Bangla and English.<br>
  Say "বাজার ৫০০ টাকা" and it writes the entry. Everything is stored on your phone.
</p>

<p align="center">
  <a href="https://github.com/Tahsin000/hisab-kotha/raw/main/download/hisab-kotha.apk"><img src="docs/images/download.png" alt="Download the APK" height="56"></a>
</p>

<p align="center">
  Beta version 0.1.0-beta.4. For Android 8.0 or newer, with Android System WebView up to date.
</p>

**New in 0.1.0-beta.4.** Add your own accounts, categories and entry types, and share a khata or selected entries as a picture. Goods bought on credit now count as spending, so some past totals can go up. See the [changelog](CHANGELOG.md).

**New in 0.1.0-beta.3.** Khata: a separate book for a tour, a market trip or an event.

> [!NOTE]
> This is a beta. Save a backup from Settings now and then, and check important totals yourself.

## Screenshots

| Home | Speak or type | Check before saving |
| :---: | :---: | :---: |
| <img src="docs/images/home.png" width="240" alt="Home with balances, two khatas and weekly spending"> | <img src="docs/images/speak.png" width="240" alt="New entry screen with the khata field and the microphone button"> | <img src="docs/images/review.png" width="240" alt="Three entries read from one sentence"> |

| Entries | People | Reports |
| :---: | :---: | :---: |
| <img src="docs/images/entries.png" width="240" alt="Entries grouped by day with search and filters"> | <img src="docs/images/people.png" width="240" alt="Who you owe and who owes you"> | <img src="docs/images/reports.png" width="240" alt="Monthly spending by day and category"> |

| Khata list | Inside a khata | Open a new one |
| :---: | :---: | :---: |
| <img src="docs/images/khatas.png" width="240" alt="Open and closed khatas with the amount spent in each"> | <img src="docs/images/khata.png" width="240" alt="A tour khata with its budget, categories and entries"> | <img src="docs/images/khata-new.png" width="240" alt="Name and optional budget for a new khata"> |

| Select several | Share as a picture | Your own accounts |
| :---: | :---: | :---: |
| <img src="docs/images/select.png" width="240" alt="Two entries selected, with share, move and delete below"> | <img src="docs/images/share.png" width="240" alt="A tour khata as a picture, ready to send"> | <img src="docs/images/accounts.png" width="240" alt="List of accounts with two added by the person"> |

## Install

1. Open this page on your phone and tap **Download** above.
2. Open the downloaded file. Android asks whether your browser may install apps. Allow it.
3. Tap **Install**. If Play Protect shows a message about an unknown developer, choose to install anyway. It appears because the app is not on the Play Store.
4. Open Hisab Kotha and write how much money you have now in cash, bKash and bank.

To update later, install the new APK over the old one. Your entries stay.

## What it does

- **Voice entry.** One sentence can hold several entries: "বাজার ৫০০ টাকা, রিকশা ৪০ টাকা আর চা ১০ টাকা". You check the list before anything is saved.
- **Khata.** Open one for a tour, a market trip or an event, with a budget if you want one. Its page shows only that spending, by category and by day. Close it when you are done.
- **Share.** Send a khata, the entries you select or one entry as a picture through WhatsApp, Messenger or another app.
- **A balance for each account.** Cash, bKash and bank are there from the start. Add others, such as Rocket or a card.
- **Your own lists.** Add accounts, categories and entry types once. They appear in the form and work in speech.
- **Credit and loans.** Each person has a page showing what you owe and what they owe you.
- **Reports.** Spending by day, category, account and khata, with an optional monthly budget for each category.
- **Search.** By words, name, type, month or khata.
- **Backup.** Save everything to one file and restore it on another phone. CSV export and import are there too.
- **Bangla and English,** in light and dark.

### Sentences it understands

| You say | It writes |
| --- | --- |
| বাজার পাঁচশ টাকা | Expense, 500, groceries, cash |
| রহিমকে বিকাশে ৩০০ টাকা ধার দিলাম | Lent to রহিম, 300, bKash |
| করিমের কাছ থেকে দেড় হাজার টাকা ধার নিলাম | Borrowed from করিম, 1,500, cash |
| গতকাল রিকশা ৪০ টাকা | Expense, 40, transport, dated yesterday |
| বাকিতে চাল ৬০০ টাকা | Bought on credit, 600, groceries |

## Voice and internet

The app uses the speech service already on your phone. If the offline language is installed, speech works without internet. If not, the phone's service needs a connection, and the app tells you so. On Android 13 and newer, Settings offers the offline download when your phone has one for your language. Typing always works offline.

## Your data

- Entries are stored in a SQLite database on the phone.
- The app has no internet permission, no account, no ads and no tracking.
- A shared picture goes only to the app you choose. It leaves out your balances and accounts.
- The only permission it asks for is the microphone, the first time you tap it.
- Speech is handled by the phone's own speech service. When that service works online, it sends your voice to its provider, which is Google on most phones.
- Uninstalling the app deletes the entries. Save a backup first.

## How balances change

| Type | Effect on the chosen account |
| --- | --- |
| Expense, credit paid, loan repaid, lent | Goes down |
| Income, borrowed, loan collected | Goes up |
| Bought on credit | No change until you pay |

Reports count a cost on the day you buy, paid or on credit. Paying the shop later lowers your balance and what you owe, and is not counted as spending again.

An entry type of your own changes balances in the same way as the built-in type you chose for it.

A khata only groups entries. Putting an entry in one, moving it or deleting the khata changes no balance, and the entry still counts once in the monthly report.

## Build it yourself

You need Node 24, Java 21 and the Android SDK.

```bash
git clone https://github.com/Tahsin000/hisab-kotha.git
cd hisab-kotha
npm install
npm run dev     # preview in a browser, with sample entries
npm run check   # text check, types and tests
npm run apk     # signed APK in release/ and download/
```

[CONTRIBUTING.md](CONTRIBUTING.md) explains the signing key and the project rules.

### Project layout

```text
src/domain      Money, sentence reading, balances, reports, backup. No screen code.
src/data        SQLite tables, versions and queries
src/platform    Voice, files and the back button
src/screens     One file for each screen
src/ui          Shared parts, colours and all text in both languages
android         Android project with three small Java plugins
download        The APK behind the Download button
docs            Design guide, logo and pictures
.claude/skills  Design and writing rules for AI coding tools
legacy          The first web version of this app
```

Built with React, TypeScript and [Capacitor](https://capacitorjs.com). The font is [Anek Bangla](https://github.com/EkType/Anek). The cover is a 3D scene made in Blender with CC0 props from [Poly Haven](https://polyhaven.com) and the Alkatra and Atma fonts. The app screen on the phone is a real screenshot.

## Planned

- Recurring entries, such as monthly rent
- Reminders for loans
- App lock

## Developed by

**Tahsin Abrar**: [LinkedIn](https://www.linkedin.com/in/tahsin-abrar/) and [GitHub](https://github.com/Tahsin000)

Bug reports and pull requests are welcome in either language.

## License

[MIT](LICENSE)
