import type { Balances } from '../domain/ledger'
import type { Category, Entry } from '../domain/types'
import type { Driver, Statement } from './driver'
import { migrate } from './schema'

export type Budgets = Partial<Record<Category, number>>
export type Settings = Partial<Record<'language' | 'theme' | 'openingDone', string>>

export interface Book {
  entries: Entry[]
  opening: Balances
  budgets: Budgets
  settings: Settings
}

const insertEntry = (e: Entry): Statement[] => [
  ...(e.person ? [{ sql: 'INSERT OR IGNORE INTO people (name) VALUES (?)', args: [e.person] }] : []),
  {
    sql: `INSERT OR REPLACE INTO entries (id, type, amount, account, category, description, person_id, date, created_at)
          VALUES (?, ?, ?, ?, ?, ?, (SELECT id FROM people WHERE name = ?), ?, ?)`,
    args: [e.id, e.type, e.amount, e.account, e.category, e.description, e.person, e.date, e.createdAt],
  },
]
const FORGET_UNUSED_PEOPLE = { sql: 'DELETE FROM people WHERE id NOT IN (SELECT person_id FROM entries WHERE person_id IS NOT NULL)' }
const setOpening = (opening: Balances): Statement[] =>
  Object.entries(opening).map(([id, amount]) => ({ sql: 'UPDATE accounts SET opening = ? WHERE id = ?', args: [amount, id] }))
const insertBudget = (category: string, amount: number) => ({ sql: 'INSERT OR REPLACE INTO budgets (category, amount) VALUES (?, ?)', args: [category, amount] })

export async function openRepository(driver: Driver) {
  await migrate(driver)
  return {
    async load(): Promise<Book> {
      const [entries, accounts, budgets, settings] = await Promise.all([
        driver.query<Entry>(
          `SELECT e.id, e.type, e.amount, e.account, e.category, e.description, COALESCE(p.name, '') AS person, e.date, e.created_at AS createdAt
           FROM entries e LEFT JOIN people p ON p.id = e.person_id
           ORDER BY e.date DESC, e.created_at DESC, e.rowid DESC`,
        ),
        driver.query<{ id: string; opening: number }>('SELECT id, opening FROM accounts'),
        driver.query<{ category: string; amount: number }>('SELECT category, amount FROM budgets'),
        driver.query<{ key: string; value: string }>('SELECT key, value FROM settings'),
      ])
      return {
        entries,
        opening: Object.fromEntries(accounts.map((a) => [a.id, a.opening])) as Balances,
        budgets: Object.fromEntries(budgets.map((b) => [b.category, b.amount])),
        settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
      }
    },
    /** Adds new entries, or replaces those with the same id. */
    saveEntries: (entries: Entry[]) => driver.run([...entries.flatMap(insertEntry), FORGET_UNUSED_PEOPLE]),
    deleteEntry: (id: string) => driver.run([{ sql: 'DELETE FROM entries WHERE id = ?', args: [id] }, FORGET_UNUSED_PEOPLE]),
    saveOpening: (opening: Balances) => driver.run(setOpening(opening)),
    saveBudget: (category: Category, amount: number | null) =>
      driver.run([amount ? insertBudget(category, amount) : { sql: 'DELETE FROM budgets WHERE category = ?', args: [category] }]),
    saveSetting: (key: keyof Settings, value: string) =>
      driver.run([{ sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', args: [key, value] }]),
    /** Replaces the whole book with a backup. Language and theme stay as they are. */
    restore: ({ entries, opening, budgets }: Pick<Book, 'entries' | 'opening' | 'budgets'>) =>
      driver.run([
        { sql: 'DELETE FROM entries' },
        { sql: 'DELETE FROM budgets' },
        ...entries.flatMap(insertEntry),
        FORGET_UNUSED_PEOPLE,
        ...setOpening(opening),
        ...Object.entries(budgets).map(([c, a]) => insertBudget(c, a)),
      ]),
  }
}

export type Repository = Awaited<ReturnType<typeof openRepository>>
