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

export const ACCOUNTS = ['cash', 'bkash', 'bank'] as const
export type Account = (typeof ACCOUNTS)[number]

export const CATEGORIES = ['food', 'groceries', 'transport', 'bills', 'shopping', 'health', 'other'] as const
export type Category = (typeof CATEGORIES)[number]

export interface EntryDraft {
  type: EntryType
  /** Whole paisa. Never a fraction. */
  amount: number
  /** Null only for a credit purchase, because no money has moved yet. */
  account: Account | null
  category: Category
  description: string
  person: string
  /** Local calendar day, YYYY-MM-DD. */
  date: string
}

export interface Entry extends EntryDraft {
  id: string
  createdAt: string
}

export const hasCategory = (type: EntryType) => type === 'expense' || type === 'credit_purchase'
export const needsAccount = (type: EntryType) => type !== 'credit_purchase'
