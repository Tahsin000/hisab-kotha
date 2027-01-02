import { Mic, NotebookText, Settings, WalletMinimal } from 'lucide-react'
import { useState } from 'react'
import emptyAnimation from '../animations/empty.json'
import { useBook } from '../book'
import { addDays, formatDay } from '../domain/dates'
import { khataSummaries } from '../domain/khata'
import { accountBalances, spentBetween, totalBalance } from '../domain/ledger'
import { formatMoney } from '../domain/money'
import { firstDay, monthOf, spendingByDay } from '../domain/reports'
import type { Go } from '../route'
import { Bars } from '../ui/Bars'
import { EntryRow } from '../ui/EntryRow'
import { KhataRow } from '../ui/KhataRow'
import { KhataSheet } from '../ui/KhataSheet'
import { useNames, useText } from '../ui/language'
import { Lottie } from '../ui/Lottie'
import { TopBar } from '../ui/TopBar'

export function Home({ go }: { go: Go }) {
  const { t, language } = useText()
  const { book, today } = useBook()
  const { entries, khatas, opening, settings } = book
  const names = useNames()
  const balances = accountBalances(opening, entries)
  const week = spendingByDay(entries, addDays(today, -6), today)
  const recent = entries.slice(0, 5)
  const inUse = khataSummaries(khatas, entries).filter((s) => !s.khata.closed).slice(0, 2)
  const [naming, setNaming] = useState(false)

  return (
    <>
      <TopBar title={formatDay(today, language)}>
        <button className="icon-button end" aria-label={t.settings} onClick={() => go({ name: 'settings' })}>
          <Settings size={20} strokeWidth={1.75} />
        </button>
      </TopBar>
      <main className="page">
        <section className="cover">
          <h2>{t.totalBalance}</h2>
          <p className="total">{formatMoney(totalBalance(balances), language)}</p>
          <dl>
            {book.accounts.filter((a) => !a.hidden || balances[a.id]).map((a) => (
              <div key={a.id}>
                <dt>{names.account(a.id)}</dt>
                <dd className="amount">{formatMoney(balances[a.id] ?? 0, language)}</dd>
              </div>
            ))}
          </dl>
        </section>

        {!settings.openingDone && (
          <button className="setup" onClick={() => go({ name: 'settings' })}>
            <WalletMinimal size={20} strokeWidth={1.75} />
            {t.setOpening}
          </button>
        )}

        <dl className="facts">
          <div>
            <dt>{t.spentToday}</dt>
            <dd>{formatMoney(spentBetween(entries, today, today), language)}</dd>
          </div>
          <div>
            <dt>{t.spentMonth}</dt>
            <dd>{formatMoney(spentBetween(entries, firstDay(monthOf(today)), today), language)}</dd>
          </div>
        </dl>

        <button className="button primary" onClick={() => go({ name: 'add' })}>
          <Mic size={20} strokeWidth={1.75} />
          {t.speakEntry}
        </button>

        {khatas.length > 0 && (
          <div className="section-head">
            <h2>{t.khatas}</h2>
            <button className="text-button" onClick={() => go({ name: 'khatas' })}>{t.seeAll}</button>
          </div>
        )}
        {inUse.length ? (
          <ul className="rows">
            {inUse.map((s) => <li key={s.khata.id}><button onClick={() => go({ name: 'khata', id: s.khata.id })}><KhataRow summary={s} /></button></li>)}
          </ul>
        ) : (
          <button className="setup" onClick={() => setNaming(true)}>
            <NotebookText size={20} strokeWidth={1.75} />
            {t.khataHint}
          </button>
        )}

        {week.some((d) => d.amount) && <Bars title={t.weekSpent} days={week} today={today} />}

        <div className="section-head">
          <h2>{t.recent}</h2>
          {recent.length > 0 && <button className="text-button" onClick={() => go({ name: 'entries' })}>{t.seeAll}</button>}
        </div>
        {recent.length ? (
          <ul className="rows">
            {recent.map((e) => <li key={e.id}><button onClick={() => go({ name: 'edit', id: e.id })}><EntryRow entry={e} today={today} /></button></li>)}
          </ul>
        ) : (
          <div className="empty">
            <Lottie data={emptyAnimation} className="empty-book" />
            <p>{t.noEntries}</p>
          </div>
        )}
      </main>
      {naming && <KhataSheet onClose={() => setNaming(false)} onSaved={(id) => go({ name: 'khata', id })} />}
    </>
  )
}
