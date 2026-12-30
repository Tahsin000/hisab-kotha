import { describe, expect, it } from 'vitest'
import { parseSentence } from './parser'

const TODAY = '2026-12-31'
const parse = (text: string) => parseSentence(text, TODAY)
const one = (text: string) => {
  const result = parse(text)
  expect(result, text).toHaveLength(1)
  return result[0]!
}

describe('sentences the old app could not read', () => {
  it('reads a market expense in cash', () => {
    expect(one('বাজার ৫০০ টাকা ক্যাশে')).toMatchObject({ type: 'expense', amount: 50000, account: 'cash', category: 'groceries', description: 'বাজার' })
  })
  it('reads a loan repayment through bKash', () => {
    expect(one('বিকাশে ২০০ টাকা ধার পরিশোধ')).toMatchObject({ type: 'borrow_repay', amount: 20000, account: 'bkash' })
  })
  it('does not split English words at the letter n', () => {
    const [lunch, bill] = parse('lunch 120 taka and internet bill 500')
    expect(lunch).toMatchObject({ amount: 12000, category: 'food', description: 'lunch' })
    expect(bill).toMatchObject({ amount: 50000, category: 'bills', description: 'internet bill' })
  })
  it('reads giving a loan as a loan', () => {
    expect(one('রহিমকে ৩০০ টাকা ধার দেওয়া')).toMatchObject({ type: 'lend', amount: 30000, person: 'রহিম' })
  })
})

describe('amounts', () => {
  it.each([
    ['বাজার পাঁচশ টাকা', 500],
    ['বাজার পাঁচশো টাকা', 500],
    ['বাজার পাঁচ শত টাকা', 500],
    ['বাজার দেড় হাজার টাকা', 1500],
    ['বাজার আড়াই হাজার টাকা', 2500],
    ['বাজার সাড়ে তিন হাজার টাকা', 3500],
    ['বাজার দুই হাজার পাঁচশ টাকা', 2500],
    ['বাজার দুই হাজার তিনশ পঞ্চাশ টাকা', 2350],
    ['বাজার ৫ হাজার টাকা', 5000],
    ['বাজার ১,৫০০ টাকা', 1500],
    ['বাজার ১,২৫,০০০ টাকা', 125000],
    ['বাজার ৳৭৫০', 750],
    ['বাজার ৯৯.৫০ টাকা', 99.5],
    ['market 2 thousand taka', 2000],
    ['বাজার এক লাখ টাকা', 100000],
    ['২ কেজি চাল ১২০ টাকা', 120],
    ['2 kg rice 120', 120],
  ])('%s', (text, taka) => {
    expect(one(text).amount).toBe(taka * 100)
  })
  it('returns nothing without an amount', () => {
    expect(parse('আজ বাজারে গেলাম')).toEqual([])
    expect(parse('')).toEqual([])
  })
})

describe('types and people', () => {
  it.each([
    ['করিমের কাছ থেকে ১০০০ টাকা ধার নিলাম', 'borrow', 'করিম'],
    ['কাকার কাছ থেকে ২০০০ টাকা ধার নিয়েছি', 'borrow', 'কাকা'],
    ['রহিম চাচাকে ৫০০ টাকা ধার দিলাম', 'lend', 'রহিম চাচা'],
    ['রহিমের কাছ থেকে ৩০০ টাকা ফেরত পেলাম', 'lend_collect', 'রহিম'],
    ['করিমকে ৫০০ টাকা ধার শোধ করলাম', 'borrow_repay', 'করিম'],
    ['দোকানের বাকি পরিশোধ ৪০০ টাকা', 'credit_payment', ''],
    ['বেতন পেলাম ৩০ হাজার টাকা ব্যাংকে', 'income', ''],
    ['lent 500 taka to Rahim', 'lend', 'Rahim'],
    ['borrowed 700 from Karim', 'borrow', 'Karim'],
  ])('%s', (text, type, person) => {
    expect(one(text)).toMatchObject({ type, person, unsure: false })
  })
  it('keeps a credit purchase out of every account', () => {
    expect(one('বাকিতে চাল ৬০০ টাকা')).toMatchObject({ type: 'credit_purchase', account: null, category: 'groceries', description: 'চাল' })
  })
  it('marks a bare loan as unsure', () => {
    expect(one('ধার ৫০০ টাকা').unsure).toBe(true)
  })
  it('marks a number the speech service damaged', () => {
    expect(parse('market 500 Taka and rickshaw 4D taka').map((e) => e.unsure)).toEqual([false, true])
    expect(one('rice 5kg 400tk').unsure).toBe(false)
    expect(one('বাজার ৫০০টাকা')).toMatchObject({ unsure: false, amount: 50000 })
  })
  it('reads both ways of storing য়', () => {
    const joined = 'বাস ভাড়া ৫০ টাকা'.normalize('NFC')
    const split = joined.normalize('NFD')
    expect(one(split)).toEqual(one(joined))
    expect(one(joined).category).toBe('transport')
  })
  it('does not take চাল for চা', () => {
    expect(one('চাল ৭০ টাকা').category).toBe('groceries')
    expect(one('চা ১০ টাকা').category).toBe('food')
  })
})

describe('several entries', () => {
  it('splits at commas and joining words', () => {
    expect(parse('বাজার ৫০০ টাকা, রিকশা ৪০ টাকা আর চা ১০ টাকা').map((e) => e.amount)).toEqual([50000, 4000, 1000])
  })
  it('splits speech that has no commas', () => {
    // Exactly what Google's service returned for a spoken test sentence.
    expect(parse('বাজার পাঁচ টাকা রিক্সা ভাড়া ৪০ টাকা রহিমকে ৩০ টাকা ধার দিলাম')).toMatchObject([
      { type: 'expense', amount: 500, description: 'বাজার' },
      { type: 'expense', amount: 4000, category: 'transport', description: 'রিক্সা ভাড়া' },
      { type: 'lend', amount: 3000, person: 'রহিম' },
    ])
  })
  it.each([
    ['বাজার ৫০০ রিকশা ৪০ চা ১০', [500, 40, 10]],
    ['বাজার ৫০০ রিকশা ৪০ টাকা', [500, 40]],
    ['৫০০ টাকা বাজার ৪০ টাকা রিকশা', [500, 40]],
    ['চাল ২ কেজি ১৪০ টাকা ডিম ১ ডজন ১৫০ টাকা', [140, 150]],
    ['চার বন্ধুর খাবার ৫০০ টাকা', [500]],
    ['৩টা ডিম ৪০ টাকা', [40]],
    ['market 500 taka rickshaw 40 taka', [500, 40]],
  ])('finds every amount in %s', (text, taka) => {
    expect(parse(text).map((e) => e.amount / 100)).toEqual(taka)
  })
  it('keeps the words after an amount with the right entry', () => {
    expect(parse('করিমের কাছ থেকে ৩০০ টাকা ধার নিলাম রহিমকে ২০০ টাকা ধার দিলাম বাজার ১০০ টাকা বিকাশে')).toMatchObject([
      { type: 'borrow', person: 'করিম', amount: 30000 },
      { type: 'lend', person: 'রহিম', amount: 20000 },
      { type: 'expense', account: 'bkash', amount: 10000, description: 'বাজার' },
    ])
    expect(parse('lent 500 taka to Rahim lunch 120 taka by bkash')).toMatchObject([
      { type: 'lend', person: 'Rahim' },
      { type: 'expense', account: 'bkash', description: 'lunch' },
    ])
    expect(parse('৫০০ টাকা বাজার ৪০ টাকা রিকশা').map((e) => e.description)).toEqual(['বাজার', 'রিকশা'])
  })
  it('keeps items that share one price together', () => {
    expect(one('চা আর বিস্কুট ৫০ টাকা')).toMatchObject({ amount: 5000, description: 'চা, বিস্কুট' })
  })
  it('dates an entry yesterday when told to', () => {
    expect(one('গতকাল বাজার ৩০০ টাকা')).toMatchObject({ date: '2026-12-30', description: 'বাজার' })
  })
})

describe('examples shown in README.md', () => {
  it.each([
    ['বাজার পাঁচশ টাকা', { type: 'expense', amount: 50000, category: 'groceries', account: 'cash' }],
    ['রহিমকে বিকাশে ৩০০ টাকা ধার দিলাম', { type: 'lend', amount: 30000, person: 'রহিম', account: 'bkash' }],
    ['করিমের কাছ থেকে দেড় হাজার টাকা ধার নিলাম', { type: 'borrow', amount: 150000, person: 'করিম', account: 'cash' }],
    ['গতকাল রিকশা ৪০ টাকা', { type: 'expense', amount: 4000, category: 'transport', date: '2026-12-30' }],
    ['বাকিতে চাল ৬০০ টাকা', { type: 'credit_purchase', amount: 60000, category: 'groceries', account: null }],
  ])('%s', (text, expected) => {
    expect(one(text)).toMatchObject(expected)
  })
})
