import { formatMoney } from '../domain/money'
import { useNames, useText } from './language'

/** Which account the spending came from. Credit has its own line, so the lines add up to the total above. */
export function PaidFrom({ parts }: { parts: { account: string | null; amount: number }[] }) {
  const { t, language } = useText()
  const names = useNames()
  if (!parts.length) return null
  return (
    <>
      <div className="section-head"><h2>{t.byAccount}</h2></div>
      <ul className="sums">
        {parts.map(({ account, amount }) => (
          <li key={account ?? ''}><span>{account ? names.account(account) : t.onCredit}</span><span className="amount">{formatMoney(amount, language)}</span></li>
        ))}
      </ul>
    </>
  )
}
