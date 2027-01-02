import { isSpending, type Entry, type EntryDraft } from './types'

/** What a friend needs to see of a khata: what was bought and what was paid in. Loans with other people stay private. */
export const forFriends = <T extends EntryDraft>(entries: readonly T[]) => entries.filter((e) => isSpending(e) || e.type === 'income')

export interface ShareTotal {
  /** Null stands for all spending together. Anything else is a type of its own. */
  sample: EntryDraft | null
  amount: number
}

/** Spending first, then one total for each other type. Different kinds of money are never added together. */
export function shareTotals(entries: readonly EntryDraft[]): ShareTotal[] {
  const totals = new Map<string, ShareTotal>()
  for (const e of entries) {
    const key = isSpending(e) ? '' : `${e.type} ${e.typeId ?? ''}`
    const row = totals.get(key) ?? { sample: key ? e : null, amount: 0 }
    row.amount += e.amount
    totals.set(key, row)
  }
  return [...totals.values()].sort((a, b) => Number(!!a.sample) - Number(!!b.sample))
}

export interface ShareDay {
  day: string
  entries: Entry[]
}

/** Oldest day first, because a trip is read from its start. The book itself is newest first. */
export function shareDays(entries: readonly Entry[]): ShareDay[] {
  const days = new Map<string, Entry[]>()
  for (const e of [...entries].reverse()) days.set(e.date, [...(days.get(e.date) ?? []), e])
  return [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, list]) => ({ day, entries: list }))
}
