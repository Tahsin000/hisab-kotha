import type { Balances } from '../domain/ledger'
import type { Category, Choice, CustomType, Entry, Khata, Lists } from '../domain/types'
import type { Driver, Statement } from './driver'
import { migrate } from './schema'

export type Budgets = Record<Category, number>
export type Settings = Partial<Record<'language' | 'theme' | 'openingDone', string>>

export interface Book extends Lists {
  entries: Entry[]
  khatas: Khata[]
  opening: Balances
  budgets: Budgets
  settings: Settings
}

const insertEntry = (e: Entry): Statement[] => [
  ...(e.person ? [{ sql: 'INSERT OR IGNORE INTO people (name) VALUES (?)', args: [e.person] }] : []),
  {
    sql: `INSERT OR REPLACE INTO entries (id, type, amount, account, category, description, person_id, date, created_at, khata_id, type_id)
          VALUES (?, ?, ?, ?, ?, ?, (SELECT id FROM people WHERE name = ?), ?, ?, ?, ?)`,
    args: [e.id, e.type, e.amount, e.account, e.category, e.description, e.person, e.date, e.createdAt, e.khataId, e.typeId],
  },
]
const insertKhata = (k: Khata): Statement => ({
  sql: 'INSERT INTO khatas (id, name, budget, closed, created_at) VALUES (?, ?, ?, ?, ?)',
  args: [k.id, k.name, k.budget, Number(k.closed), k.createdAt],
})
type ListName = 'accounts' | 'categories'
const insertChoice = (table: ListName, c: Choice): Statement => ({
  sql: `INSERT INTO ${table} (id, name, hidden) VALUES (?, ?, ?)`, args: [c.id, c.name, Number(c.hidden)],
})
const insertType = (t: CustomType): Statement => ({
  sql: 'INSERT INTO entry_types (id, name, base, hidden) VALUES (?, ?, ?, ?)', args: [t.id, t.name, t.base, Number(t.hidden)],
})
const shown = <T extends { hidden: number }>(rows: T[]) => rows.map((r) => ({ ...r, hidden: r.hidden === 1 }))

/** New khatas and list items that the entries in the same save need. */
export type Added = Partial<Lists & { khatas: Khata[] }>
const insertAdded = ({ khatas = [], accounts = [], categories = [], types = [] }: Added): Statement[] => [
  ...khatas.map(insertKhata),
  ...accounts.map((c) => insertChoice('accounts', c)),
  ...categories.map((c) => insertChoice('categories', c)),
  ...types.map(insertType),
]
const FORGET_UNUSED_PEOPLE = { sql: 'DELETE FROM people WHERE id NOT IN (SELECT person_id FROM entries WHERE person_id IS NOT NULL)' }
const setOpening = (opening: Balances): Statement[] =>
  Object.entries(opening).map(([id, amount]) => ({ sql: 'UPDATE accounts SET opening = ? WHERE id = ?', args: [amount, id] }))
const insertBudget = (category: string, amount: number) => ({ sql: 'INSERT OR REPLACE INTO budgets (category, amount) VALUES (?, ?)', args: [category, amount] })

export async function openRepository(driver: Driver) {
  await migrate(driver)
  return {
    async load(): Promise<Book> {
      const [entries, khatas, accounts, categories, types, budgets, settings] = await Promise.all([
        driver.query<Entry>(
          `SELECT e.id, e.type, e.amount, e.account, e.category, e.description, COALESCE(p.name, '') AS person, e.date, e.created_at AS createdAt, e.khata_id AS khataId, e.type_id AS typeId
           FROM entries e LEFT JOIN people p ON p.id = e.person_id
           ORDER BY e.date DESC, e.created_at DESC, e.rowid DESC`,
        ),
        driver.query<Omit<Khata, 'closed'> & { closed: number }>('SELECT id, name, budget, closed, created_at AS createdAt FROM khatas ORDER BY created_at, rowid'),
        driver.query<{ id: string; name: string | null; hidden: number; opening: number }>('SELECT id, name, hidden, opening FROM accounts ORDER BY rowid'),
        driver.query<{ id: string; name: string | null; hidden: number }>('SELECT id, name, hidden FROM categories ORDER BY rowid'),
        driver.query<Omit<CustomType, 'hidden'> & { hidden: number }>('SELECT id, name, base, hidden FROM entry_types ORDER BY rowid'),
        driver.query<{ category: string; amount: number }>('SELECT category, amount FROM budgets'),
        driver.query<{ key: string; value: string }>('SELECT key, value FROM settings'),
      ])
      return {
        entries,
        khatas: khatas.map((k) => ({ ...k, closed: k.closed === 1 })),
        accounts: shown(accounts).map(({ id, name, hidden }) => ({ id, name, hidden })),
        categories: shown(categories),
        types: shown(types),
        opening: Object.fromEntries(accounts.map((a) => [a.id, a.opening])),
        budgets: Object.fromEntries(budgets.map((b) => [b.category, b.amount])),
        settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
      }
    },
    /** Adds new entries, or replaces those with the same id. Khatas and list items they need can be added in the same step. */
    saveEntries: (entries: Entry[], added: Added = {}) =>
      driver.run([...insertAdded(added), ...entries.flatMap(insertEntry), FORGET_UNUSED_PEOPLE]),
    deleteEntries: (ids: string[]) => driver.run([...ids.map((id) => ({ sql: 'DELETE FROM entries WHERE id = ?', args: [id] })), FORGET_UNUSED_PEOPLE]),
    moveEntries: (ids: string[], khataId: string | null) =>
      driver.run(ids.map((id) => ({ sql: 'UPDATE entries SET khata_id = ? WHERE id = ?', args: [khataId, id] }))),
    addAccount: (account: Choice, opening: number) => driver.run([insertChoice('accounts', account), ...setOpening({ [account.id]: opening })]),
    addCategory: (category: Choice) => driver.run([insertChoice('categories', category)]),
    addType: (type: CustomType) => driver.run([insertType(type)]),
    /** Changes the name or hides it. The way a type moves money never changes, because that would rewrite old balances. */
    updateItem: (list: keyof Lists, { id, name, hidden }: { id: string; name: string | null; hidden: boolean }) =>
      driver.run([{ sql: `UPDATE ${list === 'types' ? 'entry_types' : list} SET name = ?, hidden = ? WHERE id = ?`, args: [name, Number(hidden), id] }]),
    /** Only for one that no entry or budget uses. The database refuses any other. */
    deleteItem: (list: keyof Lists, id: string) => driver.run([{ sql: `DELETE FROM ${list === 'types' ? 'entry_types' : list} WHERE id = ?`, args: [id] }]),
    addKhata: (khata: Khata) => driver.run([insertKhata(khata)]),
    /** A plain UPDATE, because REPLACE would delete the row that entries point to. */
    updateKhata: ({ id, name, budget, closed }: Khata) =>
      driver.run([{ sql: 'UPDATE khatas SET name = ?, budget = ?, closed = ? WHERE id = ?', args: [name, budget, Number(closed), id] }]),
    /** Removes the khata and keeps its entries. */
    deleteKhata: (id: string) =>
      driver.run([
        { sql: 'UPDATE entries SET khata_id = NULL WHERE khata_id = ?', args: [id] },
        { sql: 'DELETE FROM khatas WHERE id = ?', args: [id] },
      ]),
    saveOpening: (opening: Balances) => driver.run(setOpening(opening)),
    saveBudget: (category: Category, amount: number | null) =>
      driver.run([amount ? insertBudget(category, amount) : { sql: 'DELETE FROM budgets WHERE category = ?', args: [category] }]),
    saveSetting: (key: keyof Settings, value: string) =>
      driver.run([{ sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', args: [key, value] }]),
    /** Replaces the whole book with a backup. Language and theme stay as they are. */
    restore: ({ entries, opening, budgets, ...lists }: Omit<Book, 'settings'>) =>
      driver.run([
        { sql: 'DELETE FROM entries' },
        { sql: 'DELETE FROM budgets' },
        ...['khatas', 'accounts', 'categories', 'entry_types'].map((table) => ({ sql: `DELETE FROM ${table}` })),
        ...insertAdded(lists),
        ...entries.flatMap(insertEntry),
        FORGET_UNUSED_PEOPLE,
        ...setOpening(opening),
        ...Object.entries(budgets).map(([c, a]) => insertBudget(c, a)),
      ]),
  }
}

export type Repository = Awaited<ReturnType<typeof openRepository>>
