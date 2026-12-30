# Contributing

Open an issue first for anything larger than a small fix. Bangla and English are both fine.

## Rules

- Read [docs/DESIGN.md](docs/DESIGN.md) before changing a screen.
- Follow [.claude/skills/plain-writing/SKILL.md](.claude/skills/plain-writing/SKILL.md) for app text and documents.
- `npm run check` must pass. It covers wording, types and tests.
- `npm run shots` needs Google Chrome. It opens every screen in four looks and reports sideways scroll, small buttons and weak contrast. Pictures go to `.shots/`.

## Common changes

**A sentence is read wrongly.** Add it to `src/domain/parser.test.ts` with the result you expect, then change `src/domain/parser.ts`.

**The database needs a new column or table.** Add a new item at the end of `MIGRATIONS` in `src/data/schema.ts`. Never edit an item that has been released.

**The logo or an animation changes.** Edit `docs/brand/*.svg` or `scripts/make-animations.mjs`, then run `npm run icons`.

## Build the APK

You need Node 24, Java 21 and the Android SDK with platform 37.

1. Write both folders in `android/local.properties`. Git ignores this file.

   ```properties
   sdk.dir=D:/Android/Sdk
   java.home=C:/path/to/jdk-21
   ```

2. Make your own signing key once and keep it outside the project.

   ```bash
   mkdir ~/.hisab-kotha
   keytool -genkeypair -keystore ~/.hisab-kotha/release.p12 -storetype PKCS12 -alias hisab-kotha -keyalg RSA -keysize 4096 -validity 10950
   ```

3. Create `~/.hisab-kotha/signing.properties`.

   ```properties
   storeFile=release.p12
   keyAlias=hisab-kotha
   storePassword=your password
   ```

4. Run `npm run apk`. The file appears in `release/`, and a copy goes to `download/`.

An APK signed with your key cannot update one signed by the maintainer. Uninstall the other one first, after saving a backup.

## Release

1. Raise `version` in `package.json` and `versionCode` in `android/app/build.gradle`.
2. Update `CHANGELOG.md`, and the version in `README.md`.
3. Run `npm run apk` and install the result over the previous version on a phone.
4. Commit `download/hisab-kotha.apk`. The Download button in `README.md` gives out the copy on the `main` branch.
5. If you want a release page too, create a GitHub release with the tag `v` plus the version, mark it as a pre-release while in beta, and attach the APK.
