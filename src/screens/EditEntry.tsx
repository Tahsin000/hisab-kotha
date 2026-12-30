import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useBook } from '../book'
import { EntryFields } from '../ui/EntryFields'
import { useText } from '../ui/language'
import { Sheet } from '../ui/Sheet'
import { TopBar } from '../ui/TopBar'

export function EditEntry({ id, onBack }: { id: string; onBack: () => void }) {
  const { t } = useText()
  const { book, today, people, change } = useBook()
  const [entry, setEntry] = useState(() => book.entries.find((e) => e.id === id)!)
  const [tried, setTried] = useState(false)
  const [asking, setAsking] = useState(false)

  const save = async () => {
    setTried(true)
    if (!entry.amount) return
    const tidy = { ...entry, description: entry.description.trim(), person: entry.person.trim() }
    if (await change((r) => r.saveEntries([tidy]), t.saved)) onBack()
  }
  const remove = async () => {
    setAsking(false)
    if (await change((r) => r.deleteEntry(id), t.deleted)) onBack()
  }

  return (
    <>
      <TopBar title={t.editEntry} onBack={onBack}>
        <button className="icon-button end owed" aria-label={t.deleteEntry} onClick={() => setAsking(true)}><Trash2 size={20} strokeWidth={1.75} /></button>
      </TopBar>
      <main className="page">
        <EntryFields value={entry} today={today} people={people} onChange={setEntry} showProblem={tried} />
      </main>
      <div className="savebar"><button className="button primary" onClick={save}>{t.saveChanges}</button></div>
      {asking && (
        <Sheet title={t.deleteQuestion} onClose={() => setAsking(false)}>
          <p className="note">{t.deleteNote}</p>
          <div className="pair choices">
            <button className="button quiet" onClick={() => setAsking(false)}>{t.cancel}</button>
            <button className="button danger" onClick={remove}>{t.deleteEntry}</button>
          </div>
        </Sheet>
      )}
    </>
  )
}
