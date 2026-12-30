import { useState } from 'react'
import { formatDay } from '../domain/dates'
import { amountToInput, parseAmount } from '../domain/money'
import { ACCOUNTS, CATEGORIES, ENTRY_TYPES, hasCategory, needsAccount, type Account, type Category, type EntryDraft, type EntryType } from '../domain/types'
import { useText } from './language'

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
  const [amountText, setAmountText] = useState(value.amount ? amountToInput(value.amount) : '')
  const set = (change: Partial<EntryDraft>) => onChange({ ...value, ...change })
  const problem = showProblem && !value.amount

  const typed = value.person.trim().toLowerCase()
  const names = people.filter((p) => p !== value.person && p.toLowerCase().includes(typed)).slice(0, 3)

  const setType = (type: EntryType) =>
    set({ type, account: needsAccount(type) ? (value.account ?? 'cash') : null, category: hasCategory(type) ? value.category : 'other' })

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
          <select className="input" value={value.type} onChange={(e) => setType(e.target.value as EntryType)}>
            {ENTRY_TYPES.map((x) => <option key={x} value={x}>{t.types[x]}</option>)}
          </select>
        </label>
        {hasCategory(value.type) && (
          <label className="field">
            <span>{t.category}</span>
            <select className="input" value={value.category} onChange={(e) => set({ category: e.target.value as Category })}>
              {CATEGORIES.map((x) => <option key={x} value={x}>{t.categories[x]}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="pair">
        {needsAccount(value.type) && (
          <label className="field">
            <span>{t.account}</span>
            <select className="input" value={value.account ?? 'cash'} onChange={(e) => set({ account: e.target.value as Account })}>
              {ACCOUNTS.map((x) => <option key={x} value={x}>{t.accounts[x]}</option>)}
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
      {names.length > 0 && (
        <div className="names">
          {names.map((name) => <button key={name} type="button" onClick={() => set({ person: name })}>{name}</button>)}
        </div>
      )}
    </>
  )
}
