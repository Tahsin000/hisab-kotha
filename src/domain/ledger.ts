import { isSpending, type Account, type Entry, type EntryType } from './types'

export type Balances = Record<Account, number>

/** How each type moves money in the chosen account. A credit purchase moves none. */
export const ACCOUNT_EFFECT: Record<EntryType, 1 | -1 | 0> = {
  expense: -1,
  credit_purchase: 0,
  credit_payment: -1,
  borrow: 1,
  borrow_repay: -1,
  lend: -1,
  lend_collect: 1,
  income: 1,
}

export function accountBalances(opening: Balances, entries: readonly Entry[]): Balances {
  const result = { ...opening }
  for (const entry of entries) {
    if (entry.account) result[entry.account] = (result[entry.account] ?? 0) + ACCOUNT_EFFECT[entry.type] * entry.amount
  }
  return result
}

export const totalBalance = (balances: Balances) => Object.values(balances).reduce((sum, a) => sum + a, 0)

export interface PersonBalance {
  person: string
  /** Shop credit plus loans you still have to pay. */
  youOwe: number
  /** Loans you gave that have not come back. */
  owedToYou: number
}

export function personBalances(entries: readonly Entry[]): PersonBalance[] {
  const people = new Map<string, PersonBalance>()
  for (const { person: raw, type, amount } of entries) {
    const person = raw.trim()
    if (!person) continue
    const row = people.get(person) ?? { person, youOwe: 0, owedToYou: 0 }
    if (type === 'credit_purchase' || type === 'borrow') row.youOwe += amount
    if (type === 'credit_payment' || type === 'borrow_repay') row.youOwe -= amount
    if (type === 'lend') row.owedToYou += amount
    if (type === 'lend_collect') row.owedToYou -= amount
    people.set(person, row)
  }
  return [...people.values()]
}

/** Paying back too much turns the rest into money owed the other way. */
export function settle({ person, youOwe, owedToYou }: PersonBalance): PersonBalance {
  return {
    person,
    youOwe: Math.max(youOwe, 0) + Math.max(-owedToYou, 0),
    owedToYou: Math.max(owedToYou, 0) + Math.max(-youOwe, 0),
  }
}

/** The cost of what was bought, paid or on credit. See isSpending. */
export function spentBetween(entries: readonly Entry[], from: string, to: string) {
  return entries.reduce((sum, e) => (isSpending(e) && e.date >= from && e.date <= to ? sum + e.amount : sum), 0)
}
