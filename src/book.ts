import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { Book, Repository } from './data/repository'

export interface BookContextValue {
  book: Book
  today: string
  people: string[]
  /** Saves, reloads and shows a message. Returns false when the phone could not write. */
  change: (work: (repository: Repository) => Promise<void>, message?: string) => Promise<boolean>
  notify: (message: string) => void
}

export const BookContext = createContext<BookContextValue | null>(null)
export const useBook = () => useContext(BookContext)!

export interface Toast {
  text: string
  key: number
  done: boolean
}

export function useBookState(repository: Repository, first: Book, today: string, failed: () => string) {
  const [book, setBook] = useState(first)
  const [toast, setToast] = useState<Toast | null>(null)
  const show = useCallback((text: string, done: boolean) => setToast({ text, done, key: Date.now() }), [])

  const change = useCallback<BookContextValue['change']>(
    async (work, message) => {
      try {
        await work(repository)
        setBook(await repository.load())
        if (message) show(message, true)
        return true
      } catch (error) {
        console.error(error)
        show(failed(), false)
        return false
      }
    },
    [repository, show, failed],
  )
  const people = useMemo(() => [...new Set(book.entries.map((e) => e.person).filter(Boolean))], [book.entries])
  const value = useMemo<BookContextValue>(
    () => ({ book, today, people, change, notify: (text) => show(text, false) }),
    [book, today, people, change, show],
  )
  return { value, toast, clearToast: useCallback(() => setToast(null), []) }
}
