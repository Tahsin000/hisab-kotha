import { expect, it } from 'vitest'
import { findByName, khataSummaries } from './khata'
import type { Entry, Khata } from './types'

const khata = (id: string, extra: Partial<Khata> = {}): Khata => ({ id, name: id, budget: null, closed: false, createdAt: '2026-12-01T00:00:00.000Z', ...extra })
const entry = (khataId: string | null, extra: Partial<Entry> = {}): Entry => ({
  id: 'x', type: 'expense', amount: 1000, account: 'cash', category: 'other', description: '', person: '',
  date: '2026-12-05', createdAt: '2026-12-05T00:00:00.000Z', khataId, typeId: null, ...extra,
})

it('adds up each khata by itself', () => {
  const entries = [
    entry('tour'), entry('tour', { amount: 2500 }), entry('tour', { type: 'credit_purchase', account: null, amount: 700 }),
    entry('tour', { type: 'income', amount: 9000 }), entry('tour', { type: 'lend', amount: 400 }), entry(null, { amount: 99 }), entry('market', { amount: 50 }),
  ]
  const [tour, market] = ['tour', 'market'].map((id) => khataSummaries([khata('tour'), khata('market')], entries).find((s) => s.khata.id === id))
  expect(tour).toMatchObject({ count: 5, spent: 4200, received: 9000 })
  expect(market).toMatchObject({ count: 1, spent: 50, received: 0 })
})

it('puts the last used khata first and closed ones at the end', () => {
  const khatas = [khata('a'), khata('b', { closed: true }), khata('c', { createdAt: '2026-12-03T00:00:00.000Z' }), khata('d')]
  const entries = [entry('b', { createdAt: '2026-12-30T00:00:00.000Z' }), entry('d')]
  expect(khataSummaries(khatas, entries).map((s) => s.khata.id)).toEqual(['d', 'c', 'a', 'b'])
})

it('treats names with other spacing or capitals as the same khata', () => {
  const khatas = [khata('1', { name: 'Sylhet Tour' })]
  expect(findByName(khatas, '  sylhet   tour ')?.id).toBe('1')
  expect(findByName(khatas, 'Sylhet')).toBeUndefined()
})
