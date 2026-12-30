---
name: plain-writing
description: Writing rules for Hisab Kotha in Bangla and English. Use when writing app text, README, changelog, release notes, commit messages or any other words in this project.
---

# Plain writing

## Rules

- No em dashes. Use a full stop, a comma or brackets. `npm run lint:text` fails the build if it finds one.
- Say what the thing does. Leave out praise for the app.
- A button names its action: "সংরক্ষণ করুন", "Save entry". The message afterwards uses the same verb: "সংরক্ষণ হয়েছে", "Entry saved".
- An error says what happened and what to do next. It does not apologise.
- An empty screen says how to add the first item.
- No exclamation marks, no emoji, no greeting headlines.
- Sentence case in English.
- Do not claim something that has not been tested. If voice needs internet on some phones, say so.

## Bangla

- Write the way people speak about money: খরচ, বাকি, ধার, পাওনা. Avoid stiff accounting terms.
- Use আপনি forms.
- Use Bangla digits in Bangla text and Latin digits in English text. Do not mix them in one line.
- Keep bKash as a brand name in English and বিকাশ in Bangla.

## Words to avoid

The list is in `scripts/check-text.mjs`, so the check and this skill cannot drift apart. If a sentence only works with one of those words, it has nothing to say yet.

## Before finishing

Read it aloud. Cut the sentence that would fit any other app.
