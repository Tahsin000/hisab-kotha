import { addDays, fromDay, toDay } from './dates'
import { isSpending, type Category, type Entry } from './types'

export const monthOf = (day: string) => day.slice(0, 7)
export const firstDay = (month: string) => `${month}-01`
export const lastDay = (month: string) => {
  const date = fromDay(firstDay(month))
  return toDay(new Date(date.getFullYear(), date.getMonth() + 1, 0))
}
export const shiftMonth = (month: string, by: number) => {
  const date = fromDay(firstDay(month))
  return monthOf(toDay(new Date(date.getFullYear(), date.getMonth() + by, 1)))
}

export interface DayTotal {
  day: string
  amount: number
}

/** One item for every day in the range, including days with no spending. */
export function spendingByDay(entries: readonly Entry[], from: string, to: string): DayTotal[] {
  const totals = new Map<string, number>()
  for (const e of entries) if (isSpending(e)) totals.set(e.date, (totals.get(e.date) ?? 0) + e.amount)
  const days: DayTotal[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) days.push({ day, amount: totals.get(day) ?? 0 })
  return days
}

/** Without dates it covers every entry in the list. */
export function spendingByCategory(entries: readonly Entry[], from = '0000', to = '9999') {
  const totals = new Map<Category, number>()
  for (const e of entries) {
    if (isSpending(e) && e.date >= from && e.date <= to) totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount)
  }
  return [...totals].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount)
}

export const between = (entries: readonly Entry[], from: string, to: string) => entries.filter((e) => e.date >= from && e.date <= to)

/** Where the money for the spending came from. Null is credit. The parts always add up to the spending. */
export function spendingByAccount(entries: readonly Entry[]) {
  const totals = new Map<string | null, number>()
  for (const e of entries) if (isSpending(e)) totals.set(e.account, (totals.get(e.account) ?? 0) + e.amount)
  return [...totals].map(([account, amount]) => ({ account, amount })).sort((a, b) => b.amount - a.amount)
}

/** Null is spending outside any khata. The parts always add up to the spending. */
export function spendingByKhata(entries: readonly Entry[]) {
  const totals = new Map<string | null, number>()
  for (const e of entries) if (isSpending(e)) totals.set(e.khataId, (totals.get(e.khataId) ?? 0) + e.amount)
  return [...totals].map(([khataId, amount]) => ({ khataId, amount })).sort((a, b) => Number(!a.khataId) - Number(!b.khataId) || b.amount - a.amount)
}

export const incomeBetween = (entries: readonly Entry[], from: string, to: string) =>
  entries.reduce((sum, e) => (e.type === 'income' && e.date >= from && e.date <= to ? sum + e.amount : sum), 0)
