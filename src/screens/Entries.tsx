import { Search } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { useBook } from '../book'
import { formatDay, formatMonth } from '../domain/dates'
import { formatMoney } from '../domain/money'
import { monthOf } from '../domain/reports'
import { ENTRY_TYPES, type Entry, type EntryType } from '../domain/types'
import type { Go } from '../route'
import { EntryRow } from '../ui/EntryRow'
import { useText } from '../ui/language'
import { TopBar } from '../ui/TopBar'

const PAGE = 60

export function Entries({ go }: { go: Go }) {
  const { t, language } = useText()
  const { book: { entries }, today } = useBook()
  const [words, setWords] = useState('')
  const [type, setType] = useState<EntryType | ''>('')
  const [month, setMonth] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const wanted = useDeferredValue(words).trim().toLowerCase().normalize('NFC')

  const months = useMemo(() => [...new Set(entries.map((e) => monthOf(e.date)))], [entries])
  const found = useMemo(
    () => entries.filter((e) =>
      (!type || e.type === type) && (!month || monthOf(e.date) === month) &&
      (!wanted || `${e.description} ${e.person}`.toLowerCase().normalize('NFC').includes(wanted))),
    [entries, type, month, wanted],
  )
  const days = useMemo(() => {
    const groups = new Map<string, Entry[]>()
    for (const e of found.slice(0, limit)) groups.set(e.date, [...(groups.get(e.date) ?? []), e])
    return [...groups]
  }, [found, limit])

  return (
    <>
      <TopBar title={t.tabEntries} />
      <main className="page">
        <label className="search">
          <Search size={20} strokeWidth={1.75} />
          <input className="input" type="search" aria-label={t.search} placeholder={t.search} value={words} onChange={(e) => setWords(e.target.value)} />
        </label>
        <div className="pair filters">
          <select className="input" aria-label={t.type} value={type} onChange={(e) => setType(e.target.value as EntryType | '')}>
            <option value="">{t.allTypes}</option>
            {ENTRY_TYPES.map((x) => <option key={x} value={x}>{t.types[x]}</option>)}
          </select>
          <select className="input" aria-label={t.date} value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">{t.allMonths}</option>
            {months.map((m) => <option key={m} value={m}>{formatMonth(m, language)}</option>)}
          </select>
        </div>

        {days.map(([day, list]) => {
          const spent = found.reduce((sum, e) => (e.date === day && e.type === 'expense' ? sum + e.amount : sum), 0)
          return (
            <section key={day}>
              <div className="day-head">
                <h2>{formatDay(day, language)}</h2>
                {spent > 0 && <span className="amount">{t.spent} {formatMoney(spent, language)}</span>}
              </div>
              <ul className="rows">
                {list.map((e) => (
                  <li key={e.id}><button onClick={() => go({ name: 'edit', id: e.id })}><EntryRow entry={e} today={today} showDate={false} /></button></li>
                ))}
              </ul>
            </section>
          )
        })}
        {!found.length && <p className="empty">{entries.length ? t.nothingFound : t.noEntries}</p>}
        {found.length > limit && <button className="button quiet" onClick={() => setLimit(limit + PAGE)}>{t.showMore}</button>}
      </main>
    </>
  )
}
