import { Mic, Settings, WalletMinimal } from 'lucide-react'
import emptyAnimation from '../animations/empty.json'
import { useBook } from '../book'
import { addDays, formatDay } from '../domain/dates'
import { accountBalances, spentBetween, totalBalance } from '../domain/ledger'
import { formatMoney } from '../domain/money'
import { firstDay, monthOf, spendingByDay } from '../domain/reports'
import { ACCOUNTS } from '../domain/types'
import type { Go } from '../route'
import { Bars } from '../ui/Bars'
import { EntryRow } from '../ui/EntryRow'
import { useText } from '../ui/language'
import { Lottie } from '../ui/Lottie'
import { TopBar } from '../ui/TopBar'

export function Home({ go }: { go: Go }) {
  const { t, language } = useText()
  const { book, today } = useBook()
  const { entries, opening, settings } = book
  const balances = accountBalances(opening, entries)
  const week = spendingByDay(entries, addDays(today, -6), today)
  const recent = entries.slice(0, 5)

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
            {ACCOUNTS.map((a) => (
              <div key={a}>
                <dt>{t.accounts[a]}</dt>
                <dd className="amount">{formatMoney(balances[a], language)}</dd>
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
    </>
  )
}
