import { NotebookText } from 'lucide-react'
import type { KhataSummary } from '../domain/khata'
import { formatMoney, formatNumber } from '../domain/money'
import { useText } from './language'

export function KhataRow({ summary: { khata, count, spent } }: { summary: KhataSummary }) {
  const { t, language } = useText()
  const left = khata.budget === null ? null : khata.budget - spent
  return (
    <span className="row">
      <NotebookText size={20} strokeWidth={1.75} className="row-icon" />
      <span className="row-text">
        <span className="name">{khata.name}</span>
        <span className="detail">
          {t.entryCount(formatNumber(count, language))}
          {left !== null && !khata.closed && (
            <>, <span className={left < 0 ? 'owed' : ''}>{left < 0 ? t.budgetOver(formatMoney(-left, language)) : t.budgetLeft(formatMoney(left, language))}</span></>
          )}
        </span>
      </span>
      <span className="amount">{formatMoney(spent, language)}</span>
    </span>
  )
}
