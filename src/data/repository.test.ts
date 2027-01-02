import { DatabaseSync } from 'node:sqlite'
import { beforeEach, expect, it } from 'vitest'
import { runBatch } from '../../scripts/preview-database'
import { builtInLists } from '../domain/lists'
import type { Entry, Khata } from '../domain/types'
import type { Driver } from './driver'
import { openRepository, type Repository } from './repository'
import { migrate, MIGRATIONS } from './schema'

let db: DatabaseSync
let driver: Driver
let repository: Repository

const entry = (id: string, extra: Partial<Entry> = {}): Entry => ({
  id, type: 'expense', amount: 5000, account: 'cash', category: 'food', description: "চা 'বড়'", person: '',
  date: '2026-12-31', createdAt: '2026-12-31T01:00:00.000Z', khataId: null, typeId: null, ...extra,
})
const khata = (id: string, extra: Partial<Khata> = {}): Khata => ({ id, name: `খাতা ${id}`, budget: null, closed: false, createdAt: '2026-12-30T01:00:00.000Z', ...extra })

beforeEach(async () => {
  db = new DatabaseSync(':memory:')
  driver = {
    query: async <T>(sql: string) => db.prepare(sql).all().map((r) => ({ ...r })) as T[],
    run: async (statements) => void runBatch(db, statements),
  }
  repository = await openRepository(driver)
})

it('starts with an empty book', async () => {
  expect(await repository.load()).toEqual({ entries: [], khatas: [], ...builtInLists(), opening: { cash: 0, bkash: 0, bank: 0 }, budgets: {}, settings: {} })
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
  await repository.deleteEntries(['a'])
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
  await repository.addKhata(khata('old'))
  await repository.saveEntries([entry('filed', { khataId: 'old' })])
  await repository.restore({ entries: [entry('new', { khataId: 'k' })], khatas: [khata('k')], ...builtInLists(), opening: { cash: 1, bkash: 2, bank: 3 }, budgets: { food: 5 } })
  const book = await repository.load()
  expect(book.entries).toEqual([entry('new', { khataId: 'k' })])
  expect(book.khatas).toEqual([khata('k')])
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

it('adds khatas to a book written by 0.1.0-beta.2 and keeps its entries', async () => {
  const old = new DatabaseSync(':memory:')
  const phone: Driver = {
    query: async <T>(sql: string) => old.prepare(sql).all().map((r) => ({ ...r })) as T[],
    run: async (statements) => void runBatch(old, statements),
  }
  await migrate(phone, MIGRATIONS.slice(0, 1))
  old.exec("INSERT INTO people (id, name) VALUES (1, 'রহিম')")
  old.exec("INSERT INTO entries VALUES ('a', 'lend', 700, 'bkash', 'other', '', 1, '2026-12-31', '2026-12-31T01:00:00.000Z')")
  old.exec("UPDATE accounts SET opening = 900 WHERE id = 'bkash'")
  const book = await (await openRepository(phone)).load()
  expect(book.entries).toEqual([entry('a', { type: 'lend', amount: 700, account: 'bkash', category: 'other', description: '', person: 'রহিম' })])
  expect(book).toMatchObject({ khatas: [], opening: { cash: 0, bkash: 900, bank: 0 } })
})

it('renames and closes a khata without losing its entries', async () => {
  await repository.addKhata(khata('k'))
  await repository.saveEntries([entry('a', { khataId: 'k' })])
  await repository.updateKhata(khata('k', { name: 'নতুন নাম', budget: 5000, closed: true }))
  expect(await repository.load()).toMatchObject({ khatas: [khata('k', { name: 'নতুন নাম', budget: 5000, closed: true })], entries: [{ id: 'a', khataId: 'k' }] })
})

it('deletes a khata and keeps its entries', async () => {
  await repository.saveEntries([entry('a', { khataId: 'k' }), entry('b', { khataId: 'm' })], { khatas: [khata('k'), khata('m')] })
  await repository.deleteKhata('k')
  const book = await repository.load()
  expect(book.khatas).toEqual([khata('m')])
  expect(Object.fromEntries(book.entries.map((e) => [e.id, e.khataId]))).toEqual({ a: null, b: 'm' })
})

it('refuses a second khata with the same name and an entry in an unknown khata', async () => {
  await repository.addKhata(khata('k'))
  await expect(repository.addKhata(khata('m', { name: 'খাতা k' }))).rejects.toThrow()
  await expect(repository.saveEntries([entry('a', { khataId: 'nobody' })])).rejects.toThrow()
  expect(await repository.load()).toMatchObject({ khatas: [khata('k')], entries: [] })
})

it('updates a book written by 0.1.0-beta.3 and keeps its khatas', async () => {
  const old = new DatabaseSync(':memory:')
  const phone: Driver = {
    query: async <T>(sql: string) => old.prepare(sql).all().map((r) => ({ ...r })) as T[],
    run: async (statements) => void runBatch(old, statements),
  }
  await migrate(phone, MIGRATIONS.slice(0, 2))
  old.exec("INSERT INTO khatas VALUES ('k', 'খাতা k', NULL, 0, '2026-12-30T01:00:00.000Z')")
  old.exec("INSERT INTO entries VALUES ('a', 'expense', 700, 'bank', 'bills', 'x', NULL, '2026-12-31', '2026-12-31T01:00:00.000Z', 'k')")
  old.exec("INSERT INTO budgets VALUES ('bills', 900)")
  const book = await (await openRepository(phone)).load()
  expect(book).toMatchObject({ ...builtInLists(), khatas: [khata('k')], budgets: { bills: 900 } })
  expect(book.entries).toEqual([entry('a', { amount: 700, account: 'bank', category: 'bills', description: 'x', khataId: 'k' })])
})

it('keeps own accounts, categories and types, and protects the ones in use', async () => {
  await repository.addAccount({ id: 'rocket', name: 'রকেট', hidden: false }, 4000)
  await repository.addCategory({ id: 'gym', name: 'জিম', hidden: false })
  await repository.addType({ id: 'zakat', name: 'যাকাত', base: 'expense', hidden: false })
  const own = entry('a', { account: 'rocket', category: 'gym', typeId: 'zakat' })
  await repository.saveEntries([own])
  await expect(repository.addAccount({ id: 'x', name: 'রকেট', hidden: false }, 0)).rejects.toThrow()
  await expect(repository.deleteItem('accounts', 'rocket')).rejects.toThrow()
  await expect(repository.deleteItem('categories', 'gym')).rejects.toThrow()
  await expect(repository.deleteItem('types', 'zakat')).rejects.toThrow()
  await repository.updateItem('accounts', { id: 'bank', name: 'সিটি ব্যাংক', hidden: false })
  await repository.updateItem('types', { id: 'zakat', name: 'দান', hidden: true })
  const book = await repository.load()
  expect(book.entries).toEqual([own])
  expect(book.opening).toEqual({ cash: 0, bkash: 0, bank: 0, rocket: 4000 })
  expect(book.accounts.slice(2)).toEqual([{ id: 'bank', name: 'সিটি ব্যাংক', hidden: false }, { id: 'rocket', name: 'রকেট', hidden: false }])
  expect(book.types).toEqual([{ id: 'zakat', name: 'দান', base: 'expense', hidden: true }])

  // A full backup goes back in, over a book that has other things.
  await repository.restore({ ...book, entries: [own] })
  expect(await repository.load()).toEqual(book)
  await repository.deleteEntries(['a'])
  await repository.deleteItem('accounts', 'rocket')
  expect((await repository.load()).accounts).toHaveLength(3)
})

it('moves and deletes several entries at once', async () => {
  await repository.saveEntries([entry('a'), entry('b', { person: 'রহিম' }), entry('c')], { khatas: [khata('k')] })
  await repository.moveEntries(['a', 'b'], 'k')
  expect(Object.fromEntries((await repository.load()).entries.map((e) => [e.id, e.khataId]))).toEqual({ a: 'k', b: 'k', c: null })
  await repository.deleteEntries(['b', 'c'])
  expect((await repository.load()).entries.map((e) => e.id)).toEqual(['a'])
  expect(await driver.query('SELECT name FROM people')).toEqual([])
})
