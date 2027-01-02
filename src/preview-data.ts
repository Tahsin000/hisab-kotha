// Sample book for `npm run dev`. main.tsx only loads it in development, so it is never in the APK.
import type { Repository } from './data/repository'
import { addDays, toDay } from './domain/dates'
import type { Entry, EntryDraft, Khata } from './domain/types'

const MARKET = 'sample-market'
const TOUR = 'sample-tour'

export function sampleKhatas(today: string): Khata[] {
  const opened = (ago: number) => `${addDays(today, -ago)}T03:00:00.000Z`
  return [
    { id: TOUR, name: 'শ্রীমঙ্গল ট্যুর', budget: 300000, closed: false, createdAt: opened(21) },
    { id: MARKET, name: 'মাসের বাজার', budget: 500000, closed: false, createdAt: opened(18) },
    { id: 'sample-old', name: 'ছোট ভাইয়ের বিয়ে', budget: null, closed: true, createdAt: opened(60) },
  ]
}

export function sampleEntries(today: string): Entry[] {
  const base: EntryDraft = { type: 'expense', amount: 0, account: 'cash', category: 'other', description: '', person: '', date: today, khataId: null, typeId: null }
  const list: (Partial<EntryDraft> & { ago: number })[] = [
    { ago: 0, description: 'মাছ আর সবজি', amount: 64000, category: 'groceries', khataId: MARKET },
    { ago: 0, description: 'রিকশা ভাড়া', amount: 6000, category: 'transport' },
    { ago: 0, type: 'lend', person: 'রহিম চাচা', amount: 150000, account: 'bkash' },
    { ago: 1, type: 'credit_purchase', description: 'চাল ও ডাল', person: 'করিম স্টোর', amount: 118050, category: 'groceries', account: null, khataId: MARKET },
    { ago: 1, description: 'বিদ্যুৎ বিল', amount: 134000, category: 'bills', account: 'bkash' },
    { ago: 2, description: 'দুপুরের খাবার', amount: 18000, category: 'food' },
    { ago: 2, description: 'বাস ভাড়া', amount: 5000, category: 'transport' },
    { ago: 3, description: 'ওষুধ', amount: 42000, category: 'health' },
    { ago: 4, description: 'বাজার', amount: 97500, category: 'groceries', khataId: MARKET },
    { ago: 5, description: 'নাস্তা', amount: 12000, category: 'food' },
    { ago: 6, type: 'borrow', person: 'সুমন', amount: 300000 },
    { ago: 6, description: 'মোবাইল রিচার্জ', amount: 19900, category: 'bills', account: 'bkash' },
    { ago: 8, description: 'বাচ্চার জামা', amount: 145000, category: 'shopping' },
    { ago: 10, description: 'বাজার', amount: 112000, category: 'groceries', khataId: MARKET },
    { ago: 12, type: 'borrow_repay', person: 'সুমন', amount: 100000 },
    { ago: 14, description: 'সিএনজি ভাড়া', amount: 25000, category: 'transport', khataId: TOUR },
    { ago: 17, description: 'বাজার', amount: 86000, category: 'groceries' },
    { ago: 20, description: 'বন্ধুদের সঙ্গে খাবার', amount: 78000, category: 'food', khataId: TOUR },
    { ago: 24, description: 'ইন্টারনেট বিল', amount: 100000, category: 'bills', account: 'bkash' },
    { ago: 28, type: 'income', description: 'বেতন', amount: 3200000, account: 'bank' },
    { ago: 35, description: 'বাজার', amount: 210000, category: 'groceries', khataId: 'sample-old' },
    { ago: 40, description: 'জুতা', amount: 180000, category: 'shopping' },
  ]
  return list.map(({ ago, ...e }, i) => ({
    ...base, ...e, date: addDays(today, -ago), id: `sample-${i}`, createdAt: new Date(Date.now() - (i + 1) * 60_000).toISOString(),
  }))
}

export async function fillPreview(repository: Repository, query: URLSearchParams) {
  await repository.saveSetting('language', query.get('lang') === 'en' ? 'en' : 'bn')
  if (query.has('empty')) return
  const today = toDay(new Date())
  await repository.saveOpening({ cash: 1240000, bkash: 985000, bank: 1850000 })
  await repository.saveSetting('openingDone', 'yes')
  await repository.saveBudget('groceries', 400000)
  await repository.saveBudget('bills', 200000)
  await repository.saveEntries(sampleEntries(today), { khatas: sampleKhatas(today) })
}
