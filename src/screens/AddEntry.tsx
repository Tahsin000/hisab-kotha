import { Mic, PencilLine, Square, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import listeningAnimation from '../animations/listening.json'
import { useBook } from '../book'
import { formatMoney, formatNumber } from '../domain/money'
import { parseSentence, type ParsedEntry } from '../domain/parser'
import { defaultAccount } from '../domain/lists'
import type { EntryDraft } from '../domain/types'
import { startVoice, type VoiceProblem, type VoiceSession } from '../platform/voice'
import { EntryFields } from '../ui/EntryFields'
import { EntryRow } from '../ui/EntryRow'
import { KhataPicker } from '../ui/KhataPicker'
import { useText } from '../ui/language'
import { Lottie } from '../ui/Lottie'
import { TopBar } from '../ui/TopBar'

interface Props {
  /** Fills the form when the screen is opened from a person's page. */
  draft?: Partial<EntryDraft>
  /** Chosen already when the screen is opened from a khata. */
  khataId?: string
  onBack: () => void
}

type ReviewItem = ParsedEntry & { key: number }

const blank = (today: string, account: string): EntryDraft => ({
  type: 'expense', typeId: null, amount: 0, account, category: 'other', description: '', person: '', date: today, khataId: null,
})

export function AddEntry({ draft, khataId: opened, onBack }: Props) {
  const { t, language } = useText()
  const { book, today, people, change } = useBook()
  const [mode, setMode] = useState<'voice' | 'form'>(draft ? 'form' : 'voice')
  const [words, setWords] = useState('')
  const [listening, setListening] = useState(false)
  const [problem, setProblem] = useState<VoiceProblem | 'noAmount' | null>(null)
  const [items, setItems] = useState<ReviewItem[]>([])
  const [open, setOpen] = useState<number | null>(null)
  const [form, setForm] = useState(() => ({ ...blank(today, defaultAccount(book)), ...draft }))
  const [khataId, setKhataId] = useState(opened ?? null)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const session = useRef<VoiceSession | null>(null)

  useEffect(() => () => session.current?.cancel(), [])

  const makeList = (text: string) => {
    const found = parseSentence(text, today, book)
    setItems(found.map((item, key) => ({ ...item, key })))
    setOpen(null)
    setProblem(found.length ? null : 'noAmount')
  }

  const toggleMic = () => {
    if (listening) return session.current?.stop()
    setProblem(null)
    setItems([])
    setListening(true)
    let heard = ''
    session.current = startVoice(language, {
      onText: (text) => setWords((heard = text)),
      onEnd: (ended) => {
        setListening(false)
        // Words that did arrive are still useful, even when the service failed afterwards.
        if (heard) makeList(heard)
        else setProblem(ended ?? 'silent')
      },
    })
  }

  const openForm = () => {
    session.current?.cancel()
    setListening(false)
    setMode('form')
  }

  const drafts: EntryDraft[] = mode === 'form' ? [form] : items.map(({ key: _key, unsure: _unsure, ...draft }) => draft)
  const total = drafts.reduce((sum, d) => sum + d.amount, 0)

  const save = async () => {
    setTried(true)
    const bad = drafts.findIndex((d) => !d.amount)
    if (bad >= 0) return mode === 'voice' && setOpen(items[bad]!.key)
    const createdAt = new Date().toISOString()
    const entries = drafts.map((d) => ({ ...d, description: d.description.trim(), person: d.person.trim(), khataId, id: crypto.randomUUID(), createdAt }))
    setSaving(true)
    if (await change((r) => r.saveEntries(entries), t.saved)) onBack()
    else setSaving(false)
  }

  const message = {
    noAmount: t.noAmount, denied: t.voiceDenied, failed: t.voiceFailed, missing: t.voiceMissing, network: t.voiceNetwork, silent: t.voiceSilent, language: t.voiceLanguage,
  }

  return (
    <>
      <TopBar title={t.newEntry} onBack={onBack} />
      <main className="page">
        <div className="switch" role="tablist">
          <button role="tab" aria-selected={mode === 'voice'} onClick={() => setMode('voice')}><Mic size={20} strokeWidth={1.75} />{t.modeVoice}</button>
          <button role="tab" aria-selected={mode === 'form'} onClick={openForm}><PencilLine size={20} strokeWidth={1.75} />{t.modeForm}</button>
        </div>
        <KhataPicker value={khataId} onChange={setKhataId} />

        {mode === 'form' ? (
          <EntryFields value={form} today={today} people={people} onChange={setForm} showProblem={tried} />
        ) : (
          <>
            <button className="speak" onClick={toggleMic} aria-pressed={listening}>
              <span className={listening ? 'disc on' : 'disc'}>
                {listening && <Lottie data={listeningAnimation} loop className="listening" />}
                {listening ? <Square size={24} strokeWidth={1.75} /> : <Mic size={28} strokeWidth={1.75} />}
              </span>
              <span aria-live="polite">
                <strong>{listening ? t.micOn : t.micStart}</strong>
                <span>{listening ? t.micStop : t.micExample}</span>
              </span>
            </button>
            <label className="field" style={{ marginTop: 0 }}>
              <span>{t.yourWords}</span>
              <textarea className="input" value={words} onChange={(e) => { setWords(e.target.value); setItems([]); setProblem(null) }} />
            </label>
            {problem && <p className="note problem" role="alert">{message[problem]}</p>}

            {items.length > 0 && (
              <>
                <div className="section-head"><h2>{t.checkList}</h2></div>
                <ul className="review">
                  {items.map((item) => (
                    <li key={item.key}>
                      <div className="review-line">
                        <button className="review-open" aria-expanded={open === item.key} onClick={() => setOpen(open === item.key ? null : item.key)}>
                          <EntryRow entry={item} today={today} review />
                          <span className={item.unsure ? 'hint check' : 'hint'}>{open === item.key ? t.done : item.unsure ? t.checkType : t.edit}</span>
                        </button>
                        <button className="icon-button" aria-label={t.remove} onClick={() => setItems(items.filter((x) => x !== item))}><X size={20} strokeWidth={1.75} /></button>
                      </div>
                      {open === item.key && (
                        <EntryFields value={item} today={today} people={people} showProblem={tried} onChange={(next) => setItems(items.map((x) => (x.key === item.key ? { ...next, unsure: false } : x)))} />
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </main>
      <div className="savebar">
        {mode === 'voice' && !items.length ? (
          <button className="button primary" disabled={!words.trim() || listening} onClick={() => makeList(words)}>{t.makeList}</button>
        ) : (
          <button className="button primary" disabled={saving} onClick={save}>
            {mode === 'form' ? t.save : t.saveMany(formatNumber(items.length, language), formatMoney(total, language))}
          </button>
        )}
      </div>
    </>
  )
}
