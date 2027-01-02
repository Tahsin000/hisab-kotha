import { expect, it } from 'vitest'
import { forFriends, shareDays, shareTotals } from './share'
import type { Entry } from './types'

const entry = (id: string, extra: Partial<Entry> = {}): Entry => ({
  id, type: 'expense', typeId: null, amount: 100, account: 'cash', category: 'food', description: '', person: '', date: '2026-12-10', createdAt: 'x', khataId: null, ...extra,
})
// Newest first, as the book gives them.
const entries = [
  entry('e', { date: '2026-12-12', type: 'lend', amount: 50, person: 'রহিম' }), entry('d', { date: '2026-12-12', type: 'income', amount: 900 }),
  entry('c', { date: '2026-12-11', type: 'credit_purchase', account: null, amount: 30 }), entry('b'), entry('a'),
]

it('keeps loans out of a khata picture', () => {
  expect(forFriends(entries).map((e) => e.id)).toEqual(['d', 'c', 'b', 'a'])
})

it('never mixes spending with other money', () => {
  expect(shareTotals(entries).map((x) => [x.sample?.type ?? null, x.amount])).toEqual([[null, 230], ['lend', 50], ['income', 900]])
  expect(shareTotals([])).toEqual([])
})

it('lists a trip from its first day', () => {
  expect(shareDays(entries).map((d) => [d.day, d.entries.map((e) => e.id).join('')])).toEqual([['2026-12-10', 'ab'], ['2026-12-11', 'c'], ['2026-12-12', 'de']])
})
