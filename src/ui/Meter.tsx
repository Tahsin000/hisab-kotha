import type { CSSProperties } from 'react'

/** A thin bar for spending. The pale part is the budget. `top` is the amount that fills the whole width. */
export function Meter({ amount, budget, top }: { amount: number; budget?: number | null; top: number }) {
  return (
    <span className="meter" style={{ '--limit': budget ? budget / top : 0 } as CSSProperties}>
      {budget && <em />}
      <i className={budget && amount > budget ? 'over' : ''} style={{ transform: `scaleX(${amount / top})` }} />
    </span>
  )
}
