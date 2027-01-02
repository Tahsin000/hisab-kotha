# Hisab Kotha design guide

Read this before changing any screen. `src/ui/tokens.css` holds the same values in code. If the two disagree, fix one of them in the same change.

## Direction

- **Product:** a daily money notebook for people in Bangladesh who would rather say "বাজার ৫০০ টাকা" than fill in a form.
- **Character:** steady, familiar, quick.
- **World:** the হালখাতা, the cloth-bound shop ledger tied with white thread.
- **Moment:** the balance cover on Home. It is the only large block of colour in the app.
- **Signature:** one line of white running stitch on the spine of a ledger. It appears on the balance cover, the empty-list drawing and the top of a shared picture, and nowhere else.
- **Logo:** four marker tally marks (হিসাব) whose heights rise and fall like a voice (কথা), closed by one turmeric stroke, `#F2B63C`. Do not straighten or even out the strokes. Turmeric belongs to the logo and is not used in the app.
- **Pictures:** show the app where it is used, on a table beside a written খাতা, in daylight. No floating phones on a flat colour. Numbers in a picture must match the app screen beside them.

## Colour

Surfaces stay close to grey. Green is for the balance cover, the main action and the selected tab. Red means money you owe, or a delete action. An ordinary expense is not an error, so it is never red.

| Role | Light | Dark |
| --- | --- | --- |
| Page | `#F3F5F4` | `#121614` |
| Surface | `#FFFFFF` | `#1A201D` |
| Raised | `#E8ECEA` | `#27302C` |
| Text | `#16201C` | `#E9EEEB` |
| Secondary text | `#47544E` | `#AEB9B3` |
| Muted text | `#5F6C66` | `#8F9B95` |
| Cover | `#145C45` | `#174F3E` |
| Action | `#145C45` | `#7CCBAA` |
| Text on action | `#FFFFFF` | `#0D2219` |
| Owed or delete | `#A8322A` | `#F09A92` |
| Chart bar, not selected | `#B4C0BA` | `#4A5751` |

Text needs a contrast of at least 4.5 to 1 against its surface. `npm run shots` measures this.

## Type

One family, Anek Bangla, bundled with the app so it works offline. It draws Bangla and Latin letters to match.

| Use | Size / line | Weight |
| --- | --- | --- |
| Total on the cover | 40 / 48 | 600 |
| Screen title | 22 / 32 | 600 |
| Section title | 17 / 24 | 600 |
| Body, inputs, amounts | 16 / 24 | 400 or 500 |
| Labels and details | 14 / 20 | 400 |
| Tab labels | 12 / 16 | 500 |

- Nothing goes below 12 px. Sizes use `rem` so the phone's text size setting works.
- Bangla has marks above and below the letters. Never use a line height under 1.2.
- No letter spacing on Bangla. No italics. No capitals for labels.

## Spacing and alignment

- Steps: 4, 8, 12, 16, 24, 32. The base rhythm is 8.
- Page edge: 16. Every title, label and row starts on that line.
- Amounts align right in one column, with tabular figures. The taka sign sits next to the number.
- A long name wraps or is cut with an ellipsis. The amount never wraps and never shrinks.
- Touch targets are at least 48 by 48, with 8 between neighbours.
- The save button stays above the keyboard and the system bar.

## Shape

- Controls 10, panels 16, bottom sheet 20 on the top corners only.
- Lists are rows on the page with a hairline between them. Do not put each row in its own card.
- No shadows. A bottom sheet dims the page behind it instead.

## Icons

Lucide, 1.75 stroke. 24 in the tab bar and 20 elsewhere. They take the colour of the text beside them. No emoji.

An entry row starts with one icon for its category or type, in muted text colour. Money coming in has a plus sign and the action colour.

## Charts

- Spending over time is bars, one per day, in one quiet colour. Only the chosen day uses the action colour.
- The chosen day's date and amount are written above the bars, so nobody has to guess a value from its height.
- Categories are a ranked list with a thin bar each. The pale part of a bar is the budget. Over budget turns the bar red and says by how much.
- No pie charts, no second axis, no colour per category.

## Khata

- A khata is a group of entries, not a place where money sits. Do not show a balance for one, and do not give it the green cover.
- Home shows the two open khatas used last. The bottom bar stays at five tabs. A sixth would make the labels too narrow at 360 wide.
- The budget bar sits right under the spent and budget amounts. Income goes below it, because the bar does not count it.
- "Paid from" lists the accounts and credit. Its lines always add up to the spent amount above.
- A closed khata goes to the end of the list and loses its add button. It stays readable.
- In Bangla, do not use "খাত" for category anywhere near "খাতা". The category field is "কিসের খরচ".
- The icon is `NotebookText`.

## Selecting

- Press and hold starts it. There is also a visible "বাছুন" button, because nobody can see a hold.
- A check mark takes the place of the row's icon, so nothing moves.
- Three actions sit at the bottom, over the tabs. Delete is the last one and always asks first, with the total.
- Only entries on the screen count. One that a filter hides is never deleted or shared.

## Shared picture

- 1080 wide, at most 2200 tall. A longer list becomes several pictures, because chat apps shrink a long one until it cannot be read.
- Always in light colours. Oldest day first. Totals on top.
- It never shows balances or accounts. A khata picture also leaves out loans and repayments.
- The person sees the exact picture before sending it.

## The person's own lists

- Every list in the form ends with a line for adding to it.
- Taking an item off a list never changes old entries.
- A custom category gets the `Tag` icon. Nobody has to choose an icon or a colour.

## Motion

- 160 ms for a press, 240 ms for a sheet, `cubic-bezier(0.22, 1, 0.36, 1)`.
- Lottie is used in three places: listening, saved, and an empty list. Listening is the only one that loops, because the microphone really is on.
- With reduced motion turned on, show the still frame.

## Words

Follow `.claude/skills/plain-writing/SKILL.md`. Every string lives in `src/ui/strings.ts` in both languages.

## Check before merging

1. Look at 360 by 640 and 412 by 915, light and dark, Bangla and English.
2. Look at 360 wide with text at 130%.
3. No sideways scrolling, no clipped Bangla marks, no amount on two lines.
4. Only one thing on the screen is asking for attention.
