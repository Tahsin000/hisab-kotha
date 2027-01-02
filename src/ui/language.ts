import { createContext, useContext, useMemo } from 'react'
import { useBook } from '../book'
import { makeNames } from '../domain/lists'
import type { Language } from '../domain/money'
import { strings } from './strings'

/** Bangla unless the phone is set to English. */
export const phoneLanguage = (): Language => (navigator.language.startsWith('en') ? 'en' : 'bn')

export const LanguageContext = createContext<Language>('bn')

export function useText() {
  const language = useContext(LanguageContext)
  return { language, t: strings[language] }
}

/** The name of each account, category and type, with the person's own ones included. */
export function useNames() {
  const { t } = useText()
  const { book: { accounts, categories, types } } = useBook()
  return useMemo(() => makeNames({ accounts, categories, types }, t), [accounts, categories, types, t])
}
