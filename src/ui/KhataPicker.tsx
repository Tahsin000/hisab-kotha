import { useState } from 'react'
import { useBook } from '../book'
import { KhataSheet } from './KhataSheet'
import { useText } from './language'

const NEW = '+'

/** Offers open khatas, and the chosen one even when it is closed, so editing an old entry does not move it. */
export function KhataPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const { t } = useText()
  const { book } = useBook()
  const [naming, setNaming] = useState(false)
  return (
    <>
      <label className="field">
        <span>{t.khataPick}</span>
        <select className="input" value={value ?? ''} onChange={(e) => (e.target.value === NEW ? setNaming(true) : onChange(e.target.value || null))}>
          <option value="">{t.khataWithout}</option>
          {book.khatas.filter((k) => !k.closed || k.id === value).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          <option value={NEW}>{t.khataNew}</option>
        </select>
      </label>
      {naming && <KhataSheet onClose={() => setNaming(false)} onSaved={onChange} />}
    </>
  )
}
