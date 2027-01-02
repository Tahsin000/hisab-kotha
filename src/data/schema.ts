import { ACCOUNTS, CATEGORIES, ENTRY_TYPES } from '../domain/types'
import type { Driver, Statement } from './driver'

const list = (values: readonly string[]) => values.map((v) => `'${v}'`).join(', ')

/**
 * One item per version. Never edit a released item. Add a new one instead,
 * because phones that already have the app only run the items they are missing.
 */
export const MIGRATIONS: Statement[][] = [
  [
    { sql: 'CREATE TABLE accounts (id TEXT PRIMARY KEY, opening INTEGER NOT NULL DEFAULT 0)' },
    { sql: 'CREATE TABLE categories (id TEXT PRIMARY KEY)' },
    { sql: 'CREATE TABLE people (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE)' },
    { sql: 'CREATE TABLE budgets (category TEXT PRIMARY KEY REFERENCES categories (id), amount INTEGER NOT NULL CHECK (amount > 0))' },
    { sql: 'CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)' },
    {
      sql: `CREATE TABLE entries (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL CHECK (type IN (${list(ENTRY_TYPES)})),
        amount INTEGER NOT NULL CHECK (amount > 0),
        account TEXT REFERENCES accounts (id),
        category TEXT NOT NULL REFERENCES categories (id),
        description TEXT NOT NULL DEFAULT '',
        person_id INTEGER REFERENCES people (id),
        date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        CHECK ((type = 'credit_purchase') = (account IS NULL))
      )`,
    },
    { sql: 'CREATE INDEX entries_by_date ON entries (date)' },
    ...ACCOUNTS.map((id) => ({ sql: 'INSERT INTO accounts (id) VALUES (?)', args: [id] })),
    ...CATEGORIES.map((id) => ({ sql: 'INSERT INTO categories (id) VALUES (?)', args: [id] })),
  ],
  // 0.1.0-beta.3: khatas
  [
    {
      sql: `CREATE TABLE khatas (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE CHECK (name <> ''),
        budget INTEGER CHECK (budget > 0),
        closed INTEGER NOT NULL DEFAULT 0 CHECK (closed IN (0, 1)),
        created_at TEXT NOT NULL
      )`,
    },
    { sql: 'ALTER TABLE entries ADD COLUMN khata_id TEXT REFERENCES khatas (id)' },
    { sql: 'CREATE INDEX entries_by_khata ON entries (khata_id)' },
  ],
  // 0.1.0-beta.4: the person's own accounts, categories and types
  [
    ...['accounts', 'categories'].flatMap((table) => [
      { sql: `ALTER TABLE ${table} ADD COLUMN name TEXT` },
      { sql: `ALTER TABLE ${table} ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1))` },
      { sql: `CREATE UNIQUE INDEX ${table}_by_name ON ${table} (name)` },
    ]),
    {
      sql: `CREATE TABLE entry_types (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE CHECK (name <> ''),
        base TEXT NOT NULL CHECK (base IN (${list(ENTRY_TYPES)})),
        hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1))
      )`,
    },
    { sql: 'ALTER TABLE entries ADD COLUMN type_id TEXT REFERENCES entry_types (id)' },
  ],
]

export async function migrate(driver: Driver, migrations = MIGRATIONS) {
  const [row] = await driver.query<{ user_version: number }>('PRAGMA user_version')
  const current = row?.user_version ?? 0
  if (current > migrations.length) throw new Error('NEWER_DATABASE')
  for (let version = current; version < migrations.length; version++) {
    await driver.run([...migrations[version]!, { sql: `PRAGMA user_version = ${version + 1}` }])
  }
}
