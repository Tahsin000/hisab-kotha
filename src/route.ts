import type { EntryDraft } from './domain/types'

export type Tab = 'home' | 'entries' | 'people' | 'reports'
export type Route =
  | { name: Tab | 'settings' }
  | { name: 'add'; draft?: Partial<EntryDraft> }
  | { name: 'edit'; id: string }
  | { name: 'person'; person: string }
export type Go = (route: Route) => void
