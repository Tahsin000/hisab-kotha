import { expect, it } from 'vitest'
import { strings } from '../ui/strings'
import { makeBackup, makeCsv, onlyNew, readBackup, readCsv } from './backup'
import { settle } from './ledger'
import { lastDay, shiftMonth, spendingByCategory, spendingByDay } from './reports'
import type { Entry } from './types'

const entry = (id: string, extra: Partial<Entry> = {}): Entry => ({
  id, type: 'expense', amount: 12050, account: 'cash', category: 'food', description: 'চা, "বড়"', person: '',
  date: '2026-12-30', createdAt: '2026-12-30T01:00:00.000Z', ...extra,
})
const entries = [entry('a'), entry('b', { type: 'lend', person: 'রহিম', category: 'other', account: 'bkash', description: '' }), entry('c', { type: 'credit_purchase', account: null })]
const book = { entries, opening: { cash: 1, bkash: 2, bank: 3 }, budgets: { food: 500 } }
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
  ['the same id twice', makeBackup({ ...book, entries: [entry('a'), entry('a')] }, 'now')],
])('refuses %s', (_, text) => {
  expect(readBackup(text)).toBeNull()
})

it.each(['bn', 'en'] as const)('reads back its own CSV in %s', (language) => {
  const result = readCsv(makeCsv(entries, strings[language]), labels)
  expect(result).toEqual({ skipped: 0, drafts: entries.map(({ id: _i, createdAt: _c, ...draft }) => draft) })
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
  const result = readCsv(text, labels)!
  expect(result.skipped).toBe(1)
  expect(result.drafts).toMatchObject([
    { type: 'expense', amount: 50000, account: 'cash', category: 'groceries' },
    { type: 'borrow', amount: 100050, account: 'bkash', person: 'করিম' },
    { type: 'credit_purchase', amount: 30000, account: null, person: 'দোকান' },
  ])
})

it('refuses a CSV from somewhere else', () => {
  expect(readCsv('a,b\n1,2', labels)).toBeNull()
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
