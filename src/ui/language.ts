import { createContext, useContext } from 'react'
import type { Language } from '../domain/money'
import { strings } from './strings'

/** Bangla unless the phone is set to English. */
export const phoneLanguage = (): Language => (navigator.language.startsWith('en') ? 'en' : 'bn')

export const LanguageContext = createContext<Language>('bn')

export function useText() {
  const language = useContext(LanguageContext)
  return { language, t: strings[language] }
}
