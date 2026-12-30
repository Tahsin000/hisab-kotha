import { ChevronRight } from 'lucide-react'
import { useBook } from '../book'
import { personBalances, settle } from '../domain/ledger'
import { formatMoney } from '../domain/money'
import type { Go } from '../route'
import { useText } from '../ui/language'
import { TopBar } from '../ui/TopBar'

export function People({ go }: { go: Go }) {
  const { t, language } = useText()
  const { book } = useBook()
  const rows = personBalances(book.entries).map(settle).sort((a, b) => b.youOwe + b.owedToYou - a.youOwe - a.owedToYou)
  const sum = (key: 'youOwe' | 'owedToYou') => rows.reduce((total, r) => total + r[key], 0)

  return (
    <>
      <TopBar title={t.tabPeople} />
      <main className="page">
        <dl className="facts">
          <div><dt>{t.youOwe}</dt><dd className={sum('youOwe') ? 'owed' : ''}>{formatMoney(sum('youOwe'), language)}</dd></div>
          <div><dt>{t.owedToYou}</dt><dd>{formatMoney(sum('owedToYou'), language)}</dd></div>
        </dl>
        {rows.length ? (
          <ul className="rows">
            {rows.map((r) => (
              <li key={r.person}>
                <button onClick={() => go({ name: 'person', person: r.person })}>
                  <span className="row person">
                    <span className="row-text name">{r.person}</span>
                    <span className="sides">
                      {r.youOwe > 0 && <span><span className="detail">{t.youOwe}</span><span className="amount owed">{formatMoney(r.youOwe, language)}</span></span>}
                      {r.owedToYou > 0 && <span><span className="detail">{t.owedToYou}</span><span className="amount">{formatMoney(r.owedToYou, language)}</span></span>}
                      {!r.youOwe && !r.owedToYou && <span className="detail">{t.settled}</span>}
                    </span>
                    <ChevronRight size={20} strokeWidth={1.75} className="row-icon" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">{t.noPeople}</p>
        )}
      </main>
    </>
  )
}
