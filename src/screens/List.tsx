import { PencilLine, Plus, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { useBook } from '../book'
import { accountBalances } from '../domain/ledger'
import { isUsed } from '../domain/lists'
import { formatMoney } from '../domain/money'
import { ACCOUNTS, CATEGORIES, ENTRY_TYPES, type Choice, type CustomType, type Lists } from '../domain/types'
import { ItemSheet } from '../ui/ItemSheet'
import { useNames, useText } from '../ui/language'
import { TopBar } from '../ui/TopBar'

const BUILT_IN: readonly string[] = [...ACCOUNTS, ...CATEGORIES]

/** One of the person's lists: accounts, categories or types. */
export function ListPage({ list, onBack }: { list: keyof Lists; onBack: () => void }) {
  const { t, language } = useText()
  const names = useNames()
  const { book, change } = useBook()
  const [sheet, setSheet] = useState<{ id?: string } | null>(null)
  const items: (Choice | CustomType)[] = book[list]
  const shown = items.filter((x) => !x.hidden)
  const hidden = items.filter((x) => x.hidden)
  const balances = accountBalances(book.opening, book.entries)
  const nameOf = (x: Choice | CustomType) => ('base' in x ? x.name : list === 'accounts' ? names.account(x.id) : names.category(x.id))
  // One account must stay, and "other" is where an entry goes when nothing else fits.
  const mayGo = (id: string) => (list === 'accounts' ? shown.length > 1 : id !== 'other')

  const remove = (id: string) => {
    const item = items.find((x) => x.id === id)!
    setSheet(null)
    void change(
      (r) => (BUILT_IN.includes(id) || isUsed(list, id, book.entries, book.budgets, book.opening) ? r.updateItem(list, { ...item, hidden: true }) : r.deleteItem(list, id)),
      t.itemRemoved,
    )
  }

  return (
    <>
      <TopBar title={t.lists[list]} onBack={onBack} />
      <main className="page">
        <p className="note flush list-note">{t.listNote[list]}</p>
        {shown.length > 0 && (
          <ul className="rows links">
            {shown.map((x) => (
              <li key={x.id}>
                <button onClick={() => setSheet({ id: x.id })}>
                  <span>
                    <span className="name">{nameOf(x)}</span>
                    {'base' in x && <span className="detail">{t.worksLike(t.types[x.base])}</span>}
                    {list === 'accounts' && <span className="detail">{formatMoney(balances[x.id] ?? 0, language)}</span>}
                  </span>
                  <PencilLine size={20} strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {list === 'types' && (
          <ul className="rows built-in">
            {ENTRY_TYPES.map((x) => <li key={x}><span className="row"><span className="row-text name">{t.types[x]}</span></span></li>)}
          </ul>
        )}
        {hidden.length > 0 && (
          <>
            <div className="section-head"><h2>{t.itemsRemoved}</h2></div>
            <ul className="rows links">
              {hidden.map((x) => (
                <li key={x.id}>
                  <button onClick={() => void change((r) => r.updateItem(list, { ...x, hidden: false }), t.itemReturned)}>
                    <span className="name">{nameOf(x)}</span>
                    <span className="where">{t.itemReturn}<Undo2 size={20} strokeWidth={1.75} /></span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
      <div className="savebar">
        <button className="button primary" onClick={() => setSheet({})}><Plus size={20} strokeWidth={1.75} />{t.listAdd[list]}</button>
      </div>
      {sheet && <ItemSheet list={list} id={sheet.id} onClose={() => setSheet(null)} onRemove={sheet.id && mayGo(sheet.id) ? () => remove(sheet.id!) : undefined} />}
    </>
  )
}
