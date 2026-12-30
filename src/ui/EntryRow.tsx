import { addDays, formatDay } from '../domain/dates'
import { ACCOUNT_EFFECT } from '../domain/ledger'
import { formatMoney } from '../domain/money'
import { hasCategory, type EntryDraft } from '../domain/types'
import { iconFor } from './icons'
import { useText } from './language'

interface Props {
  entry: EntryDraft
  today: string
  /** Shows the type as well as the category, so a guess can be checked before saving. */
  review?: boolean
  /** Left out when the list already has a heading for each day. */
  showDate?: boolean
}

export function EntryRow({ entry, today, review = false, showDate = true }: Props) {
  const { t, language } = useText()
  const Icon = iconFor(entry)
  const type = t.types[entry.type]
  const title = entry.description || entry.person || type
  const day = entry.date === today ? t.today : entry.date === addDays(today, -1) ? t.yesterday : formatDay(entry.date, language, 'short')
  const category = hasCategory(entry.type) && entry.category !== 'other' ? t.categories[entry.category] : ''
  const details = [
    title !== type && (review || entry.type !== 'expense' || !category) && type,
    category !== title && category,
    entry.person !== title && entry.person,
    entry.account && t.accounts[entry.account],
    showDate && day,
  ].filter(Boolean)
  const plus = ACCOUNT_EFFECT[entry.type] > 0
  return (
    <span className="row">
      <Icon size={20} strokeWidth={1.75} className="row-icon" />
      <span className="row-text">
        <span className="name">{title}</span>
        <span className="detail">{details.join(', ')}</span>
      </span>
      <span className={plus ? 'amount plus' : 'amount'}>{plus && '+'}{formatMoney(entry.amount, language)}</span>
    </span>
  )
}
