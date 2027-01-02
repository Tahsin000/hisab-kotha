import { nameKey } from './names'
import { isSpending, type Entry, type Khata } from './types'

export const findByName = (khatas: readonly Khata[], name: string) => khatas.find((k) => nameKey(k.name) === nameKey(name))

export interface KhataSummary {
  khata: Khata
  count: number
  /** The same rule as the reports: everything bought, paid or on credit. */
  spent: number
  received: number
  usedAt: string
}

/** Open khatas first, and the one written in last at the top. */
export function khataSummaries(khatas: readonly Khata[], entries: readonly Entry[]): KhataSummary[] {
  const rows = new Map<string, KhataSummary>(
    khatas.map((khata) => [khata.id, { khata, count: 0, spent: 0, received: 0, usedAt: khata.createdAt }]),
  )
  for (const e of entries) {
    const row = e.khataId && rows.get(e.khataId)
    if (!row) continue
    row.count++
    if (isSpending(e)) row.spent += e.amount
    if (e.type === 'income') row.received += e.amount
    if (e.createdAt > row.usedAt) row.usedAt = e.createdAt
  }
  return [...rows.values()].sort((a, b) => Number(a.khata.closed) - Number(b.khata.closed) || (a.usedAt < b.usedAt ? 1 : a.usedAt > b.usedAt ? -1 : 0))
}
