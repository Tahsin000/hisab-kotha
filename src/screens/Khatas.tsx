import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useBook } from '../book'
import { khataSummaries, type KhataSummary } from '../domain/khata'
import type { Go } from '../route'
import { KhataRow } from '../ui/KhataRow'
import { KhataSheet } from '../ui/KhataSheet'
import { useText } from '../ui/language'
import { TopBar } from '../ui/TopBar'

export function Khatas({ go, onBack }: { go: Go; onBack: () => void }) {
  const { t } = useText()
  const { book } = useBook()
  const [naming, setNaming] = useState(false)
  const all = khataSummaries(book.khatas, book.entries)
  const open = all.filter((s) => !s.khata.closed)
  const closed = all.filter((s) => s.khata.closed)
  const list = (rows: KhataSummary[]) => (
    <ul className="rows">
      {rows.map((s) => <li key={s.khata.id}><button onClick={() => go({ name: 'khata', id: s.khata.id })}><KhataRow summary={s} /></button></li>)}
    </ul>
  )

  return (
    <>
      <TopBar title={t.khatas} onBack={onBack} />
      <main className="page">
        {open.length > 0 && list(open)}
        {!all.length && <p className="empty">{t.khataNone}</p>}
        {closed.length > 0 && (
          <>
            <div className="section-head"><h2>{t.khatasClosed}</h2></div>
            {list(closed)}
          </>
        )}
      </main>
      <div className="savebar">
        <button className="button primary" onClick={() => setNaming(true)}><Plus size={20} strokeWidth={1.75} />{t.khataNew}</button>
      </div>
      {naming && <KhataSheet onClose={() => setNaming(false)} onSaved={(id) => go({ name: 'khata', id })} />}
    </>
  )
}
