import { Archive, ArchiveRestore, Ellipsis, ListChecks, PencilLine, Plus, Share2, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useBook } from '../book'
import { khataSummaries } from '../domain/khata'
import { formatMoney } from '../domain/money'
import { spendingByAccount, spendingByCategory } from '../domain/reports'
import { forFriends } from '../domain/share'
import type { Go } from '../route'
import { DayList } from '../ui/DayList'
import { categoryIcon } from '../ui/icons'
import { KhataSheet } from '../ui/KhataSheet'
import { useNames, useText } from '../ui/language'
import { Meter } from '../ui/Meter'
import { PaidFrom } from '../ui/PaidFrom'
import { PickTools, PickTop, usePicking } from '../ui/Picking'
import { ShareSheet } from '../ui/ShareSheet'
import { Sheet } from '../ui/Sheet'
import { TopBar } from '../ui/TopBar'

export function KhataPage({ id, go, onBack }: { id: string; go: Go; onBack: () => void }) {
  const { t, language } = useText()
  const { book, change } = useBook()
  const [sheet, setSheet] = useState<'menu' | 'edit' | 'share' | 'delete' | null>(null)
  const khata = book.khatas.find((k) => k.id === id)
  const entries = useMemo(() => book.entries.filter((e) => e.khataId === id), [book.entries, id])
  const names = useNames()
  const picking = usePicking(entries)
  // After a delete this screen is drawn once more before it closes.
  if (!khata) return null

  const { spent, received } = khataSummaries([khata], entries)[0]!
  const money = (paisa: number) => formatMoney(paisa, language)
  const { budget, closed } = khata
  const over = budget !== null && spent > budget
  const categories = spendingByCategory(entries)
  const top = categories[0]?.amount ?? 1
  const friendly = forFriends(entries)

  const setClosed = (next: boolean) => {
    setSheet(null)
    void change((r) => r.updateKhata({ ...khata, closed: next }), next ? t.khataClosed : t.khataReopened)
  }
  const remove = async () => {
    setSheet(null)
    if (await change((r) => r.deleteKhata(id), t.khataDeleted)) onBack()
  }

  return (
    <>
      {picking.on ? <PickTop picking={picking} /> : <TopBar title={khata.name} onBack={onBack}>
        {friendly.length > 0 && <button className="icon-button" aria-label={t.share} onClick={() => setSheet('share')}><Share2 size={20} strokeWidth={1.75} /></button>}
        <button className="icon-button end" aria-label={t.khataEdit} onClick={() => setSheet('menu')}><Ellipsis size={20} strokeWidth={1.75} /></button>
      </TopBar>}
      <main className="page">
        {closed && <p className="note flush">{t.khataClosedNote}</p>}
        <dl className="facts khata-facts">
          <div><dt>{t.spent}</dt><dd>{money(spent)}</dd></div>
          {budget !== null && <div><dt>{t.budget}</dt><dd>{money(budget)}</dd></div>}
        </dl>
        {budget !== null && (
          <div className="khata-budget">
            <Meter amount={spent} budget={budget} top={Math.max(spent, budget)} />
            <p className={over ? 'detail owed' : 'detail'}>{over ? t.budgetOver(money(spent - budget)) : t.budgetLeft(money(budget - spent))}</p>
          </div>
        )}
        {received > 0 && (
          <dl className="facts khata-facts">
            <div><dt>{t.types.income}</dt><dd>{money(received)}</dd></div>
          </dl>
        )}

        {categories.length > 1 && (
          <>
            <div className="section-head"><h2>{t.byCategory}</h2></div>
            <ul className="rows">
              {categories.map(({ category, amount }) => {
                const Icon = categoryIcon(category)
                return (
                  <li key={category}>
                    <span className="row">
                      <Icon size={20} strokeWidth={1.75} className="row-icon" />
                      <span className="row-text">
                        <span className="name">{names.category(category)}</span>
                        <Meter amount={amount} top={top} />
                      </span>
                      <span className="amount">{money(amount)}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        )}

        <PaidFrom parts={spendingByAccount(entries)} />

        {entries.length ? <DayList entries={entries} go={go} showKhata={false} picking={picking} /> : <p className="empty">{t.khataEmpty}</p>}
      </main>
      <div className="savebar">
        {closed ? (
          <button className="button quiet" onClick={() => setClosed(false)}><ArchiveRestore size={20} strokeWidth={1.75} />{t.khataReopen}</button>
        ) : (
          <button className="button primary" onClick={() => go({ name: 'add', khataId: id })}><Plus size={20} strokeWidth={1.75} />{t.khataAdd}</button>
        )}
      </div>

      <PickTools picking={picking} title={khata.name} />
      {sheet === 'share' && <ShareSheet title={khata.name} entries={friendly} note={friendly.length < entries.length ? t.khataPrivate : undefined} onClose={() => setSheet(null)} />}
      {sheet === 'menu' && (
        <Sheet title={khata.name} onClose={() => setSheet(null)}>
          <ul className="rows links">
            {entries.length > 0 && <li><button onClick={() => { setSheet(null); picking.start() }}><span className="name">{t.pickMany}</span><ListChecks size={20} strokeWidth={1.75} /></button></li>}
            <li><button onClick={() => setSheet('edit')}><span className="name">{t.khataEdit}</span><PencilLine size={20} strokeWidth={1.75} /></button></li>
            <li>
              <button onClick={() => setClosed(!closed)}>
                <span className="name">{closed ? t.khataReopen : t.khataClose}</span>
                {closed ? <ArchiveRestore size={20} strokeWidth={1.75} /> : <Archive size={20} strokeWidth={1.75} />}
              </button>
            </li>
            <li><button className="owed" onClick={() => setSheet('delete')}><span className="name owed">{t.khataDelete}</span><Trash2 size={20} strokeWidth={1.75} /></button></li>
          </ul>
        </Sheet>
      )}
      {sheet === 'edit' && <KhataSheet khata={khata} onClose={() => setSheet(null)} />}
      {sheet === 'delete' && (
        <Sheet title={t.khataDeleteQuestion(khata.name)} onClose={() => setSheet(null)}>
          <p className="note">{t.khataDeleteNote}</p>
          <div className="pair choices">
            <button className="button quiet" onClick={() => setSheet(null)}>{t.cancel}</button>
            <button className="button danger" onClick={remove}>{t.deleteEntry}</button>
          </div>
        </Sheet>
      )}
    </>
  )
}
