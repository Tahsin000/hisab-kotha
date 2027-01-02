import { Circle, CircleCheck } from 'lucide-react'
import { useBook } from '../book'
import { addDays, formatDay } from '../domain/dates'
import { ACCOUNT_EFFECT } from '../domain/ledger'
import { formatMoney } from '../domain/money'
import { hasCategory, type EntryDraft } from '../domain/types'
import { iconFor } from './icons'
import { useNames, useText } from './language'

interface Props {
  entry: EntryDraft
  today: string
  /** Shows the type as well as the category, so a guess can be checked before saving. */
  review?: boolean
  /** Left out when the list already has a heading for each day. */
  showDate?: boolean
  /** Left out on the khata's own page. */
  showKhata?: boolean
  /** Set while entries are being selected. The mark takes the place of the icon. */
  picked?: boolean
}

export function EntryRow({ entry, today, review = false, showDate = true, showKhata = true, picked }: Props) {
  const { t, language } = useText()
  const { book } = useBook()
  const names = useNames()
  const Icon = picked === undefined ? iconFor(entry) : picked ? CircleCheck : Circle
  const type = names.type(entry)
  const title = entry.description || entry.person || type
  const day = entry.date === today ? t.today : entry.date === addDays(today, -1) ? t.yesterday : formatDay(entry.date, language, 'short')
  const category = hasCategory(entry.type) && entry.category !== 'other' ? names.category(entry.category) : ''
  const details = [
    title !== type && (review || entry.type !== 'expense' || entry.typeId || !category) && type,
    category !== title && category,
    entry.person !== title && entry.person,
    entry.account && names.account(entry.account),
    showDate && day,
    showKhata && entry.khataId && book.khatas.find((k) => k.id === entry.khataId)?.name,
  ].filter(Boolean)
  const plus = ACCOUNT_EFFECT[entry.type] > 0
  return (
    <span className="row">
      <Icon size={20} strokeWidth={1.75} className={picked ? 'row-icon picked' : 'row-icon'} />
      <span className="row-text">
        <span className="name">{title}</span>
        <span className="detail">{details.join(', ')}</span>
      </span>
      <span className={plus ? 'amount plus' : 'amount'}>{plus && '+'}{formatMoney(entry.amount, language)}</span>
    </span>
  )
}
