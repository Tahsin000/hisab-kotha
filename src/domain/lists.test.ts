import { describe, expect, it } from 'vitest'
import { strings } from '../ui/strings'
import { accountBalances, spentBetween } from './ledger'
import { builtInLists, defaultAccount, findInList, makeNames } from './lists'
import { parseSentence } from './parser'
import { between, spendingByAccount, spendingByCategory, spendingByKhata } from './reports'
import { ENTRY_TYPES, type Entry, type Lists } from './types'

const base = builtInLists()
const lists: Lists = {
  accounts: [...base.accounts, { id: 'rocket', name: 'রকেট', hidden: false }, { id: 'card', name: 'Card 2', hidden: false }, { id: 'old', name: 'উপায়', hidden: true }],
  categories: [...base.categories, { id: 'gym', name: 'জিম', hidden: false }, { id: 'fd', name: 'Food and drink', hidden: false }],
  types: [{ id: 'zakat', name: 'যাকাত', base: 'expense', hidden: false }, { id: 'bonus', name: 'ঈদ বোনাস', base: 'income', hidden: false }],
}
const read = (text: string) => parseSentence(text, '2026-12-31', lists)

describe('sentences with the person\'s own names', () => {
  it.each([
    ['রকেটে রিকশা ৪০ টাকা', [{ account: 'rocket', amount: 4000, category: 'transport', description: 'রিকশা' }]],
    ['জিম ১২০০ টাকা রকেটে', [{ account: 'rocket', amount: 120000, category: 'gym', description: 'জিম' }]],
    ['যাকাত ৫০০ টাকা', [{ type: 'expense', typeId: 'zakat', amount: 50000, description: 'যাকাত', unsure: false }]],
    ['ঈদ বোনাস ৫০০০ টাকা রকেটে', [{ type: 'income', typeId: 'bonus', account: 'rocket', amount: 500000 }]],
    ['lunch 300 taka card 2', [{ account: 'card', amount: 30000, category: 'food', description: 'lunch' }]],
    ['food and drink 250 taka and bus 30 taka', [{ category: 'fd', amount: 25000, description: 'food and drink' }, { category: 'transport', amount: 3000 }]],
    ['জিম ৫০০ টাকা রকেটে রিকশা ৪০ টাকা', [{ account: 'rocket', category: 'gym' }, { account: 'cash', category: 'transport' }]],
    ['রহিমকে রকেটে ৩০০ টাকা ধার দিলাম', [{ type: 'lend', person: 'রহিম', account: 'rocket', typeId: null }]],
    ['উপায় ৫০ টাকা', [{ account: 'cash', description: 'উপায়' }]],
  ])('%s', (text, expected) => {
    expect(read(text)).toMatchObject(expected)
    expect(read(text)).toHaveLength(expected.length)
  })

  it('does not find a name inside a longer word', () => {
    expect(read('জিমনেসিয়াম ৫০ টাকা')).toMatchObject([{ category: 'other', description: 'জিমনেসিয়াম' }])
  })

  it('uses another account when cash is off the list', () => {
    const noCash = { ...lists, accounts: lists.accounts.map((a) => ({ ...a, hidden: a.id === 'cash' })) }
    expect(defaultAccount(noCash)).toBe('bkash')
    expect(parseSentence('চা ১০ টাকা', '2026-12-31', noCash)[0]!.account).toBe('bkash')
  })
})

it('finds a name that is already taken, built-in or hidden', () => {
  expect(findInList('accounts', lists, strings.bn, ' নগদ ')?.id).toBe('cash')
  expect(findInList('accounts', lists, strings.bn, 'উপায়')).toMatchObject({ id: 'old', hidden: true })
  expect(findInList('types', lists, strings.bn, 'খরচ')?.id).toBe('expense')
  expect(findInList('categories', lists, strings.en, 'GYM')).toBeUndefined()
  expect(makeNames(lists, strings.en).type({ type: 'expense', typeId: 'zakat' })).toBe('যাকাত')
})

describe('reports agree with each other', () => {
  let n = 0
  const entry = (extra: Partial<Entry>): Entry => ({
    id: String(n++), type: 'expense', typeId: null, amount: 100, account: 'cash', category: 'food', description: '', person: '', date: '2026-12-10', createdAt: 'x', khataId: null, ...extra,
  })

  it('counts goods bought on credit once, when they are bought', () => {
    const list = [entry({ type: 'credit_purchase', account: null, amount: 600, person: 'দোকান' }), entry({ type: 'credit_payment', amount: 600, person: 'দোকান', date: '2027-01-05' })]
    expect(spentBetween(list, '2026-12-01', '2026-12-31')).toBe(600)
    expect(spentBetween(list, '2027-01-01', '2027-01-31')).toBe(0)
    expect(accountBalances({ cash: 1000 }, list)).toEqual({ cash: 400 })
  })

  it('gives the same total by account, category and khata', () => {
    const list = Array.from({ length: 200 }, (_, i) => {
      const type = ENTRY_TYPES[i % ENTRY_TYPES.length]!
      return entry({
        type, amount: 100 + i * 7, account: type === 'credit_purchase' ? null : ['cash', 'bkash', 'rocket'][i % 3]!, category: ['food', 'gym', 'bills'][(i >> 3) % 3]!,
        khataId: [null, 'tour', 'market'][(i >> 4) % 3]!, date: i % 2 ? '2026-12-10' : '2026-11-10',
      })
    })
    const month = between(list, '2026-12-01', '2026-12-31')
    const total = spentBetween(list, '2026-12-01', '2026-12-31')
    const sum = (rows: { amount: number }[]) => rows.reduce((s, r) => s + r.amount, 0)
    expect(total).toBeGreaterThan(0)
    expect([sum(spendingByAccount(month)), sum(spendingByCategory(month)), sum(spendingByKhata(month))]).toEqual([total, total, total])
  })
})
