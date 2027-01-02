import { describe, expect, it } from 'vitest'
import { accountBalances, personBalances, spentBetween, totalBalance } from './ledger'
import { amountToInput, formatMoney, parseAmount } from './money'
import { ENTRY_TYPES, type Entry, type EntryType } from './types'

let id = 0
const entry = (type: EntryType, taka: number, extra: Partial<Entry> = {}): Entry => ({
  id: String(id++),
  type,
  amount: taka * 100,
  account: type === 'credit_purchase' ? null : 'cash',
  category: 'other',
  description: '',
  person: '',
  date: '2026-12-31',
  createdAt: '2026-12-31T00:00:00.000Z',
  khataId: null,
  typeId: null,
  ...extra,
})
const opening = { cash: 100000, bkash: 0, bank: 0 }

describe('account balances follow the original rules', () => {
  const expected: Record<EntryType, number> = {
    expense: 900, credit_purchase: 1000, credit_payment: 900, borrow: 1100,
    borrow_repay: 900, lend: 900, lend_collect: 1100, income: 1100,
  }
  it.each(ENTRY_TYPES)('%s', (type) => {
    expect(accountBalances(opening, [entry(type, 100)]).cash).toBe(expected[type] * 100)
  })
  it('changes only the chosen account and not the opening object', () => {
    const result = accountBalances(opening, [entry('income', 50, { account: 'bkash' })])
    expect(result).toEqual({ cash: 100000, bkash: 5000, bank: 0 })
    expect(totalBalance(result)).toBe(105000)
    expect(opening.bkash).toBe(0)
  })
})

it('keeps what you owe apart from what you are owed', () => {
  const rows = personBalances([
    entry('credit_purchase', 300, { person: 'করিম' }),
    entry('borrow', 200, { person: 'করিম ' }),
    entry('credit_payment', 100, { person: 'করিম' }),
    entry('lend', 500, { person: 'রহিম' }),
    entry('lend_collect', 150, { person: 'রহিম' }),
    entry('expense', 10),
  ])
  expect(rows).toEqual([
    { person: 'করিম', youOwe: 40000, owedToYou: 0 },
    { person: 'রহিম', youOwe: 0, owedToYou: 35000 },
  ])
})

it('counts only expenses inside the dates', () => {
  const list = [entry('expense', 5), entry('expense', 7, { date: '2026-11-30' }), entry('lend', 9)]
  expect(spentBetween(list, '2026-12-01', '2026-12-31')).toBe(500)
})

describe('money', () => {
  it('formats in both languages', () => {
    expect(formatMoney(12500000, 'bn')).toBe('৳১,২৫,০০০')
    expect(formatMoney(12500000, 'en')).toBe('৳1,25,000')
    expect(formatMoney(-9950, 'en')).toBe('−৳99.50')
  })
  it.each([['৫০০', 50000], ['1,500.5', 150050], ['0.29', 29], ['', null], ['0', null], ['-5', null], ['5.555', null]])('reads %s', (text, paisa) => {
    expect(parseAmount(text as string)).toBe(paisa)
  })
  it('round trips through the amount field', () => {
    expect(parseAmount(amountToInput(12345))).toBe(12345)
  })
})
