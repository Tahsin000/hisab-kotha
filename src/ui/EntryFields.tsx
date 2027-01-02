import { useState, type ChangeEvent } from 'react'
import { useBook } from '../book'
import { formatDay } from '../domain/dates'
import { amountToInput, parseAmount } from '../domain/money'
import { defaultAccount } from '../domain/lists'
import { ENTRY_TYPES, hasCategory, needsAccount, type Choice, type EntryDraft, type EntryType, type Lists } from '../domain/types'
import { ItemSheet } from './ItemSheet'
import { useNames, useText } from './language'

const ADD = '+'

interface Props<T extends EntryDraft> {
  value: T
  today: string
  onChange: (value: T) => void
  showProblem?: boolean
  /** Names already in the book, offered while typing so one person is not saved under two spellings. */
  people?: string[]
}

/** An amount of 0 means the field does not hold a usable number yet. */
export function EntryFields<T extends EntryDraft>({ value, today, onChange, showProblem, people = [] }: Props<T>) {
  const { t, language } = useText()
  const names = useNames()
  const { book } = useBook()
  const [adding, setAdding] = useState<keyof Lists | null>(null)
  const [amountText, setAmountText] = useState(value.amount ? amountToInput(value.amount) : '')
  const set = (change: Partial<EntryDraft>) => onChange({ ...value, ...change })
  const problem = showProblem && !value.amount

  const typed = value.person.trim().toLowerCase()
  const suggested = people.filter((p) => p !== value.person && p.toLowerCase().includes(typed)).slice(0, 3)

  const setType = (type: EntryType, typeId: string | null) =>
    set({ type, typeId, account: needsAccount(type) ? (value.account ?? defaultAccount(book)) : null, category: hasCategory(type) ? value.category : 'other' })
  const chooseType = (id: string) => {
    const own = book.types.find((x) => x.id === id)
    setType(own?.base ?? (id as EntryType), own?.id ?? null)
  }
  /** What is in the list, and the chosen one even when it was taken off. */
  const offered = <C extends Choice>(items: C[], chosen: string | null) => items.filter((x) => !x.hidden || x.id === chosen)
  const choose = (list: keyof Lists, use: (id: string) => void) => (e: ChangeEvent<HTMLSelectElement>) => (e.target.value === ADD ? setAdding(list) : use(e.target.value))

  return (
    <>
      <label className="field">
        <span>{t.amount}</span>
        <input
          className="input amount-input"
          inputMode="decimal"
          autoComplete="off"
          value={amountText}
          aria-invalid={problem || undefined}
          onChange={(e) => {
            setAmountText(e.target.value)
            set({ amount: parseAmount(e.target.value) ?? 0 })
          }}
        />
        {problem && <p className="note problem">{t.amountProblem}</p>}
      </label>
      <label className="field">
        <span>{t.description}</span>
        <input className="input" value={value.description} onChange={(e) => set({ description: e.target.value })} />
      </label>
      <div className="pair">
        <label className="field">
          <span>{t.type}</span>
          <select className="input" value={value.typeId ?? value.type} onChange={choose('types', chooseType)}>
            {ENTRY_TYPES.map((x) => <option key={x} value={x}>{t.types[x]}</option>)}
            {offered(book.types, value.typeId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            <option value={ADD}>{t.listAdd.types}</option>
          </select>
        </label>
        {hasCategory(value.type) && (
          <label className="field">
            <span>{t.category}</span>
            <select className="input" value={value.category} onChange={choose('categories', (category) => set({ category }))}>
              {offered(book.categories, value.category).map((x) => <option key={x.id} value={x.id}>{names.category(x.id)}</option>)}
              <option value={ADD}>{t.listAdd.categories}</option>
            </select>
          </label>
        )}
      </div>
      <div className="pair">
        {needsAccount(value.type) && (
          <label className="field">
            <span>{t.account}</span>
            <select className="input" value={value.account ?? defaultAccount(book)} onChange={choose('accounts', (account) => set({ account }))}>
              {offered(book.accounts, value.account).map((x) => <option key={x.id} value={x.id}>{names.account(x.id)}</option>)}
              <option value={ADD}>{t.listAdd.accounts}</option>
            </select>
          </label>
        )}
        <label className="field">
          <span>{t.date}</span>
          {/* The native picker formats dates in the phone's language, so our own text sits on top of it. */}
          <span className="input date-input">
            {formatDay(value.date, language, 'short')}
            <input
              type="date"
              max={today}
              required
              value={value.date}
              onClick={(e) => e.currentTarget.showPicker?.()}
              onChange={(e) => e.target.value && set({ date: e.target.value })}
            />
          </span>
        </label>
      </div>
      <label className="field">
        <span>{t.person}</span>
        <input className="input" placeholder={t.personOptional} value={value.person} onChange={(e) => set({ person: e.target.value })} />
      </label>
      {suggested.length > 0 && (
        <div className="names">
          {suggested.map((name) => <button key={name} type="button" onClick={() => set({ person: name })}>{name}</button>)}
        </div>
      )}
      {adding && (
        <ItemSheet
          list={adding}
          onClose={() => setAdding(null)}
          onSaved={(id, base) => (adding === 'types' ? setType(base!, id) : set(adding === 'accounts' ? { account: id } : { category: id }))}
        />
      )}
    </>
  )
}
