import { ArchiveRestore, ChevronRight, Download, ExternalLink, FileDown, FileUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useBook } from '../book'
import { makeBackup, makeCsv, onlyNew, onlyUsed, readBackup, readCsv, type Backup } from '../domain/backup'
import type { Balances } from '../domain/ledger'
import { amountToInput, formatNumber, parseAmount, toLatinDigits, type Language } from '../domain/money'
import type { Go } from '../route'
import { saveFile } from '../platform/files'
import { checkVoice, downloadVoice, type Offline } from '../platform/voice'
import { useNames, useText } from '../ui/language'
import { Sheet } from '../ui/Sheet'
import { strings } from '../ui/strings'
import { asTheme, THEMES } from '../ui/theme'
import { TopBar } from '../ui/TopBar'

export const AUTHOR_URL = 'https://www.linkedin.com/in/tahsin-abrar/'
export const CODE_URL = 'https://github.com/Tahsin000/hisab-kotha'

export function SettingsPage({ go, onBack }: { go: Go; onBack: () => void }) {
  const { t, language } = useText()
  const { book, change } = useBook()
  return (
    <>
      <TopBar title={t.settings} onBack={onBack} />
      <main className="page settings">
        <OpeningBalances />
        <section>
          <h2>{t.ownLists}</h2>
          <p className="note flush">{t.ownListsNote}</p>
          <ul className="rows links">
            {(['accounts', 'categories', 'types'] as const).map((list) => (
              <li key={list}><button onClick={() => go({ name: 'list', list })}><span className="name">{t.lists[list]}</span><ChevronRight size={20} strokeWidth={1.75} /></button></li>
            ))}
            <li><button onClick={() => go({ name: 'khatas' })}><span className="name">{t.khatas}</span><ChevronRight size={20} strokeWidth={1.75} /></button></li>
          </ul>
        </section>
        <section>
          <div className="pair">
            <label className="field">
              <span>{t.language}</span>
              <select className="input" value={language} onChange={(e) => void change((r) => r.saveSetting('language', e.target.value as Language))}>
                <option value="bn">বাংলা</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="field">
              <span>{t.theme}</span>
              <select className="input" value={asTheme(book.settings.theme)} onChange={(e) => void change((r) => r.saveSetting('theme', e.target.value))}>
                {THEMES.map((x) => <option key={x} value={x}>{t.themes[x]}</option>)}
              </select>
            </label>
          </div>
        </section>
        <Voice />
        <Data />
        <section>
          <h2>{t.about}</h2>
          <p className="app-name">{t.appName}</p>
          <p className="note flush">{t.version(__APP_VERSION__)}</p>
          <p className="note">{t.whatsNew}</p>
          <p className="note">{t.betaNote}</p>
          <ul className="rows links">
            <li>
              <a href={AUTHOR_URL} target="_blank" rel="noreferrer">
                <span><span className="detail">{t.developedBy}</span><span className="name">Tahsin Abrar</span></span>
                <span className="where">LinkedIn <ExternalLink size={20} strokeWidth={1.75} /></span>
              </a>
            </li>
            <li>
              <a href={CODE_URL} target="_blank" rel="noreferrer">
                <span className="name">{t.sourceCode}</span>
                <ExternalLink size={20} strokeWidth={1.75} />
              </a>
            </li>
          </ul>
        </section>
      </main>
    </>
  )
}

/** Unlike an entry, an opening balance may be zero or empty. */
const readOpening = (text: string) => (/^\s*0*\s*$/.test(toLatinDigits(text)) ? 0 : parseAmount(text))

function OpeningBalances() {
  const { t } = useText()
  const names = useNames()
  const { book, change } = useBook()
  const accounts = book.accounts.filter((a) => !a.hidden || book.opening[a.id]).map((a) => a.id)
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(accounts.map((a) => [a, book.opening[a] ? amountToInput(book.opening[a]) : ''])))
  const values = accounts.map((a) => [a, readOpening(text[a] ?? '')] as const)
  const bad = values.some(([, v]) => v === null)
  const changed = values.some(([a, v]) => v !== book.opening[a]) || !book.settings.openingDone

  const save = () => change(async (r) => {
    await r.saveOpening(Object.fromEntries(values) as Balances)
    await r.saveSetting('openingDone', 'yes')
  }, t.openingSaved)

  return (
    <section>
      <h2>{t.opening}</h2>
      <p className="note flush">{t.openingNote}</p>
      <div className="opening">
        {accounts.map((a) => (
          <label key={a}>
            <span>{names.account(a)}</span>
            <input className="input" inputMode="decimal" placeholder="0" value={text[a] ?? ''} aria-invalid={readOpening(text[a] ?? '') === null || undefined} onChange={(e) => setText({ ...text, [a]: e.target.value })} />
          </label>
        ))}
      </div>
      {bad && <p className="note problem">{t.openingProblem}</p>}
      <button className="button quiet" disabled={bad || !changed} onClick={save}>{t.saveShort}</button>
    </section>
  )
}

function Voice() {
  const { t, language } = useText()
  const [state, setState] = useState<Offline | 'missing' | 'asked' | 'refused'>('unknown')
  useEffect(() => {
    let current = true
    checkVoice(language).then((v) => current && setState(v.available ? v.offline : 'missing'), () => {})
    return () => { current = false }
  }, [language])
  const words = {
    installed: t.voiceInstalled, downloadable: t.voiceDownloadable, unknown: t.voiceUnknown, missing: t.voiceMissing, asked: t.voiceDownloading, refused: t.voiceDownloadFailed,
  }
  return (
    <section>
      <h2>{t.voice}</h2>
      <p className="note flush">{words[state]}</p>
      {state === 'downloadable' && (
        <button className="button quiet" onClick={() => downloadVoice(language).then(() => setState('asked'), () => setState('refused'))}>
          <Download size={20} strokeWidth={1.75} />{t.voiceDownload}
        </button>
      )}
    </section>
  )
}

function Data() {
  const { t, language } = useText()
  const names = useNames()
  const { book, today, change, notify } = useBook()
  const [waiting, setWaiting] = useState<Backup | null>(null)

  const save = (name: string, mime: string, text: string) =>
    saveFile(name, mime, text).then((saved) => saved && notify(t.fileSaved), () => notify(t.fileFailed))

  const restore = async (text: string) => {
    const backup = readBackup(text)
    if (backup) setWaiting(backup)
    else notify(t.badBackup)
  }
  const importCsv = async (text: string) => {
    const createdAt = new Date().toISOString()
    const result = readCsv(text, [strings.bn, strings.en], book, () => crypto.randomUUID(), createdAt)
    if (!result) return notify(t.badCsv)
    const fresh = onlyNew(result.drafts, book.entries)
    const left = result.skipped + result.drafts.length - fresh.length
    await change((r) => r.saveEntries(fresh.map((d) => ({ ...d, id: crypto.randomUUID(), createdAt })), onlyUsed(result.added, fresh)), t.imported(formatNumber(fresh.length, language), formatNumber(left, language)))
  }

  return (
    <section>
      <h2>{t.data}</h2>
      <p className="note flush">{t.dataNote}</p>
      <ul className="rows links">
        <li><button onClick={() => save(`hisab-kotha-${today}.json`, 'application/json', makeBackup(book, new Date().toISOString()))}><span className="name">{t.backup}</span><FileDown size={20} strokeWidth={1.75} /></button></li>
        <li><FilePicker label={t.restore} onText={restore} icon={<ArchiveRestore size={20} strokeWidth={1.75} />} /></li>
        <li><button onClick={() => save(`hisab-kotha-${today}.csv`, 'text/csv', makeCsv(book.entries, names, book.khatas))}><span className="name">{t.exportCsv}</span><FileDown size={20} strokeWidth={1.75} /></button></li>
        <li><FilePicker label={t.importCsv} onText={importCsv} icon={<FileUp size={20} strokeWidth={1.75} />} /></li>
      </ul>
      {waiting && (
        <Sheet title={t.restoreQuestion} onClose={() => setWaiting(null)}>
          <p className="note">{t.restoreNote(formatNumber(waiting.entries.length, language), formatNumber(waiting.khatas.length, language))}</p>
          <div className="pair choices">
            <button className="button quiet" onClick={() => setWaiting(null)}>{t.cancel}</button>
            <button className="button danger" onClick={() => { setWaiting(null); void change(async (r) => { await r.restore(waiting); await r.saveSetting('openingDone', 'yes') }, t.restored) }}>{t.restoreButton}</button>
          </div>
        </Sheet>
      )}
    </section>
  )
}

function FilePicker({ label, icon, onText }: { label: string; icon: React.ReactNode; onText: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button onClick={() => input.current!.click()}><span className="name">{label}</span>{icon}</button>
      <input
        ref={input}
        type="file"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onText(await file.text())
        }}
      />
    </>
  )
}
