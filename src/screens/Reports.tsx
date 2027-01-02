import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useBook } from '../book'
import { formatMonth } from '../domain/dates'
import { spentBetween } from '../domain/ledger'
import { amountToInput, formatMoney, parseAmount } from '../domain/money'
import { between, firstDay, incomeBetween, lastDay, monthOf, shiftMonth, spendingByAccount, spendingByCategory, spendingByDay, spendingByKhata } from '../domain/reports'
import type { Category } from '../domain/types'
import type { Go } from '../route'
import { Bars } from '../ui/Bars'
import { categoryIcon } from '../ui/icons'
import { useNames, useText } from '../ui/language'
import { Meter } from '../ui/Meter'
import { Sheet } from '../ui/Sheet'
import { PaidFrom } from '../ui/PaidFrom'
import { TopBar } from '../ui/TopBar'

export function Reports({ go }: { go: Go }) {
  const { t, language } = useText()
  const names = useNames()
  const { book: { entries, budgets, categories, khatas }, today, change } = useBook()
  const thisMonth = monthOf(today)
  const [month, setMonth] = useState(thisMonth)
  const [editing, setEditing] = useState<Category | null>(null)
  const from = firstDay(month)
  const to = lastDay(month)
  const before = shiftMonth(month, -1)
  const spent = spentBetween(entries, from, to)
  const spentBefore = spentBetween(entries, firstDay(before), lastDay(before))
  const totals = spendingByCategory(entries, from, to)
  // Categories with a budget stay visible even before anything is spent.
  const rows = [...totals, ...categories.map((c) => c.id).filter((c) => budgets[c] && !totals.some((x) => x.category === c)).map((category) => ({ category, amount: 0 }))]
  const top = Math.max(...rows.map((r) => Math.max(r.amount, budgets[r.category] ?? 0)), 1)
  const inMonth = between(entries, from, to)
  const byKhata = spendingByKhata(inMonth)
  const money = (paisa: number) => formatMoney(paisa, language)

  return (
    <>
      <TopBar title={t.tabReports} />
      <main className="page">
        <div className="month">
          <button className="icon-button" aria-label={t.previousMonth} onClick={() => setMonth(before)}><ChevronLeft size={20} strokeWidth={1.75} /></button>
          <h2>{formatMonth(month, language)}</h2>
          <button className="icon-button" aria-label={t.nextMonth} disabled={month >= thisMonth} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={20} strokeWidth={1.75} /></button>
        </div>
        <dl className="facts">
          <div><dt>{t.spent}</dt><dd>{money(spent)}</dd></div>
          <div><dt>{t.income}</dt><dd>{money(incomeBetween(entries, from, to))}</dd></div>
        </dl>
        {spentBefore > 0 && <p className="note flush">{t.lastMonthSpent(money(spentBefore))}</p>}

        {spent > 0 && <Bars key={month} title={t.byDay} days={spendingByDay(entries, from, to)} today={today} />}

        <div className="section-head"><h2>{t.byCategory}</h2></div>
        {rows.length ? (
          <>
            <p className="note flush">{t.budgetHint}</p>
            <ul className="rows">
              {rows.map(({ category, amount }) => {
                const Icon = categoryIcon(category)
                const budget = budgets[category]
                const over = budget !== undefined && amount > budget
                return (
                  <li key={category}>
                    <button onClick={() => setEditing(category)}>
                      <span className="row">
                        <Icon size={20} strokeWidth={1.75} className="row-icon" />
                        <span className="row-text">
                          <span className="name">{names.category(category)}</span>
                          <Meter amount={amount} budget={budget} top={top} />
                          {budget && <span className={over ? 'detail owed' : 'detail'}>{over ? t.budgetOver(money(amount - budget)) : t.budgetLeft(money(budget - amount))}</span>}
                        </span>
                        <span className="amount">{money(amount)}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <p className="empty">{t.noSpending}</p>
        )}

        <PaidFrom parts={spendingByAccount(inMonth)} />
        {byKhata.some((x) => x.khataId) && (
          <>
            <div className="section-head"><h2>{t.byKhata}</h2></div>
            <ul className="rows">
              {byKhata.map(({ khataId, amount }) => {
                const line = <span className="row"><span className="row-text name">{khatas.find((k) => k.id === khataId)?.name ?? t.khataWithout}</span><span className="amount">{money(amount)}</span></span>
                return <li key={khataId ?? ''}>{khataId ? <button onClick={() => go({ name: 'khata', id: khataId })}>{line}</button> : line}</li>
              })}
            </ul>
          </>
        )}
      </main>
      {editing && (
        <BudgetSheet
          category={editing}
          current={budgets[editing]}
          onClose={() => setEditing(null)}
          onSave={(amount) => { setEditing(null); void change((r) => r.saveBudget(editing, amount), t.budgetSaved) }}
        />
      )}
    </>
  )
}

function BudgetSheet({ category, current, onClose, onSave }: { category: Category; current?: number; onClose: () => void; onSave: (amount: number | null) => void }) {
  const { t } = useText()
  const names = useNames()
  const [text, setText] = useState(current ? amountToInput(current) : '')
  const [tried, setTried] = useState(false)
  const amount = parseAmount(text)
  return (
    <Sheet title={t.budgetFor(names.category(category))} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); setTried(true); if (amount) onSave(amount) }}>
        <label className="field">
          <span>{t.amount}</span>
          <input className="input amount-input" inputMode="decimal" autoFocus value={text} aria-invalid={(tried && !amount) || undefined} onChange={(e) => setText(e.target.value)} />
        </label>
        {tried && !amount && <p className="note problem">{t.amountProblem}</p>}
        <div className={current ? 'pair choices' : 'choices'}>
          {current && <button type="button" className="button quiet" onClick={() => onSave(null)}>{t.budgetClear}</button>}
          <button className="button primary">{t.saveShort}</button>
        </div>
      </form>
    </Sheet>
  )
}
