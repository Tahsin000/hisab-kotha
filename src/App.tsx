import { ChartColumn, House, List, Plus, UsersRound } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import savedAnimation from './animations/saved.json'
import { BookContext, useBookState } from './book'
import type { Book, Repository } from './data/repository'
import { toDay } from './domain/dates'
import { useBack } from './platform/back'
import type { Route } from './route'
import { AddEntry } from './screens/AddEntry'
import { EditEntry } from './screens/EditEntry'
import { Entries } from './screens/Entries'
import { Home } from './screens/Home'
import { KhataPage } from './screens/Khata'
import { Khatas } from './screens/Khatas'
import { ListPage } from './screens/List'
import { People } from './screens/People'
import { Person } from './screens/Person'
import { Reports } from './screens/Reports'
import { SettingsPage } from './screens/Settings'
import { LanguageContext, phoneLanguage } from './ui/language'
import { Lottie } from './ui/Lottie'
import { strings } from './ui/strings'
import { applyTheme, asTheme } from './ui/theme'

/** The date moves on when the app is opened again after midnight. */
function useToday() {
  const [today, setToday] = useState(() => toDay(new Date()))
  useEffect(() => {
    const check = () => setToday(toDay(new Date()))
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  return today
}

export function App({ repository, first }: { repository: Repository; first: Book }) {
  const today = useToday()
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }])
  const [language, setLanguage] = useState(() => (first.settings.language === 'en' || first.settings.language === 'bn' ? first.settings.language : phoneLanguage()))
  const t = strings[language]
  const { value, toast, clearToast } = useBookState(repository, first, today, useCallback(() => t.saveFailed, [t]))
  const { settings } = value.book
  const route = stack.at(-1)!

  const go = (next: Route) => setStack((old) => [...old, next])
  const back = () => setStack((old) => (old.length > 1 ? old.slice(0, -1) : [{ name: 'home' }]))
  const openTab = (tab: Route) => setStack(tab.name === 'home' ? [tab] : [{ name: 'home' }, tab])
  useBack(stack.length > 1, back)

  useEffect(() => {
    if (settings.language === 'en' || settings.language === 'bn') setLanguage(settings.language)
  }, [settings.language])
  useEffect(() => { document.documentElement.lang = language }, [language])
  useEffect(() => applyTheme(asTheme(settings.theme)), [settings.theme])
  useEffect(() => { window.scrollTo(0, 0) }, [route])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(clearToast, 2800)
    return () => clearTimeout(timer)
  }, [toast, clearToast])

  const tabs = [
    [{ name: 'home' }, t.tabHome, House],
    [{ name: 'entries' }, t.tabEntries, List],
    [{ name: 'add' }, t.tabAdd, Plus],
    [{ name: 'people' }, t.tabPeople, UsersRound],
    [{ name: 'reports' }, t.tabReports, ChartColumn],
  ] as const

  const screen = () => {
    switch (route.name) {
      case 'home': return <Home go={go} />
      case 'entries': return <Entries go={go} />
      case 'people': return <People go={go} />
      case 'reports': return <Reports go={go} />
      case 'settings': return <SettingsPage go={go} onBack={back} />
      case 'person': return <Person person={route.person} go={go} onBack={back} />
      case 'edit': return <EditEntry key={route.id} id={route.id} onBack={back} />
      case 'list': return <ListPage key={route.list} list={route.list} onBack={back} />
      case 'khatas': return <Khatas go={go} onBack={back} />
      case 'khata': return <KhataPage id={route.id} go={go} onBack={back} />
      case 'add': return <AddEntry draft={route.draft} khataId={route.khataId} onBack={back} />
    }
  }
  const hasTabs = ['home', 'entries', 'people', 'reports'].includes(route.name)

  return (
    <LanguageContext value={language}>
      <BookContext value={value}>
        <div className="app">
          {screen()}
          {toast && (
            <p key={toast.key} className={hasTabs ? 'toast' : 'toast low'} role="status">
              {toast.done && <Lottie data={savedAnimation} className="toast-mark" />}
              {toast.text}
            </p>
          )}
          {hasTabs && (
            <nav className="tabs">
              {tabs.map(([to, label, Icon]) => (
                <button key={to.name} aria-current={route.name === to.name ? 'page' : undefined} onClick={() => openTab(to)}>
                  <Icon size={24} strokeWidth={1.75} />
                  {label}
                </button>
              ))}
            </nav>
          )}
        </div>
      </BookContext>
    </LanguageContext>
  )
}

export function OpenProblem({ newer }: { newer: boolean }) {
  const t = strings[phoneLanguage()]
  return <main className="app"><p className="page note" style={{ paddingTop: 64 }}>{newer ? t.openNewer : t.openFailed}</p></main>
}
