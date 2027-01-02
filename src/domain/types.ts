export const ENTRY_TYPES = [
  'expense',
  'credit_purchase',
  'credit_payment',
  'borrow',
  'borrow_repay',
  'lend',
  'lend_collect',
  'income',
] as const
export type EntryType = (typeof ENTRY_TYPES)[number]

/** Accounts and categories every book starts with. People can add their own, so an id is any string. */
export const ACCOUNTS = ['cash', 'bkash', 'bank'] as const
export type BuiltInAccount = (typeof ACCOUNTS)[number]
export type Account = string

export const CATEGORIES = ['food', 'groceries', 'transport', 'bills', 'shopping', 'health', 'other'] as const
export type BuiltInCategory = (typeof CATEGORIES)[number]
export type Category = string

/** An account or a category in the person's lists. */
export interface Choice {
  id: string
  /** Null for a built-in one that was not renamed. Its name then follows the app language. */
  name: string | null
  /** Left out of the lists. Old entries still show it. */
  hidden: boolean
}

/** A type the person named. `base` says how it moves money, so balances never depend on a custom name. */
export interface CustomType {
  id: string
  name: string
  base: EntryType
  hidden: boolean
}

export interface Lists {
  accounts: Choice[]
  categories: Choice[]
  types: CustomType[]
}

export interface EntryDraft {
  type: EntryType
  /** The person's own type, or null. Its base is always the same as `type`. */
  typeId: string | null
  /** Whole paisa. Never a fraction. */
  amount: number
  /** Null only for a credit purchase, because no money has moved yet. */
  account: Account | null
  category: Category
  description: string
  person: string
  /** Local calendar day, YYYY-MM-DD. */
  date: string
  /** The khata this entry is filed under, or null. It never changes a balance. */
  khataId: string | null
}

export interface Entry extends EntryDraft {
  id: string
  createdAt: string
}

/** A named book for one purpose, such as a tour or a market trip. */
export interface Khata {
  id: string
  name: string
  /** Whole paisa, or null when no limit was set. */
  budget: number | null
  closed: boolean
  createdAt: string
}

export const hasCategory = (type: EntryType) => type === 'expense' || type === 'credit_purchase'
/** Counts as a cost on the day it was bought, paid or not. Paying the shop later is then not a second cost. */
export const isSpending = (e: { type: EntryType }) => hasCategory(e.type)
export const needsAccount = (type: EntryType) => type !== 'credit_purchase'
