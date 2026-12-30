import { DatabaseSync } from 'node:sqlite'
import { beforeEach, expect, it } from 'vitest'
import { runBatch } from '../../scripts/preview-database'
import type { Entry } from '../domain/types'
import type { Driver } from './driver'
import { openRepository, type Repository } from './repository'
import { migrate, MIGRATIONS } from './schema'

let db: DatabaseSync
let driver: Driver
let repository: Repository

const entry = (id: string, extra: Partial<Entry> = {}): Entry => ({
  id, type: 'expense', amount: 5000, account: 'cash', category: 'food', description: "চা 'বড়'", person: '',
  date: '2026-12-31', createdAt: '2026-12-31T01:00:00.000Z', ...extra,
})

beforeEach(async () => {
  db = new DatabaseSync(':memory:')
  driver = {
    query: async <T>(sql: string) => db.prepare(sql).all().map((r) => ({ ...r })) as T[],
    run: async (statements) => void runBatch(db, statements),
  }
  repository = await openRepository(driver)
})

it('starts with an empty book', async () => {
  expect(await repository.load()).toEqual({ entries: [], opening: { cash: 0, bkash: 0, bank: 0 }, budgets: {}, settings: {} })
})

it('keeps every field of an entry', async () => {
  const saved = [entry('a', { type: 'lend', person: 'রহিম', account: 'bkash', category: 'other' }), entry('b', { type: 'credit_purchase', account: null, date: '2026-12-30' })]
  await repository.saveEntries(saved)
  expect((await repository.load()).entries).toEqual(saved)
})

it('replaces an edited entry and forgets a name nobody uses', async () => {
  await repository.saveEntries([entry('a', { person: 'রহিম' })])
  await repository.saveEntries([entry('a', { person: 'করিম', amount: 700 })])
  expect((await repository.load()).entries).toEqual([entry('a', { person: 'করিম', amount: 700 })])
  expect(await driver.query('SELECT name FROM people')).toEqual([{ name: 'করিম' }])
  await repository.deleteEntry('a')
  expect(await driver.query('SELECT name FROM people')).toEqual([])
})

it('saves nothing when one entry in a batch is wrong', async () => {
  await expect(repository.saveEntries([entry('a'), entry('b', { amount: 0 })])).rejects.toThrow()
  await expect(repository.saveEntries([entry('a'), entry('b', { account: null })])).rejects.toThrow()
  expect((await repository.load()).entries).toEqual([])
})

it('stores opening balances, budgets and settings', async () => {
  await repository.saveOpening({ cash: 100, bkash: -200, bank: 300 })
  await repository.saveBudget('food', 9000)
  await repository.saveBudget('bills', 100)
  await repository.saveBudget('bills', null)
  await repository.saveSetting('theme', 'dark')
  expect(await repository.load()).toMatchObject({ opening: { cash: 100, bkash: -200, bank: 300 }, budgets: { food: 9000 }, settings: { theme: 'dark' } })
})

it('replaces the book on restore but keeps settings', async () => {
  await repository.saveSetting('language', 'en')
  await repository.saveBudget('bills', 100)
  await repository.saveEntries([entry('old')])
  await repository.restore({ entries: [entry('new')], opening: { cash: 1, bkash: 2, bank: 3 }, budgets: { food: 5 } })
  const book = await repository.load()
  expect(book.entries.map((e) => e.id)).toEqual(['new'])
  expect(book).toMatchObject({ opening: { cash: 1, bkash: 2, bank: 3 }, budgets: { food: 5 }, settings: { language: 'en' } })
  expect(book.budgets.bills).toBeUndefined()
})

it('runs only the missing migrations and keeps the data', async () => {
  await repository.saveEntries([entry('a')])
  const next = [...MIGRATIONS, [{ sql: "ALTER TABLE entries ADD COLUMN note TEXT NOT NULL DEFAULT ''" }]]
  await migrate(driver, next)
  await migrate(driver, next)
  expect(await driver.query('SELECT id, note FROM entries')).toEqual([{ id: 'a', note: '' }])
  await expect(migrate(driver)).rejects.toThrow('NEWER_DATABASE')
})

it('leaves the version alone when a migration fails', async () => {
  await expect(migrate(driver, [...MIGRATIONS, [{ sql: 'CREATE TABLE extra (id)' }, { sql: 'NOT SQL' }]])).rejects.toThrow()
  expect(await driver.query('PRAGMA user_version')).toEqual([{ user_version: MIGRATIONS.length }])
  expect(await driver.query("SELECT name FROM sqlite_master WHERE name = 'extra'")).toEqual([])
})
