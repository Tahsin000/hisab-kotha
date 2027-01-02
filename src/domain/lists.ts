import { nameKey } from './names'
import { ACCOUNTS, CATEGORIES, type BuiltInAccount, type BuiltInCategory, type Choice, type Entry, type EntryDraft, type EntryType, type Lists } from './types'

/** The app's own words for the built-in items, in one language. */
export interface Labels {
  types: Record<EntryType, string>
  accounts: Record<BuiltInAccount, string>
  categories: Record<BuiltInCategory, string>
}

export const builtInLists = (): Lists => ({
  accounts: ACCOUNTS.map((id) => ({ id, name: null, hidden: false })),
  categories: CATEGORIES.map((id) => ({ id, name: null, hidden: false })),
  types: [],
})

/** Used when a sentence or a form names no account. Cash, unless the person took it off the list. */
export const defaultAccount = ({ accounts }: Pick<Lists, 'accounts'>) =>
  (accounts.find((a) => a.id === 'cash' && !a.hidden) ?? accounts.find((a) => !a.hidden) ?? accounts[0])?.id ?? 'cash'

/** Gives every id the name the person sees. */
export function makeNames(lists: Lists, labels: Labels) {
  const pick = (items: readonly Choice[], words: Record<string, string>) => {
    const own = new Map(items.map((c) => [c.id, c.name]))
    return (id: string) => own.get(id) ?? words[id] ?? id
  }
  const types = new Map(lists.types.map((t) => [t.id, t.name]))
  return {
    account: pick(lists.accounts, labels.accounts),
    category: pick(lists.categories, labels.categories),
    type: (e: Pick<EntryDraft, 'type' | 'typeId'>) => (e.typeId && types.get(e.typeId)) || labels.types[e.type],
  }
}
export type Names = ReturnType<typeof makeNames>

/** The item that already has this name, hidden ones included. Built-in types count, so "খরচ" cannot be added twice. */
export function findInList(list: keyof Lists, lists: Lists, labels: Labels, name: string): { id: string; hidden: boolean } | undefined {
  const names = makeNames(lists, labels)
  const key = nameKey(name)
  if (list === 'types') {
    const builtIn = Object.entries(labels.types).find(([, word]) => nameKey(word) === key)
    return lists.types.find((t) => nameKey(t.name) === key) ?? (builtIn && { id: builtIn[0], hidden: false })
  }
  return lists[list].find((c) => nameKey(list === 'accounts' ? names.account(c.id) : names.category(c.id)) === key)
}

/** True when an entry or a budget points to the item, so it can be hidden but not deleted. */
export const isUsed = (list: keyof Lists, id: string, entries: readonly Entry[], budgets: Record<string, number>, opening: Record<string, number>) =>
  list === 'accounts'
    ? !!opening[id] || entries.some((e) => e.account === id)
    : list === 'categories'
      ? budgets[id] !== undefined || entries.some((e) => e.category === id)
      : entries.some((e) => e.typeId === id)
