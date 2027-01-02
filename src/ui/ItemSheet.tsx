import { useState } from 'react'
import { useBook } from '../book'
import { findInList } from '../domain/lists'
import { parseAmount } from '../domain/money'
import { nameKey, tidyName } from '../domain/names'
import { ENTRY_TYPES, type EntryType, type Lists } from '../domain/types'
import { useNames, useText } from './language'
import { Sheet } from './Sheet'

interface Props {
  list: keyof Lists
  /** The id to rename. Without one, the sheet adds a new item. */
  id?: string
  onClose: () => void
  onSaved?: (id: string, base?: EntryType) => void
  /** Offered while renaming, when the item may leave the list. */
  onRemove?: () => void
}

/** Adds or renames an account, a category or a type. Used in Settings and from the form. */
export function ItemSheet({ list, id, onClose, onSaved, onRemove }: Props) {
  const { t } = useText()
  const names = useNames()
  const { book, change } = useBook()
  const type = book.types.find((x) => x.id === id)
  const before = !id ? '' : list === 'types' ? type!.name : list === 'accounts' ? names.account(id) : names.category(id)
  const [name, setName] = useState(before)
  const [sum, setSum] = useState('')
  const [base, setBase] = useState<EntryType>('expense')
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)

  const same = findInList(list, book, t, name)
  const nameProblem = !nameKey(name) ? t.itemNameProblem : same && same.id !== id ? (same.hidden ? t.itemNameHidden : t.itemNameTaken) : ''
  const opening = sum.trim() ? parseAmount(sum) : 0
  const sumProblem = opening === null && !/^[0০]+$/.test(sum.trim())

  const save = async () => {
    setTried(true)
    if (nameProblem || sumProblem || saving) return
    const next = { id: id ?? crypto.randomUUID(), name: tidyName(name), hidden: false }
    // A built-in item with its own name back keeps following the app language.
    const builtIn: string | undefined = list === 'types' ? undefined : (t[list] as Record<string, string>)[next.id]
    setSaving(true)
    const done = await change((r) => {
      if (id) return r.updateItem(list, { ...next, name: next.name === builtIn ? null : next.name })
      if (list === 'types') return r.addType({ ...next, base })
      return list === 'accounts' ? r.addAccount(next, opening ?? 0) : r.addCategory(next)
    }, id ? t.itemSaved : t.itemAdded)
    if (!done) return setSaving(false)
    onSaved?.(next.id, base)
    onClose()
  }

  return (
    <Sheet title={id ? t.itemEdit : t.listAdd[list]} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void save() }}>
        <label className="field">
          <span>{t.itemName}</span>
          <input className="input" autoFocus={!id} autoComplete="off" maxLength={40} placeholder={t.listExample[list]} value={name} aria-invalid={(tried && !!nameProblem) || undefined} onChange={(e) => setName(e.target.value)} />
        </label>
        {tried && nameProblem && <p className="note problem" role="alert">{nameProblem}</p>}
        {!id && list === 'accounts' && (
          <label className="field">
            <span>{t.itemSum}</span>
            <input className="input amount-input" inputMode="decimal" autoComplete="off" value={sum} aria-invalid={(tried && sumProblem) || undefined} onChange={(e) => setSum(e.target.value)} />
          </label>
        )}
        {tried && sumProblem && <p className="note problem" role="alert">{t.openingProblem}</p>}
        {!id && list === 'types' && (
          <>
            <label className="field">
              <span>{t.itemBase}</span>
              <select className="input" value={base} onChange={(e) => setBase(e.target.value as EntryType)}>
                {ENTRY_TYPES.map((x) => <option key={x} value={x}>{t.types[x]}</option>)}
              </select>
            </label>
            <p className="note">{t.itemBaseNote}</p>
          </>
        )}
        {type && <p className="note">{t.worksLike(t.types[type.base])}</p>}
        <div className="choices"><button className="button primary" disabled={saving}>{t.saveShort}</button></div>
        {onRemove && (
          <div className="choices">
            <button type="button" className="button quiet" onClick={onRemove}>{t.itemRemove}</button>
            <p className="note">{t.itemRemoveNote}</p>
          </div>
        )}
      </form>
    </Sheet>
  )
}
