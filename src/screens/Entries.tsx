import { Search } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { useBook } from '../book'
import { formatMonth } from '../domain/dates'
import { monthOf } from '../domain/reports'
import { ENTRY_TYPES, type EntryType } from '../domain/types'
import type { Go } from '../route'
import { DayList } from '../ui/DayList'
import { PickTools, PickTop, usePicking } from '../ui/Picking'
import { useText } from '../ui/language'
import { TopBar } from '../ui/TopBar'

/** Stands for entries that are in no khata. Real ids are never this short. */
const WITHOUT = '-'

export function Entries({ go }: { go: Go }) {
  const { t, language } = useText()
  const { book: { entries, khatas } } = useBook()
  const [words, setWords] = useState('')
  const [type, setType] = useState<EntryType | ''>('')
  const [month, setMonth] = useState('')
  const [khata, setKhata] = useState('')
  const wanted = useDeferredValue(words).trim().toLowerCase().normalize('NFC')

  const months = useMemo(() => [...new Set(entries.map((e) => monthOf(e.date)))], [entries])
  const found = useMemo(
    () => entries.filter((e) =>
      (!type || e.type === type) && (!month || monthOf(e.date) === month) &&
      (!khata || (e.khataId ?? WITHOUT) === khata) &&
      (!wanted || `${e.description} ${e.person}`.toLowerCase().normalize('NFC').includes(wanted))),
    [entries, type, month, khata, wanted],
  )

  const picking = usePicking(found)

  return (
    <>
      {picking.on ? <PickTop picking={picking} /> : (
        <TopBar title={t.tabEntries}>
          {found.length > 0 && <button className="text-button" onClick={() => picking.start()}>{t.pick}</button>}
        </TopBar>
      )}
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
        {khatas.length > 0 && (
          <select className="input khata-filter" aria-label={t.khataPick} value={khata} onChange={(e) => setKhata(e.target.value)}>
            <option value="">{t.khataAll}</option>
            {khatas.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            <option value={WITHOUT}>{t.khataWithout}</option>
          </select>
        )}

        <DayList entries={found} go={go} picking={picking} />
        {!found.length && <p className="empty">{entries.length ? t.nothingFound : t.noEntries}</p>}
      </main>
      <PickTools picking={picking} title={t.shareListTitle} />
    </>
  )
}
