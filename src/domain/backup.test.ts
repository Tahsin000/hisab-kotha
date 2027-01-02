import { expect, it } from 'vitest'
import { strings } from '../ui/strings'
import { makeBackup, makeCsv, onlyNew, onlyUsed, readBackup, readCsv } from './backup'
import { settle } from './ledger'
import { builtInLists, makeNames } from './lists'
import { lastDay, shiftMonth, spendingByCategory, spendingByDay } from './reports'
import type { Entry, Khata, Lists } from './types'

const entry = (id: string, extra: Partial<Entry> = {}): Entry => ({
  id, type: 'expense', amount: 12050, account: 'cash', category: 'food', description: 'চা, "বড়"', person: '',
  date: '2026-12-30', createdAt: '2026-12-30T01:00:00.000Z', khataId: null, typeId: null, ...extra,
})
const khata = (id: string, extra: Partial<Khata> = {}): Khata => ({ id, name: 'সিলেট ট্যুর', budget: 500000, closed: false, createdAt: '2026-12-29T01:00:00.000Z', ...extra })
const khatas = [khata('k1'), khata('k2', { name: 'ঈদের "বাজার", ২', budget: null, closed: true })]
const lists: Lists = {
  accounts: [...builtInLists().accounts.map((a) => (a.id === 'bank' ? { ...a, name: 'সিটি ব্যাংক' } : a)), { id: 'rocket', name: 'রকেট', hidden: false }],
  categories: [...builtInLists().categories.map((c) => ({ ...c, hidden: c.id === 'shopping' })), { id: 'gym', name: 'জিম, "ফি"', hidden: false }],
  types: [{ id: 'zakat', name: 'যাকাত', base: 'expense', hidden: false }],
}
const entries = [entry('a', { khataId: 'k1' }), entry('d', { account: 'rocket', category: 'gym', typeId: 'zakat', amount: 300 }), entry('b', { type: 'lend', person: 'রহিম', category: 'other', account: 'bkash', description: '' }), entry('c', { type: 'credit_purchase', account: null, khataId: 'k2' })]
const book = { entries, khatas, ...lists, opening: { cash: 1, bkash: 2, bank: 3, rocket: 4 }, budgets: { food: 500, gym: 900 } }
let next = 0
const read = (text: string, into: Lists & { khatas: Khata[] } = book) => readCsv(text, labels, into, () => `new${++next}`, 'now')
const labels = [strings.bn, strings.en]

it('restores exactly what it backed up', () => {
  expect(readBackup(makeBackup(book, 'now'))).toEqual(book)
})

it.each([
  ['not JSON', 'hello'],
  ['another file', '{"app":"x"}'],
  ['null', 'null'],
  ['a cut file', makeBackup(book, 'now').slice(0, -20)],
  ['a bad amount', makeBackup({ ...book, entries: [entry('a', { amount: 1.5 })] }, 'now')],
  ['a bad date', makeBackup({ ...book, entries: [entry('a', { date: '2026-02-31' })] }, 'now')],
  ['a missing account', makeBackup({ ...book, entries: [entry('a', { account: null })] }, 'now')],
  ['a khata that is not in the file', makeBackup({ ...book, khatas: [] }, 'now')],
  ['two khatas with one name', makeBackup({ ...book, khatas: [...khatas, khata('k3', { name: ' সিলেট  ট্যুর' })] }, 'now')],
  ['two khatas with one id', makeBackup({ ...book, khatas: [...khatas, khata('k1', { name: 'x' })] }, 'now')],
  ['a khata with a bad budget', makeBackup({ ...book, khatas: [khata('k1', { budget: 0 }), khatas[1]!] }, 'now')],
  ['a khata without a name', makeBackup({ ...book, khatas: [khata('k1', { name: ' ' }), khatas[1]!] }, 'now')],
  ['a format it does not know', makeBackup(book, 'now').replace('"format": 3', '"format": 4')],
  ['an account that is not in the file', makeBackup({ ...book, accounts: builtInLists().accounts }, 'now')],
  ['a category that is not in the file', makeBackup({ ...book, categories: builtInLists().categories }, 'now')],
  ['an own type that is not in the file', makeBackup({ ...book, types: [] }, 'now')],
  ['an own type that moves money another way', makeBackup({ ...book, types: [{ ...lists.types[0]!, base: 'income' }] }, 'now')],
  ['two accounts with one name', makeBackup({ ...book, accounts: [...lists.accounts, { id: 'x', name: ' রকেট', hidden: false }] }, 'now')],
  ['an account without a name', makeBackup({ ...book, accounts: [...lists.accounts, { id: 'x', name: null, hidden: false }] }, 'now')],
  ['the same id twice', makeBackup({ ...book, entries: [entry('a'), entry('a')] }, 'now')],
])('refuses %s', (_, text) => {
  expect(readBackup(text)).toBeNull()
})

it.each(['bn', 'en'] as const)('reads back its own CSV in %s', (language) => {
  const result = read(makeCsv(entries, makeNames(lists, strings[language]), khatas))
  expect(result).toEqual({ skipped: 0, added: { khatas: [], accounts: [], categories: [], types: [] }, drafts: entries.map(({ id: _i, createdAt: _c, ...draft }) => draft) })
})

it('reads the faulty CSV of the old web app', () => {
  // Built the same way as legacy/index.html, wrong escapes included.
  const rows = [
    ['Date', 'Description', 'Type', 'Category', 'Method', 'Person', 'Amount'],
    ['2026-12-01', 'বাজার', 'খরচ', 'বাজার', 'Cash', '', 500],
    ['2026-12-02', 'ধার', 'ধার নেওয়া', 'অন্যান্য', 'bKash', 'করিম', 1000.5],
    ['2026-12-03', 'চাল', 'Due', 'বাজার', 'Due', 'দোকান', 300],
    ['2026-12-04', 'x', 'খরচ', 'বাজার', 'Due', '', 300],
  ]
  const text = '\\ufeff' + rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\\r\\n')
  const result = read(text)!
  expect(result.skipped).toBe(1)
  expect(result.drafts).toMatchObject([
    { type: 'expense', amount: 50000, account: 'cash', category: 'groceries' },
    { type: 'borrow', amount: 100050, account: 'bkash', person: 'করিম' },
    { type: 'credit_purchase', amount: 30000, account: null, person: 'দোকান' },
  ])
})

it('refuses a CSV from somewhere else', () => {
  expect(read('a,b\n1,2')).toBeNull()
})

it('does not import the same row twice, but keeps real repeats', () => {
  expect(onlyNew(entries, entries)).toEqual([])
  expect(onlyNew([entry('x'), entry('y')], [entry('a')])).toHaveLength(1)
})

it('handles month edges', () => {
  expect(lastDay('2028-02')).toBe('2028-02-29')
  expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  expect(shiftMonth('2026-12', 1)).toBe('2027-01')
})

it('adds up spending by day and category', () => {
  const list = [entry('a'), entry('b', { category: 'bills', amount: 99900 }), entry('c', { type: 'lend' })]
  expect(spendingByDay(list, '2026-12-29', '2026-12-31').map((d) => d.amount)).toEqual([0, 111950, 0])
  expect(spendingByCategory(list, '2026-12-01', '2026-12-31')).toEqual([{ category: 'bills', amount: 99900 }, { category: 'food', amount: 12050 }])
})

it('turns an overpayment around', () => {
  expect(settle({ person: 'ক', youOwe: -500, owedToYou: 200 })).toEqual({ person: 'ক', youOwe: 0, owedToYou: 700 })
})

it('restores backups made by older versions', () => {
  const plain = entries.filter((e) => e.id !== 'd').map((e) => ({ ...e }))
  const file = JSON.parse(makeBackup({ ...book, entries: plain, opening: { cash: 1, bkash: 2, bank: 3 }, budgets: { food: 500 } }, 'now'))
  const expected = { ...builtInLists(), opening: { cash: 1, bkash: 2, bank: 3 }, budgets: { food: 500 } }
  for (const part of ['accounts', 'categories', 'types']) delete file[part]
  for (const e of file.entries) delete e.typeId
  file.format = 2
  expect(readBackup(JSON.stringify(file))).toEqual({ ...expected, khatas, entries: plain })
  delete file.khatas
  for (const e of file.entries) delete e.khataId
  file.format = 1
  expect(readBackup(JSON.stringify(file))).toEqual({ ...expected, khatas: [], entries: plain.map((e) => ({ ...e, khataId: null })) })
})

it('reads a CSV made before khatas existed', () => {
  const old = makeCsv(entries, makeNames(lists, strings.bn), khatas).split('\r\n').map((line) => line.replace(/(,"(?:[^"]|"")*"){2}$/, '')).join('\r\n')
  expect(old).not.toContain('Khata')
  const result = read(old)!
  expect(result.skipped).toBe(0)
  expect(result.drafts.every((d) => d.khataId === null && d.typeId === null)).toBe(true)
  expect(onlyNew(result.drafts, entries)).toEqual([])
})

it('creates the names an empty book does not have, once each', () => {
  next = 0
  const twice = [...entries, entry('e', { account: 'rocket', category: 'gym', typeId: 'zakat', khataId: 'k1' })]
  const result = read(makeCsv(twice, makeNames(lists, strings.en), khatas), { ...builtInLists(), khatas: [] })!
  expect(result.skipped).toBe(0)
  expect(result.added.accounts.map((a) => a.name)).toEqual(['রকেট'])
  expect(result.added.categories.map((a) => a.name)).toEqual(['জিম, "ফি"'])
  expect(result.added.types).toMatchObject([{ name: 'যাকাত', base: 'expense' }])
  expect(result.added.khatas.map((k) => k.name)).toEqual(khatas.map((k) => k.name))
  const own = result.drafts.at(-1)!
  expect([own.account, own.category, own.typeId]).toEqual([result.added.accounts[0]!.id, result.added.categories[0]!.id, result.added.types[0]!.id])
  expect(onlyUsed(result.added, [])).toEqual({ khatas: [], accounts: [], categories: [], types: [] })
  expect(onlyUsed(result.added, result.drafts)).toEqual(result.added)
})
