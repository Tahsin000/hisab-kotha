import { NotebookText, Share2, Trash2, X } from 'lucide-react'
import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { useBook } from '../book'
import { formatMoney, formatNumber } from '../domain/money'
import { shareTotals } from '../domain/share'
import type { Entry } from '../domain/types'
import { useBack } from '../platform/back'
import { KhataSheet } from './KhataSheet'
import { useNames, useText } from './language'
import { ShareSheet } from './ShareSheet'
import { Sheet } from './Sheet'

export interface Picking {
  on: boolean
  /** Only entries on the screen now. One that a filter hides is never deleted or shared by surprise. */
  chosen: Entry[]
  all: boolean
  has: (id: string) => boolean
  start: (id?: string) => void
  toggle: (id: string) => void
  toggleAll: () => void
  stop: () => void
}

export function usePicking(entries: readonly Entry[]): Picking {
  const [ids, setIds] = useState<ReadonlySet<string> | null>(null)
  const chosen = useMemo(() => (ids ? entries.filter((e) => ids.has(e.id)) : []), [entries, ids])
  const stop = () => setIds(null)
  useBack(ids !== null, stop)
  const all = chosen.length > 0 && chosen.length === entries.length
  return {
    on: ids !== null, chosen, all, stop,
    has: (id) => ids?.has(id) ?? false,
    start: (id) => setIds((old) => new Set([...(old ?? []), ...(id ? [id] : [])])),
    toggle: (id) => setIds((old) => {
      const next = new Set(old)
      if (!next.delete(id)) next.add(id)
      return next
    }),
    toggleAll: () => setIds(new Set(all ? [] : entries.map((e) => e.id))),
  }
}

const HOLD = 450
const SLIP = 10

/** Press and hold. A scroll or a slip of the finger cancels it, and the tap that ends a hold does nothing more. */
export function useHold(onHold: (id: string) => void) {
  const timer = useRef(0)
  const from = useRef({ x: 0, y: 0 })
  const held = useRef(false)
  const cancel = () => clearTimeout(timer.current)
  return (id: string, onTap: () => void) => ({
    onPointerDown: (e: PointerEvent) => {
      cancel()
      held.current = false
      if (e.button !== 0) return
      from.current = { x: e.clientX, y: e.clientY }
      timer.current = window.setTimeout(() => {
        held.current = true
        onHold(id)
      }, HOLD)
    },
    onPointerMove: (e: PointerEvent) => {
      if (Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) > SLIP) cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClick: () => {
      if (held.current) held.current = false
      else onTap()
    },
  })
}

/** Takes the place of the top bar while selecting. */
export function PickTop({ picking }: { picking: Picking }) {
  const { t, language } = useText()
  return (
    <header className="topbar">
      <button className="icon-button back" aria-label={t.pickNone} onClick={picking.stop}><X size={20} strokeWidth={1.75} /></button>
      <h1 aria-live="polite">{t.picked(formatNumber(picking.chosen.length, language))}</h1>
      <button className="text-button" aria-pressed={picking.all} onClick={picking.toggleAll}>{t.pickAll}</button>
    </header>
  )
}

/** The three things to do with the chosen entries, and their sheets. */
export function PickTools({ picking, title }: { picking: Picking; title: string }) {
  const { t, language } = useText()
  const names = useNames()
  const { book, change } = useBook()
  const [sheet, setSheet] = useState<'share' | 'move' | 'new' | 'delete' | null>(null)
  const { chosen } = picking
  const count = formatNumber(chosen.length, language)
  const close = () => setSheet(null)
  if (!picking.on) return null

  const move = async (khataId: string | null) => {
    close()
    if (await change((r) => r.moveEntries(chosen.map((e) => e.id), khataId), t.moved(count))) picking.stop()
  }
  const remove = async () => {
    close()
    if (await change((r) => r.deleteEntries(chosen.map((e) => e.id)), t.deletedMany(count))) picking.stop()
  }

  return (
    <>
      <div className="pickbar">
        <button disabled={!chosen.length} onClick={() => setSheet('share')}><Share2 size={20} strokeWidth={1.75} />{t.share}</button>
        <button disabled={!chosen.length} onClick={() => setSheet('move')}><NotebookText size={20} strokeWidth={1.75} />{t.move}</button>
        <button className="owed" disabled={!chosen.length} onClick={() => setSheet('delete')}><Trash2 size={20} strokeWidth={1.75} />{t.deleteEntry}</button>
      </div>
      {sheet === 'share' && <ShareSheet title={title} entries={chosen} onClose={close} />}
      {sheet === 'move' && (
        <Sheet title={t.khataPick} onClose={close}>
          <ul className="rows links">
            {book.khatas.filter((k) => !k.closed).map((k) => <li key={k.id}><button onClick={() => move(k.id)}><span className="name">{k.name}</span></button></li>)}
            <li><button onClick={() => move(null)}><span className="name">{t.khataWithout}</span></button></li>
          </ul>
          <div className="choices"><button className="button quiet" onClick={() => setSheet('new')}>{t.khataNew}</button></div>
        </Sheet>
      )}
      {sheet === 'new' && <KhataSheet onClose={close} onSaved={move} />}
      {sheet === 'delete' && (
        <Sheet title={t.deleteMany(count)} onClose={close}>
          <ul className="sums">
            {shareTotals(chosen).map(({ sample, amount }, i) => (
              <li key={i}><span>{sample ? names.type(sample) : t.spent}</span><span className="amount">{formatMoney(amount, language)}</span></li>
            ))}
          </ul>
          <p className="note">{t.deleteNote}</p>
          <div className="pair choices">
            <button className="button quiet" onClick={close}>{t.cancel}</button>
            <button className="button danger" onClick={remove}>{t.deleteEntry}</button>
          </div>
        </Sheet>
      )}
    </>
  )
}
