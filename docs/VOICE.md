# How voice entry works

This report explains how Hisab Kotha turns speech into filled form fields, and how to build the same thing in another app.

## Short answers

| Question | Answer |
| --- | --- |
| What detects the voice? | Android's built-in `SpeechRecognizer`. It passes the audio to the speech service on the phone, which is Google's on most phones. |
| Which package? | No speech package. A small Capacitor plugin written for this app, `VoicePlugin.java`, calls the Android API. `@capacitor/core` connects it to React. |
| Why does it need internet? | The phone's speech service needs it when the offline language is not installed. With that language installed, speech can work offline. |
| How do the fields fill themselves? | A parser turns the sentence into an object. React `useState` holds that object and the inputs display it. |
| Redux or Radix? | Neither. Redux is a state library and Radix is a UI component library. This feature uses plain React state and native HTML inputs. |
| Is AI used to understand the sentence? | Not in this app. The parser is ordinary TypeScript with word lists and regular expressions. The phone's speech service does the speech recognition. |

## The whole flow

```text
Microphone
   |
   v
Phone's speech service           audio becomes text
   |
   v
VoicePlugin.java                 sends "text" and "end" events
   |  Capacitor bridge
   v
src/platform/voice.ts            startVoice(): one interface for phone and browser
   |
   v
src/screens/AddEntry.tsx         words shown live in the text box
   |  when speech ends
   v
src/domain/parser.ts             parseSentence(): text becomes entries
   |
   v
React state (items)              the review list and its form fields
   |  person checks and taps Save
   v
SQLite on the phone
```

There are two separate jobs here:

1. **Speech to text.** The phone does this.
2. **Text to fields.** The app does this, and it never needs internet.

## Step 1: speech to text

File: `android/app/src/main/java/io/github/tahsin000/hisabkotha/VoicePlugin.java`

When you tap the microphone, the plugin:

1. Asks for the `RECORD_AUDIO` permission if it does not have it yet.
2. Checks whether the offline language is installed (Android 13 and newer).
3. Creates the on-device recogniser if it is, or the phone's normal one if not.
4. Starts listening with an `Intent` that carries the settings.

```java
new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "bn-BD")
    .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
```

`EXTRA_PARTIAL_RESULTS` is why words appear while you are still speaking. Android calls `onPartialResults` several times, then `onResults` once at the end. The plugin forwards both to JavaScript:

```java
notifyListeners("text", new JSObject().put("text", texts.get(0)));
notifyListeners("end", new JSObject().put("problem", problem));
```

The app only receives text. It does not record or store an audio file.

## Why it needs internet

The app itself has no internet permission. `AndroidManifest.xml` removes it. The connection belongs to the phone's speech service, which is a separate app.

| State on the phone | What happens |
| --- | --- |
| Offline language installed, Android 13 or newer | The on-device recogniser is used. No internet needed. |
| Offline language can be downloaded | The normal service is used and may need internet. Settings shows a download button. |
| Phone gives no answer, or Android is older than 13 | The normal service is used and may need internet. |

If voice stops without internet on your phone, the offline language is probably not installed, or the phone does not offer Bangla offline. Open Settings in the app and read the Voice section. If there is a download button, tap it, wait for the download, then test in airplane mode.

When the service works online, the voice goes to its provider. State this in the privacy text of any app that uses this method.

## Step 2: one interface for the rest of the app

File: `src/platform/voice.ts`

The screen does not know about Android. It calls one function:

```ts
const session = startVoice('bn', {
  onText: (text) => { /* runs many times while speaking */ },
  onEnd: (problem) => { /* runs once, null means no problem */ },
})

session.stop()    // finish and wait for the last words
session.cancel()  // stop now and ignore the rest
```

Behind it are two versions: the Android plugin on a phone, and the browser's Web Speech API during `npm run dev`. This is the **adapter pattern**. An iPhone version could be added without changing the screen.

Android error codes are also reduced to six simple names: `denied`, `missing`, `network`, `silent`, `language` and `failed`. Each has its own message on screen.

## Step 3: text to fields

File: `src/domain/parser.ts`

`parseSentence(text, today)` is a pure function. Text goes in and a list of entries comes out. It works in this order:

1. Clean the text: one Unicode form for Bangla letters, and Bangla digits changed to Latin digits.
2. Split it into entries at commas, "আর", "এবং" and "and". If there are no commas, split it by the amounts.
3. Find the amount, including words such as "পাঁচশ" and "আড়াই হাজার". Quantities such as "২ কেজি" are skipped.
4. Find the type, account, category, person and date from word lists.
5. Mark the entry `unsure` when the evidence is weak, so the person is asked to check it.

The person's own accounts, categories and types are understood too. `parseSentence` gets the lists as its third argument. Before anything else, each name it finds is swapped for one private character, so a name such as "Card 2" is not read as an amount. Short endings such as রকেটে and রকেটের are recognised. A very different spoken form is not.

The parser does not choose a khata. The person picks one in the "কোন খাতায়" field above the microphone, or opens the screen from a khata, and every entry in the sentence is saved there.

Output from the current parser. Amounts are stored in paisa, so ৳500 is `50000`:

| Sentence | Result |
| --- | --- |
| বাজার ৫০০ টাকা রিকশা ৪০ টাকা | Two expenses: `50000` in groceries and `4000` in transport |
| রহিমকে ৩০০ টাকা ধার দিলাম | `lend`, `30000`, person রহিম |
| বিকাশে ইন্টারনেট বিল পাঁচশ টাকা | `expense`, `50000`, account `bkash`, category `bills` |

The limit of this method is that it only knows the words in its lists. A new way of saying something needs a new word and a new test in `parser.test.ts`.

## Step 4: how the fields fill themselves

Files: `src/screens/AddEntry.tsx` and `src/ui/EntryFields.tsx`

The technique is called **controlled inputs**. Nothing types into the input. The input displays whatever is in React state, so changing the state changes the field.

The live words:

```tsx
const [words, setWords] = useState('')

startVoice(language, { onText: (text) => setWords(text), onEnd })

<textarea value={words} onChange={(e) => setWords(e.target.value)} />
```

The form fields, shortened:

```tsx
const found = parseSentence(text, today)
setItems(found.map((item, key) => ({ ...item, key })))

<EntryFields value={item} onChange={(next) => updateItem(next)} />

// inside EntryFields
<input value={value.description} onChange={(e) => set({ description: e.target.value })} />
```

Voice and typing both write to the same state. That is why you can speak first and correct by hand afterwards. The same `EntryFields` component is also used for typed entries.

Redux would add nothing here, because only this screen needs the data. Consider a shared store if several screens must read the same voice session.

## Patterns to remember

| Pattern | Where | Why |
| --- | --- | --- |
| Native plugin (bridge) | `VoicePlugin.java` | Lets web code use an Android feature |
| Adapter | `voice.ts` | Hides the platform from the screen |
| Events | `text` and `end` | Speech arrives in pieces, not as one answer |
| Pure function | `parser.ts` | Can be tested without a phone or microphone |
| Controlled inputs | `EntryFields.tsx` | State fills the fields |
| Review before saving | `AddEntry.tsx` | Speech is sometimes heard wrongly, and this is money |

## Using it in another app

The parser and the state technique work anywhere. Only the speech part changes:

| App type | Speech to text option |
| --- | --- |
| Capacitor | Copy `VoicePlugin.java` and `voice.ts`, or look at `@capacitor-community/speech-recognition` |
| React Native or Expo | `expo-speech-recognition` |
| Flutter | `speech_to_text` |
| Website | Web Speech API. Browser support varies, so keep typing available. |
| Native Android | `SpeechRecognizer` directly |
| Native iPhone | Apple's Speech framework, `SFSpeechRecognizer` |

These packages were not tested for this report. Check that each one is maintained and supports your language before choosing it.

To copy the Capacitor version:

1. Copy `VoicePlugin.java` and change its package name.
2. Call `registerPlugin(VoicePlugin.class)` in `MainActivity`, before `super.onCreate`.
3. Add the `RECORD_AUDIO` permission and the `android.speech.RecognitionService` query to `AndroidManifest.xml`. Android 11 and newer need the query to find the speech service.
4. Copy `voice.ts` and change its `Language` import and language tags.
5. Write a parser for your own fields. Start with its tests.
6. Put the result in state and show it for review before saving.

If your sentences are too varied for word lists, a language model that returns JSON can replace the parser. That usually adds internet use, cost and delay, and it sends the text to another service. The other steps stay the same.

## Details that are easy to miss

- **Late events.** An old session can still send text after a new one starts. The plugin numbers each session and ignores old ones.
- **App in the background.** `handleOnPause` closes the microphone.
- **Failure after some words.** If the connection drops halfway, the words already heard are still used.
- **No answer from the phone.** The offline check gives up after 1.5 seconds and uses the normal service.
- **Damaged numbers.** Speech services sometimes write "40" as "4D". The parser marks such entries for checking.
- **Typing always works.** Voice is never the only way to add an entry.
