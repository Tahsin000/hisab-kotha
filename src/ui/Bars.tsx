import { useState } from 'react'
import { formatDay, weekdayLetter } from '../domain/dates'
import { formatMoney, formatNumber } from '../domain/money'
import type { DayTotal } from '../domain/reports'
import { useText } from './language'

interface Props {
  title: string
  days: DayTotal[]
  today: string
}

/** Spending per day. One day is always named above the chart, so no value depends on guessing a height. */
export function Bars({ title, days, today }: Props) {
  const { t, language } = useText()
  const [picked, setPicked] = useState<string | null>(null)
  const fallback = days.find((d) => d.day === today) ?? days.reduce((a, b) => (b.amount > a.amount ? b : a), days[0]!)
  const current = days.find((d) => d.day === picked) ?? fallback
  const top = Math.max(...days.map((d) => d.amount), 1)
  const week = days.length <= 7

  const pick = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const index = Math.floor(((event.clientX - box.left) / box.width) * days.length)
    setPicked(days[Math.min(Math.max(index, 0), days.length - 1)]!.day)
  }
  const step = (by: number) => {
    const next = days[days.indexOf(current) + by]
    if (next) setPicked(next.day)
  }

  return (
    <section className="chart">
      <div className="chart-head">
        <h2>{title}</h2>
        <p><span>{formatDay(current.day, language, 'day')}</span> <b>{formatMoney(current.amount, language)}</b></p>
      </div>
      <div
        className={week ? 'bars week' : 'bars'}
        role="slider"
        tabIndex={0}
        aria-label={`${title}. ${t.chartHint}`}
        aria-valuemin={1}
        aria-valuemax={days.length}
        aria-valuenow={days.indexOf(current) + 1}
        aria-valuetext={`${formatDay(current.day, language, 'day')}, ${formatMoney(current.amount, language)}`}
        onPointerDown={pick}
        onPointerMove={(e) => e.buttons && pick(e)}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1) }}
      >
        {days.map((d) => (
          <span key={d.day} className={d === current ? 'bar on' : 'bar'}>
            <i style={{ transform: `scaleY(${d.amount / top})` }} />
          </span>
        ))}
      </div>
      <div className={week ? 'ticks week' : 'ticks'} aria-hidden="true">
        {week
          ? days.map((d) => <span key={d.day} className={d === current ? 'on' : ''}>{weekdayLetter(d.day, language)}</span>)
          : [1, 10, 20, days.length].map((n) => <span key={n}>{formatNumber(n, language)}</span>)}
      </div>
    </section>
  )
}
