import { useMemo, useState } from 'react'
import { useBook } from '../book'
import { formatDay } from '../domain/dates'
import { formatMoney } from '../domain/money'
import { isSpending, type Entry } from '../domain/types'
import type { Go } from '../route'
import { EntryRow } from './EntryRow'
import { useText } from './language'
import { useHold, type Picking } from './Picking'

const PAGE = 60

interface Props {
  entries: readonly Entry[]
  go: Go
  showKhata?: boolean
  picking: Picking
}

/** Entries under a heading for each day, newest first. Press and hold one to start selecting. Long lists grow by a button. */
export function DayList({ entries, go, showKhata = true, picking }: Props) {
  const { t, language } = useText()
  const { today } = useBook()
  const hold = useHold(picking.start)
  const [limit, setLimit] = useState(PAGE)
  const days = useMemo(() => {
    const groups = new Map<string, Entry[]>()
    for (const e of entries.slice(0, limit)) groups.set(e.date, [...(groups.get(e.date) ?? []), e])
    return [...groups]
  }, [entries, limit])

  return (
    <>
      {days.map(([day, list]) => {
        const spent = entries.reduce((sum, e) => (e.date === day && isSpending(e) ? sum + e.amount : sum), 0)
        return (
          <section key={day}>
            <div className="day-head">
              <h2>{formatDay(day, language)}</h2>
              {spent > 0 && <span className="amount">{t.spent} {formatMoney(spent, language)}</span>}
            </div>
            <ul className="rows">
              {list.map((e) => (
                <li key={e.id}>
                  <button className="holdable" aria-pressed={picking.on ? picking.has(e.id) : undefined} {...hold(e.id, () => (picking.on ? picking.toggle(e.id) : go({ name: 'edit', id: e.id })))}>
                    <EntryRow entry={e} today={today} showDate={false} showKhata={showKhata} picked={picking.on ? picking.has(e.id) : undefined} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {entries.length > limit && <button className="button quiet" onClick={() => setLimit(limit + PAGE)}>{t.showMore}</button>}
    </>
  )
}
