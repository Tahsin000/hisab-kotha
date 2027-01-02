import { useState } from 'react'
import { useBook } from '../book'
import { findByName } from '../domain/khata'
import { nameKey, tidyName } from '../domain/names'
import { amountToInput, parseAmount } from '../domain/money'
import type { Khata } from '../domain/types'
import { useText } from './language'
import { Sheet } from './Sheet'

interface Props {
  /** The khata to change. Without one, the sheet opens a new khata. */
  khata?: Khata
  onClose: () => void
  onSaved?: (id: string) => void
}

export function KhataSheet({ khata, onClose, onSaved }: Props) {
  const { t } = useText()
  const { book, change } = useBook()
  const [name, setName] = useState(khata?.name ?? '')
  const [budgetText, setBudgetText] = useState(khata?.budget ? amountToInput(khata.budget) : '')
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)

  const same = findByName(book.khatas, name)
  const nameProblem = !nameKey(name) ? t.khataNameProblem : same && same.id !== khata?.id ? t.khataNameTaken : ''
  const budget = budgetText.trim() ? parseAmount(budgetText) : null
  const budgetProblem = budgetText.trim() !== '' && budget === null

  const save = async () => {
    setTried(true)
    if (nameProblem || budgetProblem || saving) return
    const next: Khata = { ...(khata ?? { id: crypto.randomUUID(), closed: false, createdAt: new Date().toISOString() }), name: tidyName(name), budget }
    setSaving(true)
    if (await change((r) => (khata ? r.updateKhata(next) : r.addKhata(next)), khata ? t.khataSaved : t.khataOpened)) {
      onClose()
      onSaved?.(next.id)
    } else setSaving(false)
  }

  return (
    <Sheet title={khata ? t.khataEdit : t.khataNew} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void save() }}>
        <label className="field">
          <span>{t.khataName}</span>
          <input className="input" autoFocus={!khata} autoComplete="off" maxLength={60} placeholder={t.khataExample} value={name} aria-invalid={(tried && !!nameProblem) || undefined} onChange={(e) => setName(e.target.value)} />
        </label>
        {tried && nameProblem && <p className="note problem" role="alert">{nameProblem}</p>}
        <label className="field">
          <span>{t.khataBudget}</span>
          <input className="input amount-input" inputMode="decimal" autoComplete="off" value={budgetText} aria-invalid={(tried && budgetProblem) || undefined} onChange={(e) => setBudgetText(e.target.value)} />
        </label>
        {tried && budgetProblem && <p className="note problem" role="alert">{t.amountProblem}</p>}
        {!khata && <p className="note">{t.khataNote}</p>}
        <div className="choices"><button className="button primary" disabled={saving}>{khata ? t.saveShort : t.khataOpen}</button></div>
      </form>
    </Sheet>
  )
}
