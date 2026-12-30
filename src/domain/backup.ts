import type { Balances } from './ledger'
import { MAX_PAISA, parseAmount } from './money'
import { ACCOUNTS, CATEGORIES, ENTRY_TYPES, hasCategory, needsAccount, type Account, type Category, type Entry, type EntryDraft, type EntryType } from './types'

export interface Backup {
  entries: Entry[]
  opening: Balances
  budgets: Partial<Record<Category, number>>
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v) === true
const isPaisa = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= MAX_PAISA
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T)

export const makeBackup = ({ entries, opening, budgets }: Backup, now: string) =>
  JSON.stringify({ app: 'hisab-kotha', format: 1, savedAt: now, opening, budgets, entries }, null, 1)

/** Returns null unless every part of the file is usable, so a damaged file cannot replace good data. */
export function readBackup(text: string): Backup | null {
  let file: Record<string, unknown>
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (file?.app !== 'hisab-kotha' || file.format !== 1 || !Array.isArray(file.entries)) return null
  const opening = file.opening as Balances
  const budgets = (file.budgets ?? {}) as Record<string, unknown>
  if (!opening || !ACCOUNTS.every((a) => Number.isSafeInteger(opening[a]))) return null
  if (!Object.entries(budgets).every(([c, a]) => oneOf(CATEGORIES, c) && isPaisa(a))) return null
  const ids = new Set<string>()
  const good = (file.entries as Entry[]).every((e) => {
    if (!e || typeof e.id !== 'string' || ids.has(e.id)) return false
    ids.add(e.id)
    return (
      oneOf(ENTRY_TYPES, e.type) && isPaisa(e.amount) && oneOf(CATEGORIES, e.category) && isDay(e.date) &&
      (needsAccount(e.type) ? oneOf(ACCOUNTS, e.account) : e.account === null) &&
      [e.description, e.person, e.createdAt].every((v) => typeof v === 'string')
    )
  })
  return good ? { entries: file.entries as Entry[], opening: { cash: opening.cash, bkash: opening.bkash, bank: opening.bank }, budgets } : null
}

// CSV

export interface Labels {
  types: Record<EntryType, string>
  accounts: Record<Account, string>
  categories: Record<Category, string>
}

const HEADER = ['Date', 'Description', 'Type', 'Category', 'Method', 'Person', 'Amount']

export function makeCsv(entries: readonly Entry[], labels: Labels) {
  const rows = entries.map((e) => [
    e.date, e.description, labels.types[e.type], hasCategory(e.type) ? labels.categories[e.category] : '',
    e.account ? labels.accounts[e.account] : '', e.person, (e.amount / 100).toFixed(2),
  ])
  return '\ufeff' + [HEADER, ...rows].map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\r\n')
}

const LEGACY: Labels = {
  types: {
    expense: 'খরচ', credit_purchase: 'Due', credit_payment: 'Due পরিশোধ', borrow: 'ধার নেওয়া',
    borrow_repay: 'ধার পরিশোধ', lend: 'ধার দেওয়া', lend_collect: 'পাওনা আদায়', income: 'আয়/টাকা জমা',
  },
  accounts: { cash: 'Cash', bkash: 'bKash', bank: 'Bank' },
  categories: { food: 'খাবার', groceries: 'বাজার', transport: 'যাতায়াত', bills: 'বিল', shopping: 'কেনাকাটা', health: 'স্বাস্থ্য', other: 'অন্যান্য' },
}

function csvRows(text: string): string[][] {
  // The old web app wrote its line breaks as the four characters \r\n and its byte mark as \ufeff.
  const fixed = text.replace(/^\\ufeff/, '').replace(/"\\r\\n"/g, '"\n"').replace(/^\ufeff/, '')
  const rows: string[][] = [[]]
  for (const [, quoted, plain, end] of fixed.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1)!.push(quoted !== undefined ? quoted.replace(/""/g, '"') : (plain ?? ''))
    if (end === '') break
    if (end !== ',') rows.push([])
  }
  return rows.filter((r) => r.some(Boolean))
}

/** Reads a CSV made by this app or by the old web app. Rows it cannot understand are counted, not guessed. */
export function readCsv(text: string, labelSets: Labels[]): { drafts: EntryDraft[]; skipped: number } | null {
  const [header, ...rows] = csvRows(text)
  if (!header || HEADER.some((h, i) => header[i] !== h)) return null
  const sets = [LEGACY, ...labelSets]
  const find = <K extends string>(part: keyof Labels, label: string): K | undefined => {
    const wanted = label.trim().normalize('NFC')
    for (const set of sets) for (const [key, value] of Object.entries(set[part])) if (value.normalize('NFC') === wanted) return key as K
  }
  const drafts: EntryDraft[] = []
  for (const [date, description = '', typeLabel = '', categoryLabel = '', accountLabel = '', person = '', amountText = ''] of rows) {
    const type = find<EntryType>('types', typeLabel || LEGACY.types.expense)
    const amount = parseAmount(String(Math.round(Number(amountText) * 100) / 100))
    // The old app allowed "Due" as the method of any entry. Those never changed a balance there, so they cannot be placed safely.
    const account = type && needsAccount(type) ? find<Account>('accounts', accountLabel || LEGACY.accounts.cash) : null
    if (!type || !amount || account === undefined || !isDay(date)) continue
    drafts.push({
      type, amount, account, date, description: description.trim(), person: person.trim(),
      category: hasCategory(type) ? (find<Category>('categories', categoryLabel) ?? 'other') : 'other',
    })
  }
  return { drafts, skipped: rows.length - drafts.length }
}

/** Leaves out rows already in the book, so importing the same file twice adds nothing. */
export function onlyNew(drafts: readonly EntryDraft[], entries: readonly EntryDraft[]) {
  const key = (e: EntryDraft) => JSON.stringify([e.date, e.type, e.amount, e.account, e.category, e.description, e.person])
  const seen = new Map<string, number>()
  for (const e of entries) seen.set(key(e), (seen.get(key(e)) ?? 0) + 1)
  return drafts.filter((d) => {
    const left = seen.get(key(d)) ?? 0
    if (left) seen.set(key(d), left - 1)
    return !left
  })
}
