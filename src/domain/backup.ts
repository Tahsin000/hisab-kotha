import { builtInLists, type Labels, type Names } from './lists'
import { nameKey, tidyName } from './names'
import type { Balances } from './ledger'
import { MAX_PAISA, parseAmount } from './money'
import { ACCOUNTS, ENTRY_TYPES, hasCategory, needsAccount, type Category, type Choice, type CustomType, type Entry, type EntryDraft, type EntryType, type Khata, type Lists } from './types'

export interface Backup extends Lists {
  entries: Entry[]
  khatas: Khata[]
  opening: Balances
  budgets: Record<Category, number>
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v) === true
const isPaisa = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= MAX_PAISA
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T)

/**
 * Format 2 added khatas, format 3 the person's own accounts, categories and types.
 * An older app refuses a newer format, which is safer than dropping parts of it without a word.
 */
export const makeBackup = ({ entries, khatas, accounts, categories, types, opening, budgets }: Backup, now: string) =>
  JSON.stringify({ app: 'hisab-kotha', format: 3, savedAt: now, opening, budgets, accounts, categories, types, khatas, entries }, null, 1)

/** Every id and name once. Built-in items the file leaves out are added, because entries may point to them. */
function readChoices(list: unknown, builtIn: Choice[]): Choice[] | null {
  if (!Array.isArray(list)) return null
  const ids = new Set<string>()
  const names = new Set<string>()
  const good = (list as Choice[]).every((c) => {
    if (!c || typeof c.id !== 'string' || !c.id || ids.has(c.id) || typeof c.hidden !== 'boolean') return false
    ids.add(c.id)
    if (c.name === null) return builtIn.some((b) => b.id === c.id)
    if (typeof c.name !== 'string' || !nameKey(c.name) || names.has(nameKey(c.name))) return false
    names.add(nameKey(c.name))
    return true
  })
  return good ? [...list, ...builtIn.filter((b) => !ids.has(b.id))] : null
}

function readLists(file: Record<string, unknown>): Lists | null {
  const builtIn = builtInLists()
  if (file.format !== 3) return builtIn
  const accounts = readChoices(file.accounts, builtIn.accounts)
  const categories = readChoices(file.categories, builtIn.categories)
  const types = readChoices(file.types, []) as CustomType[] | null
  return accounts && categories && types?.every((t) => oneOf(ENTRY_TYPES, t.base)) ? { accounts, categories, types } : null
}

/** Returns null when a khata is damaged, or when two share an id or a name. */
function readKhatas(list: unknown): Khata[] | null {
  if (!Array.isArray(list)) return null
  const ids = new Set<string>()
  const names = new Set<string>()
  const good = (list as Khata[]).every((k) => {
    if (!k || typeof k.id !== 'string' || typeof k.name !== 'string' || !nameKey(k.name)) return false
    if (ids.has(k.id) || names.has(nameKey(k.name))) return false
    ids.add(k.id)
    names.add(nameKey(k.name))
    return (k.budget === null || isPaisa(k.budget)) && typeof k.closed === 'boolean' && typeof k.createdAt === 'string'
  })
  return good ? list : null
}

/** Returns null unless every part of the file is usable, so a damaged file cannot replace good data. */
export function readBackup(text: string): Backup | null {
  let file: Record<string, unknown>
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (file?.app !== 'hisab-kotha' || ![1, 2, 3].includes(file.format as number) || !Array.isArray(file.entries)) return null
  const opening = file.opening as Balances
  const budgets = (file.budgets ?? {}) as Record<Category, number>
  const lists = readLists(file)
  if (!lists) return null
  const accountIds = new Set(lists.accounts.map((a) => a.id))
  const categoryIds = new Set(lists.categories.map((c) => c.id))
  const typeBases = new Map(lists.types.map((t) => [t.id, t.base]))
  if (!opening || !ACCOUNTS.every((a) => Number.isSafeInteger(opening[a]))) return null
  if (!Object.entries(opening).every(([a, sum]) => accountIds.has(a) && Number.isSafeInteger(sum))) return null
  if (!Object.entries(budgets).every(([c, a]) => categoryIds.has(c) && isPaisa(a))) return null
  const khatas = file.format === 1 ? [] : readKhatas(file.khatas)
  if (!khatas) return null
  const entries = (file.entries as Entry[]).map((e) => e && {
    ...e, khataId: file.format === 1 ? null : e.khataId, typeId: file.format === 3 ? e.typeId : null,
  })
  const khataIds = new Set(khatas.map((k) => k.id))
  const ids = new Set<string>()
  const good = entries.every((e) => {
    if (!e || typeof e.id !== 'string' || ids.has(e.id)) return false
    ids.add(e.id)
    return (
      oneOf(ENTRY_TYPES, e.type) && isPaisa(e.amount) && categoryIds.has(e.category) && isDay(e.date) &&
      (needsAccount(e.type) ? accountIds.has(e.account!) : e.account === null) &&
      (e.typeId === null || typeBases.get(e.typeId) === e.type) &&
      (e.khataId === null || khataIds.has(e.khataId)) &&
      [e.description, e.person, e.createdAt].every((v) => typeof v === 'string')
    )
  })
  return good ? { entries, khatas, ...lists, opening, budgets } : null
}

// CSV

const HEADER = ['Date', 'Description', 'Type', 'Category', 'Method', 'Person', 'Amount']

/** Later versions add columns at the end, so older files and older apps still work. */
const EXTRA = ['Khata', 'Own type']

/** `Type` always holds the built-in type, so a file with the person's own types can be read by any version. */
export function makeCsv(entries: readonly Entry[], names: Names, khatas: readonly Khata[]) {
  const khataNames = new Map(khatas.map((k) => [k.id, k.name]))
  const rows = entries.map((e) => [
    e.date, e.description, names.type({ type: e.type, typeId: null }), hasCategory(e.type) ? names.category(e.category) : '',
    e.account ? names.account(e.account) : '', e.person, (e.amount / 100).toFixed(2),
    (e.khataId && khataNames.get(e.khataId)) || '', e.typeId ? names.type(e) : '',
  ])
  return '\ufeff' + [[...HEADER, ...EXTRA], ...rows].map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\r\n')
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

type Target = Lists & { khatas: Khata[] }

/**
 * Reads a CSV made by this app or by the old web app. Rows it cannot understand are counted, not guessed.
 * Names this book does not have come back in `added`. Old files never add accounts or categories,
 * because there an unknown name was a mistake.
 */
export function readCsv(text: string, labelSets: Labels[], book: Target, newId: () => string, now: string): { drafts: EntryDraft[]; skipped: number; added: Target } | null {
  const [header, ...rows] = csvRows(text)
  if (!header || HEADER.some((h, i) => header[i] !== h)) return null
  const own = header[HEADER.length] === EXTRA[0]
  const sets = [LEGACY, ...labelSets]
  const added: Target = { khatas: [], accounts: [], categories: [], types: [] }

  const byName = <T extends { name: string | null }>(items: readonly T[], name: string) => items.find((x) => x.name !== null && nameKey(x.name) === nameKey(name))
  const builtIn = (part: keyof Labels, name: string) => {
    for (const set of sets) for (const [id, word] of Object.entries(set[part])) if (nameKey(word) === nameKey(name)) return id
  }
  const choice = (list: 'accounts' | 'categories', name: string) => {
    const known = byName([...book[list], ...added[list]], name)?.id ?? builtIn(list, name)
    if (known || !own || !nameKey(name)) return known
    const item = { id: newId(), name: tidyName(name), hidden: false }
    added[list].push(item)
    return item.id
  }

  const drafts: EntryDraft[] = []
  for (const [date, description = '', typeLabel = '', categoryLabel = '', accountLabel = '', person = '', amountText = '', khataName = '', typeName = ''] of rows) {
    const type = builtIn('types', typeLabel || LEGACY.types.expense) as EntryType | undefined
    const amount = parseAmount(String(Math.round(Number(amountText) * 100) / 100))
    if (!type || !amount || !isDay(date)) continue
    // The old app allowed "Due" as the method of any entry. Those never changed a balance there, so they cannot be placed safely.
    const account = needsAccount(type) ? choice('accounts', accountLabel || LEGACY.accounts.cash) : null
    if (account === undefined) continue

    let khata = nameKey(khataName) ? byName([...book.khatas, ...added.khatas], khataName) : null
    if (khata === undefined) added.khatas.push((khata = { id: newId(), name: tidyName(khataName), budget: null, closed: false, createdAt: now }))
    let ownType = nameKey(typeName) ? byName([...book.types, ...added.types], typeName) : null
    if (ownType === undefined) added.types.push((ownType = { id: newId(), name: tidyName(typeName), base: type, hidden: false }))
    drafts.push({
      type, amount, account, date, description: description.trim(), person: person.trim(),
      category: (hasCategory(type) && choice('categories', categoryLabel)) || 'other',
      khataId: khata?.id ?? null,
      // A type with the same name that moves money another way is not the same type.
      typeId: ownType?.base === type ? ownType.id : null,
    })
  }
  return { drafts, skipped: rows.length - drafts.length, added }
}

/** Leaves out new khatas and list items that none of these entries use. */
export function onlyUsed(added: Target, entries: readonly EntryDraft[]): Target {
  const used = new Set(entries.flatMap((e) => [e.khataId, e.account, e.category, e.typeId]))
  const keep = <T extends { id: string }>(items: T[]) => items.filter((x) => used.has(x.id))
  return { khatas: keep(added.khatas), accounts: keep(added.accounts), categories: keep(added.categories), types: keep(added.types) }
}

type Row = Omit<EntryDraft, 'khataId' | 'typeId'>

/**
 * Leaves out rows already in the book, so importing the same file twice adds nothing.
 * The khata and the person's own type are not compared, because filing an entry differently does not make it a new entry.
 */
export function onlyNew<T extends Row>(drafts: readonly T[], entries: readonly Row[]) {
  const key = (e: Row) => JSON.stringify([e.date, e.type, e.amount, e.account, e.category, e.description, e.person])
  const seen = new Map<string, number>()
  for (const e of entries) seen.set(key(e), (seen.get(key(e)) ?? 0) + 1)
  return drafts.filter((d) => {
    const left = seen.get(key(d)) ?? 0
    if (left) seen.set(key(d), left - 1)
    return !left
  })
}
