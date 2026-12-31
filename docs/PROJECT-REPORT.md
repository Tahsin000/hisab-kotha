# Hisab Kotha project report

How the app is built, from the first decision to the APK, written for a project manager who may need to brief a developer on a similar app. It describes version 0.1.0-beta.2, 31 December 2026.

Related documents: [DESIGN.md](DESIGN.md) for the look, [VOICE.md](VOICE.md) for voice entry in depth, [CONTRIBUTING.md](../CONTRIBUTING.md) for build commands.

## 1. The short version

- **The app is React and TypeScript.** `.tsx` files are TypeScript files that contain React screens.
- **Node.js is not inside the app.** It runs on the developer's computer to build, test and package. The phone never runs it.
- **Capacitor turns the web app into an Android app.** It shows the React screens in Android's WebView (a browser engine without the browser) and connects them to phone features.
- **Java is a small part.** Four files, 423 lines, for the database, the microphone, saving files and starting the app.
- **Gradle makes the APK.** It compiles the Java, adds the built React files, and signs the result.
- **There is no server.** All data stays in a SQLite database on the phone.

The usual name for this kind of app is **hybrid**: web screens inside a native Android shell.

## 2. Which technology does what

| Technology | Job | In the APK? |
| --- | --- | --- |
| React 19 | Draws the screens and updates them when data changes | Yes |
| TypeScript 7 | JavaScript with type checks, so many mistakes are found before the app runs | As plain JavaScript |
| CSS | Colours, spacing, light and dark | Yes |
| Capacitor 9 | Bridge between the React code and Android | Yes |
| Java 21 | The Android side of that bridge | Yes, compiled |
| SQLite | The database. It is already part of Android | Uses Android's copy |
| Lottie | Three small animations: listening, saved, empty list | Yes |
| Lucide | Icons | Yes |
| Anek Bangla | Font for Bangla and English, bundled so it works offline | Yes |
| Node.js 24 | Runs all the developer tools below | No |
| Vite 8 | Development preview, and bundling the code into a few small files | No |
| Vitest 5 | Runs the automatic tests | No |
| Playwright | Opens the screens in Chrome, takes pictures and measures them | No |
| Gradle and the Android SDK | Build the APK | No |

Not used, because the app does not need them: Redux, a UI component library, a backend, a login system and analytics.

## 3. Architecture

### The idea

Clean architecture has one main rule: **the business rules must not depend on the screen, the database or the phone.** Outer parts may know about inner parts, never the other way round.

```text
+------------------------------------------------------------+
|  SCREENS AND UI        src/screens, src/ui                 |
|  What the person sees and taps                             |
|                                                            |
|   +----------------------------------------------------+   |
|   |  APP STATE         src/App.tsx, src/book.ts        |   |
|   |  Which screen is open, load, save, show a message  |   |
|   |                                                    |   |
|   |   +--------------------+  +--------------------+   |   |
|   |   |  DATA              |  |  PLATFORM          |   |   |
|   |   |  src/data          |  |  src/platform      |   |   |
|   |   |  Tables, queries   |  |  Voice, files, back|   |   |
|   |   +--------------------+  +--------------------+   |   |
|   |                                                    |   |
|   |          +------------------------------+          |   |
|   |          |  DOMAIN      src/domain      |          |   |
|   |          |  Money rules. Knows nothing  |          |   |
|   |          |  about the parts around it   |          |   |
|   |          +------------------------------+          |   |
|   +----------------------------------------------------+   |
+------------------------------------------------------------+
            |  Capacitor bridge, used by data and platform
            v
     Java plugins in android/      Android and SQLite
```

This is a practical, light version of clean architecture. A textbook version would add separate "use case" classes and more interfaces. For an app this size that would mean more files without a clear gain.

### The layers

Line counts leave out tests.

| Layer | Folder | Lines | What is in it |
| --- | --- | --- | --- |
| Domain | `src/domain` | 658 | Entry types, money, sentence reading, balances, reports, backup format |
| Data | `src/data` | 154 | Table definitions, database versions, all SQL queries |
| Platform | `src/platform` | 156 | Voice, saving files, Android's back button |
| App state | `src/App.tsx`, `book.ts`, `route.ts`, `main.tsx` | 193 | Start-up, navigation, shared data |
| Screens | `src/screens` | 760 | Eight screens, one file each |
| UI | `src/ui` | 892 | Shared parts, styles, all text in both languages |
| Android | `android/.../hisabkotha` | 423 | Three plugins and the start-up file |

### Why the separation pays off

| If this changes | Only this part changes |
| --- | --- |
| A new way of saying an expense | `src/domain/parser.ts` and its test |
| A new look | `src/ui` and `src/screens` |
| A different database | `src/data/driver.ts`, plus queries if the SQL differs |
| An iPhone version | Mostly new native plugins. Domain and screens can stay |
| A new language | Mainly `src/ui/strings.ts`, plus the parser's word lists |

It also makes testing cheap. The money rules run in under a second on a computer, with no phone.

## 4. What happens when someone adds an entry

The person says "রহিমকে বিকাশে ৩০০ টাকা ধার দিলাম".

| Step | Where | What happens |
| --- | --- | --- |
| 1 | `AddEntry.tsx` | The person taps the microphone |
| 2 | `platform/voice.ts` | Asks the Java side to start listening |
| 3 | `VoicePlugin.java` | Android's speech service turns the voice into text |
| 4 | `domain/parser.ts` | The text becomes an entry: lent, 300 taka, bKash, রহিম |
| 5 | `AddEntry.tsx` | The entry is shown for checking. Nothing is saved yet |
| 6 | `book.ts` | The person taps Save, and the state layer calls the repository |
| 7 | `data/repository.ts` | Prepares the SQL |
| 8 | `DatabasePlugin.java` | Writes to SQLite in one transaction: everything is saved, or nothing |
| 9 | `book.ts` | Reloads the data, and every screen shows the new numbers |

The parser is ordinary code with word lists. It is not an AI model, so it is free to run, works offline and gives the same answer every time. Its limit is that it only knows the words it was given.

## 5. Rules that protect the money

These are decisions worth copying into any finance app.

| Decision | Reason |
| --- | --- |
| Money is stored in whole paisa. ৳500 is `50000` | Computers make small rounding errors with decimals |
| Balances are never stored. They are calculated from the opening balance and the entries | A stored total can drift away from the entries |
| One table says how each of the 8 entry types moves money (`ledger.ts`) | The rule exists in one place |
| Buying on credit does not change a balance until it is paid | No money has moved yet |
| The database also refuses bad data, such as an amount of zero | A second guard if the app code has a mistake |
| A database change is added as a new version. Released versions are never edited | Phones with the old version can update without losing data |
| A backup file is checked completely before it replaces anything | A damaged file cannot destroy good data |
| Voice entries are reviewed before saving | Speech is sometimes heard wrongly |

The database has six tables: `entries`, `people`, `accounts`, `categories`, `budgets` and `settings`.

## 6. Privacy and security

- The app has **no internet permission**. It is removed in `AndroidManifest.xml`, so the app itself cannot send data out.
- The microphone is the only permission it asks for, at the first tap.
- Speech is handled by the phone's speech service. When that works online, the voice goes to its provider, which is Google on most phones. Tell users this.
- Files are saved through Android's own "save as" screen, so no storage permission is needed.
- The database is excluded from cloud backup. On Android 12 and newer it can move in a direct phone-to-phone transfer.
- The database is not separately encrypted and there is no app lock yet. It relies on Android keeping each app's files private.

## 7. How the work was done

The project has four large commits, so git does not show each small step. The phases below are the logical order, taken from the code and documents. They are not a dated log.

| Phase | What was done | Result |
| --- | --- | --- |
| 1. Study the old version | The first version was a single web page (PWA). Its faults were listed: spoken amounts were never found, English sentences were split at the letter "n", and "ধার দেওয়া" was saved as an expense | `legacy/`, `CHANGELOG.md` |
| 2. Choose the approach | React with Capacitor, SQLite on the phone, no server | `package.json`, `capacitor.config.json` |
| 3. Set the design rules | Colours, type sizes, spacing, wording | `docs/DESIGN.md`, `src/ui/tokens.css` |
| 4. Write the domain | Money, balances, parser, reports, each with tests | `src/domain` |
| 5. Write the data layer | Tables, versions, queries, tested on a real SQLite database | `src/data` |
| 6. Write the Android plugins | Database, voice, files | `android/` |
| 7. Build the screens | Eight screens, two languages, light and dark | `src/screens`, `src/ui` |
| 8. Check | Text check, type check, tests, screen pictures | `npm run check`, `npm run shots` |
| 9. Package | Icon, signing key, signed APK | `npm run apk` |
| 10. Publish | README, licence, download button | GitHub |

The order matters. The money rules come before the screens, because a wrong balance costs more to fix after the screens depend on it.

## 8. From code to APK

One command does everything: `npm run apk`.

```text
React and TypeScript code
   |  1. Check: wording, types, tests. Any failure stops the build
   v
   |  2. Vite bundles the code into dist/ (HTML, CSS, JavaScript, fonts)
   v
   |  3. Capacitor copies dist/ into the Android project
   v
   |  4. Gradle compiles the Java, removes unused code, packs and signs
   v
Signed APK, about 1.2 MB, in release/ and download/
```

Three things a project manager should know:

1. **The signing key.** Android accepts an update only if it is signed with the same key as the installed app. If a key you manage yourself is lost, people must uninstall and start again. Keep it outside the code, with a safe copy and a named owner.
2. **The version code.** It must go up by one with every release, or the update will not install.
3. **APK or Play Store.** This APK is for direct download. For a new app, Google Play asks for an AAB file instead, along with a developer account, a privacy policy and store forms. Check Google's current rules before planning a store launch.

The app supports Android 8.0 and newer (API 26) and targets API 37.

## 9. Quality checks

| Check | Command | What it covers |
| --- | --- | --- |
| Wording | `npm run lint:text` | Banned words and punctuation in app text and documents |
| Types | `npm run typecheck` | Code that does not fit together |
| Tests | `npm run test` | 98 tests: 53 parser, 20 ledger, 17 backup, 8 database |
| Screens | `npm run shots` | 16 screen states in 4 looks: sideways scroll, small buttons, weak contrast, wrong totals |

When this report was written, all 98 tests passed and the screen check found no problems.

**What is not covered:**

- The Java plugins have no automatic tests. Voice, file saving and updating over an old version must be tried by hand on phones.
- The checks run only when someone runs them. There is no automatic run on GitHub yet.
- The repository has no record of which phone models were tested. Voice behaves differently between phones, so this is the first gap to close.

## 10. Known limits

- Android only. No iPhone version.
- No sync between phones. Moving data uses a backup file or a phone transfer.
- Uninstalling deletes the data unless a backup was saved.
- All entries are loaded into memory at start. This is simple and suits a personal notebook. Test it with several years of data before promising more.
- Bangla speech quality depends on the phone's speech service.
- Planned: recurring entries, loan reminders, app lock.

## 11. Was this the right approach?

| Approach | Choose it when | Cost |
| --- | --- | --- |
| **React with Capacitor (used here)** | Forms, lists and reports, and the team knows web development | Phone features may need small native plugins |
| React Native | The team knows React and wants native screen parts | More Android and iPhone details to manage |
| Flutter | One look on both platforms, with a lot of custom drawing | The team must know Dart |
| Kotlin, fully native | Heavy use of the camera, Bluetooth, background work or widgets | Android only. iPhone is separate work |
| PWA (website only) | Quick trial with no installation file | Weaker access to phone features |

For a money notebook made of forms and lists, Capacitor fits. For a game, a video editor or an app that works constantly in the background, it would not.

## 12. Briefing a developer

### Decide these first

1. Who uses it, and what is the one task they do most?
2. Must it work offline? This changes the whole architecture.
3. Does data stay on the phone or go to a server? A server adds login, security, hosting and monthly cost.
4. Android only, or iPhone too?
5. Which languages?
6. Direct APK or Play Store?
7. Which phone permissions are really needed?
8. What must never go wrong? Here it is the balance.

### Brief you can copy

Replace the parts in square brackets.

```text
Project: [name], an Android app for [users] to [main task].

Technology
- React and TypeScript (strict mode), Vite, Capacitor.
- SQLite on the device. No server in version 1.
- Write a native plugin only when no maintained one fits. Explain each new package.

Architecture
- domain: business rules. No imports from React, Capacitor, the database or screens.
- data: tables, migrations and queries. SQL is written only here.
- platform: phone features, each behind a small TypeScript interface.
- screens and ui: display and input only. No business calculations.
- All visible text in one file, for [languages].

Data rules
- Store money as whole numbers in the smallest unit.
- Calculate balances from entries. Do not store them.
- Save related changes in one transaction.
- Never edit a released migration. Add a new one.

Quality
- Write domain tests before the screens.
- One command runs all checks, and a failed check stops the build.
- Run the same checks automatically on every push.
- Test on at least [3] real phones, including one old and one low-cost model.

Design
- Agree on colours, type sizes and spacing before building screens.
- Support light and dark, large text, and touch targets of at least 48 by 48.

Privacy
- Ask only for these permissions: [list]. Explain each one.
- State what leaves the phone and who receives it.

Delivery
- Signed APK [and AAB], made with one documented command.
- Signing key handed over safely and never stored in the code.
- README, changelog, and build steps that a new developer can follow.
```

### Milestones to ask for

| Milestone | Ask to see |
| --- | --- |
| 1. Rules | Passing tests for the business rules, with examples you wrote yourself |
| 2. First full path | One entry added, saved and still there after a restart, on a real phone |
| 3. All screens | Every screen in every language, light and dark |
| 4. Hard cases | No internet, permission refused, wrong input, damaged backup, large text |
| 5. Release | The new version installed over the old one with the data still there |

Ask for milestone 2 early. It proves the riskiest part, the link between the screen, the native code and the database, before the rest is built on it.

### Questions that show whether the work is sound

- Where is this rule written? There should be one answer.
- Can you show me the test for it?
- What happens to existing users' data when the database changes?
- What happens if the app closes in the middle of saving?
- Where is the signing key, and who else can reach it?
- Can another developer build it from the README alone?

## 13. Words you will hear

| Word | Meaning |
| --- | --- |
| APK | The file that installs an Android app |
| AAB | The file Google Play uses to make APKs for each phone |
| WebView | The browser engine inside an app |
| Plugin | Native code that gives the web part access to a phone feature |
| Bridge | The channel that carries messages between JavaScript and Java |
| Domain | The business rules, separate from screens and storage |
| Repository | The code that loads and saves data for the rest of the app. Also the word for a project on GitHub |
| Migration | A step that updates the database structure and keeps the data |
| Transaction | A group of changes that all succeed or all fail |
| State | The data a screen is showing now |
| Build | Turning source code into something that can be installed |
| Signing | Marking an APK with a private key, to prove who made it |
| PWA | A website that can be added to the home screen |
