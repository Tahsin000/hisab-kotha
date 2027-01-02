import { useEffect, useState } from 'react'
import { useBook } from '../book'
import { makeCsv } from '../domain/backup'
import type { Entry } from '../domain/types'
import { saveFile, sharePictures } from '../platform/files'
import { useNames, useText } from './language'
import { drawEntry, drawList } from './picture'
import { Sheet } from './Sheet'

interface Props {
  title: string
  entries: Entry[]
  /** One entry written out in full, not a list of one. */
  single?: boolean
  note?: string
  onClose: () => void
}

/** Shows the exact picture first, so nothing is sent unseen. */
export function ShareSheet({ title, entries, single = false, note, onClose }: Props) {
  const { t, language } = useText()
  const names = useNames()
  const { book, today, notify } = useBook()
  const [pictures, setPictures] = useState<{ blob: Blob; url: string }[] | null>(null)
  const [problem, setProblem] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let current = true
    let urls: string[] = []
    const look = { names, t, language }
    ;(single ? drawEntry(entries[0]!, look) : drawList({ title, entries, ...look })).then(
      (blobs) => {
        if (!current) return
        const made = blobs.map((blob) => ({ blob, url: URL.createObjectURL(blob) }))
        urls = made.map((p) => p.url)
        setPictures(made)
      },
      (error) => {
        console.error(error)
        if (current) setProblem(true)
      },
    )
    return () => {
      current = false
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
    // The sheet shows what was chosen when it opened.
  }, [])

  const send = async () => {
    setBusy(true)
    try {
      await sharePictures(pictures!.map((p) => p.blob))
      onClose()
    } catch (error) {
      console.error(error)
      setProblem(true)
    }
    setBusy(false)
  }
  const csv = () =>
    saveFile(`hisab-kotha-${today}.csv`, 'text/csv', makeCsv(entries, names, book.khatas)).then((saved) => saved && notify(t.fileSaved), () => notify(t.fileFailed)).then(onClose)

  return (
    <Sheet title={t.shareTitle} onClose={onClose}>
      <div className="pictures" tabIndex={0} role="group" aria-label={t.sharePicture}>
        {pictures?.map((p) => <img key={p.url} src={p.url} alt={t.sharePicture} />)}
        {!pictures && !problem && <p className="note">{t.shareMaking}</p>}
        {problem && <p className="note problem" role="alert">{t.shareFailed}</p>}
      </div>
      <p className="note">{t.shareNote}{note && ` ${note}`}</p>
      <div className={single ? 'choices' : 'pair choices'}>
        {!single && <button className="button quiet" onClick={csv}>{t.shareCsv}</button>}
        <button className="button primary" disabled={!pictures || busy || problem} onClick={send}>{t.shareSend}</button>
      </div>
    </Sheet>
  )
}
