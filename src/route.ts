import type { EntryDraft, Lists } from './domain/types'

export type Tab = 'home' | 'entries' | 'people' | 'reports'
export type Route =
  | { name: Tab | 'settings' | 'khatas' }
  | { name: 'add'; draft?: Partial<EntryDraft>; khataId?: string }
  | { name: 'khata'; id: string }
  | { name: 'list'; list: keyof Lists }
  | { name: 'edit'; id: string }
  | { name: 'person'; person: string }
export type Go = (route: Route) => void
