import { addDays } from './dates'
import { MAX_PAISA, toLatinDigits } from './money'
import { defaultAccount } from './lists'
import { hasCategory, type Account, type Category, type EntryDraft, type EntryType, type Lists } from './types'

export interface ParsedEntry extends EntryDraft {
  /** True when the type or amount rests on weak evidence and the person should check it. */
  unsure: boolean
}

// Bangla letters such as য় can arrive as one code point or two. NFC gives one form for both.
const nfc = (text: string) => text.normalize('NFC')
const alternatives = (words: string) => nfc(words).trim().split(/\s*\|\s*/).join('|')

const START = '(?<![\\p{L}\\p{M}\\p{N}])'
const END = '(?![\\p{L}\\p{M}\\p{N}])'

/** Matches the start of a word, so বাজার also matches বাজারে. */
const stem = (words: string) => new RegExp(`${START}(?:${alternatives(words)})`, 'iu')
/** Matches a whole word, so চা does not match চাল. */
const word = (words: string) => new RegExp(`${START}(?:${alternatives(words)})${END}`, 'iu')

// The person's own names
//
// Each one is swapped for a single private character before anything else is read. A name such as
// "Card 2" or "Food and drink" then cannot be taken for an amount or split in two.

const FIRST_MARK = 0xe000
const MARK = /[\ue000-\uf8ff]/u
/** Endings that Bangla joins to a name, as in রকেটে and রকেটের. */
const CASE_ENDING = '(?:তে|কে|এর|ের|এ|ে|র|য়)?'

interface Mark {
  kind: keyof Lists
  id: string
  base?: EntryType
  /** What was said, to put back into the description. */
  text: string
}

function markNames(text: string, lists: Lists | undefined): { text: string; marks: Mark[] } {
  const marks: Mark[] = []
  if (!lists) return { text, marks }
  const names = (['types', 'accounts', 'categories'] as const)
    .flatMap((kind) => lists[kind].filter((x) => x.name && !x.hidden).map((x) => ({ kind, id: x.id, name: toLatinDigits(nfc(x.name!)) })))
    .sort((a, b) => b.name.length - a.name.length)
  for (const { name, kind, id } of names) {
    const base = kind === 'types' ? lists.types.find((t) => t.id === id)?.base : undefined
    const spoken = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
    text = text.replace(new RegExp(`${START}${spoken}${nfc(CASE_ENDING)}${END}`, 'giu'), (found) => {
      marks.push({ kind, id, base, text: found })
      return ` ${String.fromCharCode(FIRST_MARK + marks.length - 1)} `
    })
  }
  return { text, marks }
}

// Numbers

const NUMBER_WORDS: Record<string, number> = {}
const addNumbers = (start: number, words: string) =>
  nfc(words).split(' ').forEach((w, i) => w.split('/').forEach((form) => (NUMBER_WORDS[form] = start + i)))
addNumbers(1, 'এক/একটা দুই/দু তিন চার পাঁচ/পাচ ছয়/ছ সাত আট নয় দশ')
addNumbers(11, 'এগারো/এগার বারো/বার তেরো/তের চৌদ্দ পনেরো/পনের ষোলো/ষোল সতেরো/সতের আঠারো/আঠার উনিশ বিশ/কুড়ি')
addNumbers(21, 'একুশ বাইশ তেইশ চব্বিশ পঁচিশ/পচিশ ছাব্বিশ সাতাশ আটাশ/আঠাশ ঊনত্রিশ/উনত্রিশ ত্রিশ/তিরিশ')
addNumbers(31, 'একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ/উনচল্লিশ চল্লিশ')
addNumbers(41, 'একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ/উনপঞ্চাশ পঞ্চাশ')
addNumbers(51, 'একান্ন বায়ান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট/উনষাট ষাট')
addNumbers(61, 'একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর/উনসত্তর সত্তর')
addNumbers(71, 'একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি/উনআশি আশি')
addNumbers(81, 'একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি অষ্টাশি/আটাশি ঊননব্বই/উননব্বই নব্বই')
addNumbers(91, 'একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই')

const SCALES: Record<string, number> = Object.fromEntries(
  Object.entries({ শত: 100, শো: 100, শ: 100, hundred: 100, হাজার: 1000, thousand: 1000, k: 1000, লাখ: 100_000, লক্ষ: 100_000, lakh: 100_000 }).map(
    ([k, v]) => [nfc(k), v],
  ),
)
const FIXED_MIXED: Record<string, number> = { [nfc('দেড়')]: 1.5, [nfc('আড়াই')]: 2.5 }
const HALF_MORE = nfc('সাড়ে')
const QUARTER_MORE = nfc('সোয়া')
const QUARTER_LESS = nfc('পৌনে')
const CURRENCY = /^(?:৳|টাকা(?:র|য়|য়)?|টাক|tk|taka|bdt)$/iu
// "বার" is also "times", "ছ" and "দু" are fragments. They only count as numbers next to a scale or currency.
const WEAK_NUMBERS = new Set(['বার', 'তের', 'ছ', 'দু', 'এক', 'একটা'].map(nfc))

interface FoundNumber {
  value: number
  from: number
  to: number
  currency: boolean
}

// Speech services sometimes write "40" as "4D". A digit joined to a letter that is not a known unit is suspect.
const DAMAGED_NUMBER = /\d(?!(?:k|tk|taka|bdt|kg|g|gm|l|ml|pcs)(?![a-z]))[a-z]|[a-z]\d/i

const tokenize = (text: string) => text.match(/৳|\d+(?:\.\d+)?|[\p{L}\p{M}]+|[^\s\p{L}\p{M}\d৳]/gu) ?? []

/** "পাঁচশ" and "পাঁচশো" arrive as one word. */
function splitJoinedScale(token: string): [number, number] | null {
  for (const suffix of ['শত', 'শো', 'শ']) {
    if (!token.endsWith(suffix)) continue
    const head = NUMBER_WORDS[token.slice(0, -suffix.length)]
    if (head !== undefined && head < 100) return [head, 100]
  }
  return null
}

function findNumbers(tokens: string[]): FoundNumber[] {
  const found: FoundNumber[] = []
  let i = 0
  while (i < tokens.length) {
    const from = i
    let total = 0
    let current: number | null = null
    let shift = 0
    let strong = false
    while (i < tokens.length) {
      const token = tokens[i]!.toLowerCase()
      const joined = current === null ? splitJoinedScale(token) : null
      const scale = SCALES[token]
      const next = tokens[i + 1]?.toLowerCase() ?? ''
      if (/^\d/.test(token) && current === null) {
        current = Number(token)
        strong = true
      } else if (joined) {
        total += (joined[0] + shift) * joined[1]
        shift = 0
        strong = true
      } else if (NUMBER_WORDS[token] !== undefined && current === null) {
        current = NUMBER_WORDS[token]
        if (!WEAK_NUMBERS.has(token)) strong = true
      } else if (FIXED_MIXED[token] !== undefined && current === null) {
        current = FIXED_MIXED[token]
        strong = true
      } else if ([HALF_MORE, QUARTER_MORE, QUARTER_LESS].includes(token) && current === null) {
        shift = token === HALF_MORE ? 0.5 : token === QUARTER_MORE ? 0.25 : -0.25
        if (SCALES[next] !== undefined) current = 1
      } else if (scale !== undefined && (current !== null || i === from)) {
        total += ((current ?? 1) + shift) * scale
        current = null
        shift = 0
        strong = true
      } else break
      i++
    }
    if (i === from) {
      i++
      continue
    }
    const value = total + (current ?? 0) + (current === null ? 0 : shift)
    const before = from > 0 && tokens[from - 1] === '৳'
    const after = CURRENCY.test(tokens[i] ?? '')
    if (value > 0 && (strong || before || after)) {
      found.push({ value, from: before ? from - 1 : from, to: after ? i + 1 : i, currency: before || after })
    }
  }
  return found
}

const UNIT = word(
  'কেজি | কিলো | গ্রাম | লিটার | টা | টি | খানা | পিস | জন | ডজন | হালি | প্যাকেট | দিন | মাস | তারিখ | ' +
    'kg | g | gm | l | ml | pcs | pieces | dozen | packet | packets | people | days | months',
)

/** Leaves out quantities, such as the 2 in "2 kg rice 120" and the চার in "চার বন্ধুর খাবার ৫০০ টাকা". */
function findAmounts(tokens: string[]) {
  const numbers = findNumbers(tokens)
  const priced = numbers.filter((n) => n.currency || !UNIT.test(tokens[n.to] ?? ''))
  const marked = priced.some((n) => n.currency)
  const amounts = priced.filter((n) => n.currency || !marked || n.value >= 10)
  return amounts.length ? amounts : numbers.slice(-1)
}

const pickAmount = (tokens: string[]) => {
  const amounts = findAmounts(tokens)
  return amounts.findLast((n) => n.currency) ?? amounts.at(-1)
}

// Meaning

const LOAN = stem('ধার | ঋণ | লোন | কর্জ | loan')
const CREDIT = new RegExp(`${stem('বাকি | বাকী | বকেয়া').source}|${word('ধারে | due | on credit | credit').source}`, 'iu')
const PAY_BACK = stem('পরিশোধ | শোধ | repaid | repay | repayment | paid back | pay back | paid off')
const GAVE = word('দিলাম | দিয়েছি | দিছি | দেওয়া | দেয়া | দিই | gave | given | paid')
const TOOK = word('নিলাম | নিয়েছি | নিছি | নেওয়া | নেয়া | নিই | took | taken')
const CAME_BACK = stem(
  'ফেরত পেলাম | ফেরত পেয়েছি | ফেরত দিল | ফেরত দিয়েছে | ফেরত দিছে | আদায় | collected | got back | returned | paid me back',
)
const I_RETURNED = stem('ফেরত দিলাম | ফেরত দিয়েছি | ফেরত দিছি')
const INCOME = new RegExp(
  `${word('আয় | income | salary | deposit | deposited | received | earned').source}|${stem('বেতন | জমা | পেলাম | পেয়েছি').source}`,
  'iu',
)
const FROM_SOMEONE = word('থেকে | from')

function readType(text: string): { type: EntryType; unsure: boolean } {
  const sure = (type: EntryType) => ({ type, unsure: false })
  if (CREDIT.test(text) && (PAY_BACK.test(text) || word('দিলাম | দিয়েছি | paid').test(text)) && !LOAN.test(text)) return sure('credit_payment')
  if (/paid me back/i.test(text)) return sure('lend_collect')
  if (I_RETURNED.test(text)) return sure('borrow_repay')
  if (CAME_BACK.test(text)) return sure('lend_collect')
  if (PAY_BACK.test(text)) return { type: 'borrow_repay', unsure: !LOAN.test(text) && !/repa|paid back|pay back/i.test(text) }
  if (word('lent | lend').test(text) || (LOAN.test(text) && GAVE.test(text))) return sure('lend')
  if (stem('borrow').test(text) || (LOAN.test(text) && TOOK.test(text))) return sure('borrow')
  if (CREDIT.test(text)) return sure('credit_purchase')
  if (LOAN.test(text)) return { type: FROM_SOMEONE.test(text) ? 'borrow' : 'lend', unsure: true }
  if (INCOME.test(text)) return sure('income')
  return sure('expense')
}

const ACCOUNT_WORDS: [Account, RegExp][] = [
  ['bkash', stem('বিকাশ | bkash | b-kash | bikash')],
  ['bank', stem('ব্যাংক | ব্যাঙ্ক | কার্ড | bank | card')],
  ['cash', stem('নগদ | ক্যাশ | cash')],
]
const readAccount = (text: string): Account | undefined => ACCOUNT_WORDS.find(([, re]) => re.test(text))?.[0]

const CATEGORY_WORDS: [Category, RegExp][] = [
  ['health', stem('ওষুধ | ঔষধ | ডাক্তার | হাসপাতাল | medicine | doctor | hospital | pharmacy')],
  ['bills', stem('বিল | বিদ্যুৎ | গ্যাস | ইন্টারনেট | রিচার্জ | বাসা ভাড়া | bill | internet | electricity | recharge | rent')],
  [
    'transport',
    new RegExp(`${stem('বাসে | বাস ভাড়া | রিকশা | রিক্সা | সিএনজি | যাতায়াত | ভাড়া | ট্রেন | transport | uber | pathao | rickshaw | train').source}|${word('বাস | bus').source}`, 'iu'),
  ],
  ['groceries', stem('বাজার | মুদি | সবজি | মাছ | মাংস | চাল | ডাল | তেল | ডিম | দুধ | grocer | market | vegetable | fish | rice | egg | milk')],
  [
    'food',
    new RegExp(`${stem('খাবার | ভাত | নাস্তা | নাশতা | বিস্কুট | চায়ের | food | lunch | dinner | breakfast | snack | coffee').source}|${word('চা | কফি | tea').source}`, 'iu'),
  ],
  ['shopping', stem('কেনাকাটা | জামা | কাপড় | জুতা | shopping | clothes | shoe | shirt')],
]
const readCategory = (text: string): Category => CATEGORY_WORDS.find(([, re]) => re.test(text))?.[0] ?? 'other'

const YESTERDAY = word('গতকাল | গতকালকে | yesterday')
const TODAY = word('আজ | আজকে | আজকের | today')

// People

const NOT_A_NAME = new RegExp(
  [
    stem('বিকাশ | bkash | ব্যাংক | ব্যাঙ্ক | bank | নগদ | ক্যাশ | cash | ধার | ঋণ | লোন | loan | পাওনা | বাকি | টাকা | দোকান থেকে').source,
    word('আজ | আজকে | গতকাল | গতকালকে | আমি | আমার | আমাকে | কাছ | কাছে | থেকে | a | an | the | my | i | me | money').source,
  ].join('|'),
  'iu',
)

function stripGenitive(name: string) {
  if (name.endsWith('ের')) return name.slice(0, -2)
  return /[\p{M}]র$/u.test(name) ? name.slice(0, -1) : name
}

function readPerson(tokens: string[]): string {
  const isName = (t: string | undefined) => !!t && /^[\p{L}\p{M}]+$/u.test(t) && !NOT_A_NAME.test(t) && NUMBER_WORDS[t] === undefined
  // Titles follow the name in Bangla, so "রহিম চাচাকে" needs the word before as well.
  const withEarlier = (index: number, last: string) => {
    const earlier = tokens[index - 1]
    return isName(earlier) ? `${earlier} ${last}` : last
  }
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!
    const next = tokens[i + 1]
    if ((token === 'থেকে' || token === 'কাছ' || token === 'কাছে') && i > 0 && isName(tokens[i - 1])) {
      return withEarlier(i - 1, token === 'থেকে' ? tokens[i - 1]! : stripGenitive(tokens[i - 1]!))
    }
    if (/^(to|from|lent|by)$/i.test(token) && isName(next)) return next!
    if (/.{2,}কে$/u.test(token) && isName(token)) return withEarlier(i, token.slice(0, -2))
  }
  return ''
}

// Sentences

function splitSentence(text: string): string[] {
  const breaks = new RegExp(`${START}(?:${alternatives('এবং | আর | তারপর | এরপর | and | then')})${END}`, 'giu')
  const parts = text
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(breaks, ',')
    .split(/[,;\n।]+/)
    .map((p) => p.trim())
    .filter(Boolean)
  // "চা, বিস্কুট ৫০ টাকা" is one purchase, so a part with no amount joins the next one.
  const merged: string[] = []
  let waiting = ''
  for (const part of parts) {
    const whole = waiting ? `${waiting}, ${part}` : part
    if (findNumbers(tokenize(whole)).length) {
      merged.push(whole)
      waiting = ''
    } else waiting = whole
  }
  if (waiting && merged.length) merged[merged.length - 1] += `, ${waiting}`
  return merged
}

/** Words that finish an entry when they come right after its amount, as in "৩০০ টাকা ধার দিলাম". */
const ENDING = new RegExp(
  [
    word(
      'ধার | ঋণ | লোন | দিলাম | দিয়েছি | দিছি | দেওয়া | দেয়া | দিল | দিয়েছে | দিয়ে | নিলাম | নিয়েছি | নিছি | নেওয়া | নেয়া | ' +
        'পরিশোধ | শোধ | ফেরত | আদায় | পেলাম | পেয়েছি | খরচ | হয়েছে | হইছে | হলো | হল | লেগেছে | লাগছে | গেছে | গেল | ' +
        'করলাম | করেছি | করছি | বাকি | জমা | by | in | with | via | on | credit | back | loan',
    ).source,
    ...ACCOUNT_WORDS.map(([, re]) => re.source),
  ].join('|'),
  'iu',
)

/** Speech services rarely write commas, so "বাজার ৫০০ টাকা রিকশা ৪০ টাকা" has to be split by its amounts. */
function splitByAmounts(part: string, endsEntry: (token: string) => boolean): string[] {
  const tokens = tokenize(part)
  const amounts = findAmounts(tokens)
  if (amounts.length < 2) return [part]
  const amountFirst = amounts[0]!.from === 0
  const pieces: string[] = []
  let start = 0
  amounts.slice(0, -1).forEach((amount, i) => {
    const next = amounts[i + 1]!.from
    let cut = amount.to
    if (amountFirst) cut = next
    else {
      while (cut < next) {
        if (/^(to|from)$/i.test(tokens[cut]!) && cut + 1 < next) cut += 2
        else if (ENDING.test(tokens[cut]!) || endsEntry(tokens[cut]!)) cut++
        else break
      }
    }
    pieces.push(tokens.slice(start, cut).join(' '))
    start = cut
  })
  return [...pieces, tokens.slice(start).join(' ')]
}

function readDescription(tokens: string[], amount: FoundNumber) {
  const remaining = tokens.filter((_, i) => i < amount.from || i >= amount.to).join(' ')
  const drop = [
    ...ACCOUNT_WORDS.map(([, re]) => re.source + '[\\p{L}\\p{M}]*'),
    YESTERDAY.source,
    TODAY.source,
    word('বাকি | বাকিতে | বাকী | বাকীতে | ধারে | due | on credit | spent | for | খরচ | খরচ হয়েছে | দিলাম | দিয়েছি | by | with | in | on').source,
  ].join('|')
  return remaining
    .replace(new RegExp(drop, 'giu'), ' ')
    .replace(/\s+([,.])/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.\-:]+|[\s,.\-:]+$/g, '')
}

/** With `lists`, the person's own accounts, categories and types are understood as well. */
export function parseSentence(input: string, today: string, lists?: Lists): ParsedEntry[] {
  const { text, marks } = markNames(toLatinDigits(nfc(input)), lists)
  const markOf = (token: string) => (MARK.test(token) ? marks[token.charCodeAt(0) - FIRST_MARK] : undefined)
  const isAccount = (token: string) => markOf(token)?.kind === 'accounts'
  return splitSentence(text).flatMap((part) => splitByAmounts(part, isAccount)).flatMap((part) => {
    const tokens = tokenize(part)
    const amount = pickAmount(tokens)
    if (!amount) return []
    const paisa = Math.round(amount.value * 100)
    if (paisa <= 0 || paisa > MAX_PAISA) return []
    const own = (kind: keyof Lists) => tokens.map(markOf).find((m) => m?.kind === kind)
    const ownType = own('types')
    const { type, unsure } = ownType?.base ? { type: ownType.base, unsure: false } : readType(part)
    const words = tokens.filter((token) => !isAccount(token))
    const description = () => {
      const at = pickAmount(words)
      return at ? readDescription(words, at).replace(new RegExp(MARK, 'gu'), (m) => markOf(m)?.text ?? '') : ''
    }
    const plain = hasCategory(type) || type === 'income'
    return [
      {
        type,
        typeId: ownType?.id ?? null,
        unsure: unsure || DAMAGED_NUMBER.test(part),
        amount: paisa,
        account: type === 'credit_purchase' ? null : (own('accounts')?.id ?? readAccount(part) ?? (lists ? defaultAccount(lists) : 'cash')),
        category: hasCategory(type) ? (own('categories')?.id ?? readCategory(part)) : 'other',
        description: plain ? description() : '',
        person: type === 'expense' || type === 'income' ? '' : readPerson(tokens),
        date: YESTERDAY.test(part) ? addDays(today, -1) : today,
        khataId: null,
      },
    ]
  })
}
