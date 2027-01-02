import type { Language } from './money'

export function toDay(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function fromDay(day: string) {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(day: string, amount: number) {
  const date = fromDay(day)
  date.setDate(date.getDate() + amount)
  return toDay(date)
}

export function formatDay(day: string, language: Language, form: 'long' | 'short' | 'day' | 'full' = 'long') {
  return fromDay(day).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', {
    ...(form === 'long' && { weekday: 'long' }),
    ...((form === 'short' || form === 'full') && { year: 'numeric' }),
    day: 'numeric',
    month: form === 'short' ? 'short' : 'long',
  })
}

export function formatMonth(month: string, language: Language) {
  return fromDay(`${month}-01`).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { month: 'long', year: 'numeric' })
}

export function weekdayLetter(day: string, language: Language) {
  return fromDay(day).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'short' })
}
