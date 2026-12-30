import { useBook } from '../book'
import { personBalances, settle } from '../domain/ledger'
import { formatMoney } from '../domain/money'
import type { EntryType } from '../domain/types'
import type { Go } from '../route'
import { EntryRow } from '../ui/EntryRow'
import { useText } from '../ui/language'
import { TopBar } from '../ui/TopBar'

export function Person({ person, go, onBack }: { person: string; go: Go; onBack: () => void }) {
  const { t, language } = useText()
  const { book, today } = useBook()
  const entries = book.entries.filter((e) => e.person === person)
  const raw = personBalances(entries)[0] ?? { person, youOwe: 0, owedToYou: 0 }
  const { youOwe, owedToYou } = settle(raw)

  // Shop credit and loans are paid with different entry types, so follow whichever is still open.
  const total = (type: EntryType) => entries.reduce((sum, e) => (e.type === type ? sum + e.amount : sum), 0)
  const creditOpen = total('credit_purchase') > total('credit_payment')
  const record = (type: EntryType, amount: number) => go({ name: 'add', draft: { type, person, amount } })

  return (
    <>
      <TopBar title={person} onBack={onBack} />
      <main className="page">
        <dl className="facts">
          <div><dt>{t.youOwe}</dt><dd className={youOwe ? 'owed' : ''}>{formatMoney(youOwe, language)}</dd></div>
          <div><dt>{t.owedToYou}</dt><dd>{formatMoney(owedToYou, language)}</dd></div>
        </dl>
        <div className="pair">
          <button className="button quiet" disabled={raw.youOwe <= 0} onClick={() => record(creditOpen ? 'credit_payment' : 'borrow_repay', raw.youOwe)}>{t.recordPayment}</button>
          <button className="button quiet" disabled={raw.owedToYou <= 0} onClick={() => record('lend_collect', raw.owedToYou)}>{t.recordCollection}</button>
        </div>
        <div className="section-head"><h2>{t.tabEntries}</h2></div>
        <ul className="rows">
          {entries.map((e) => <li key={e.id}><button onClick={() => go({ name: 'edit', id: e.id })}><EntryRow entry={{ ...e, person: '' }} today={today} /></button></li>)}
        </ul>
      </main>
    </>
  )
}
