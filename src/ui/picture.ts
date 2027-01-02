import { formatDay } from '../domain/dates'
import type { Names } from '../domain/lists'
import { formatMoney, formatNumber, type Language } from '../domain/money'
import { shareDays, shareTotals } from '../domain/share'
import { hasCategory, isSpending, type Entry } from '../domain/types'
import type { Strings } from './strings'

/** Draws entries as PNG pictures for a chat app. Always in light colours, because a friend's phone is not this phone. */

const WIDTH = 1080
const EDGE = 64
/** Longer pictures are shrunk by chat apps until the text cannot be read, so a long list becomes several. */
const TALLEST = 2200
const FAMILY = '"Anek Bangla Variable", "Noto Sans Bengali", sans-serif'
// The light column of the colour table in docs/DESIGN.md.
const INK = { page: '#f3f5f4', text: '#16201c', text2: '#47544e', muted: '#5f6c66', line: '#dde1df', cover: '#145c45', onCover: '#ffffff', onCover2: '#d3e5dd', action: '#145c45' }

export interface PictureRequest {
  title: string
  entries: readonly Entry[]
  names: Names
  t: Strings
  language: Language
}

type Draw = (top: number) => void
interface Block {
  height: number
  draw: Draw
}

const measure = document.createElement('canvas').getContext('2d')!

interface Style {
  size: number
  weight: number
  colour: string
}

function text(c: CanvasRenderingContext2D, words: string, x: number, middle: number, { size, weight, colour }: Style, align: CanvasTextAlign = 'left') {
  c.font = `${weight} ${size}px ${FAMILY}`
  c.fillStyle = colour
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillText(words, x, middle)
}

const widthOf = (words: string, { size, weight }: Style) => {
  measure.font = `${weight} ${size}px ${FAMILY}`
  return measure.measureText(words).width
}

const letters = (words: string) => ('Segmenter' in Intl ? [...new Intl.Segmenter('bn').segment(words)].map((s) => s.segment) : [...words])

/** Breaks between words, and inside a word only when it is wider than the line. The last line ends in "…" if there is more. */
function wrap(words: string, width: number, style: Style, most: number): string[] {
  const lines: string[] = []
  let line = ''
  const pieces = words.split(/\s+/).flatMap((w) => (widthOf(w, style) <= width ? [` ${w}`] : letters(` ${w}`)))
  for (const piece of pieces) {
    if (!line.trim() || widthOf((line + piece).trim(), style) <= width) line += piece
    else {
      lines.push(line.trim())
      line = piece
    }
  }
  lines.push(line.trim())
  if (lines.length <= most) return lines
  const last = letters(lines[most - 1]!)
  while (last.length && widthOf(`${last.join('')}…`, style) > width) last.pop()
  return [...lines.slice(0, most - 1), `${last.join('').trim()}…`]
}

const TITLE: Style = { size: 52, weight: 600, colour: INK.onCover }
const NAME: Style = { size: 38, weight: 500, colour: INK.text }
const DETAIL: Style = { size: 30, weight: 400, colour: INK.muted }
const DAY: Style = { size: 36, weight: 600, colour: INK.text }

function header(title: string, dates: string, totals: [string, string][]): (c: CanvasRenderingContext2D) => Block {
  const left = EDGE + 44
  const lines = wrap(title, WIDTH - left - EDGE, TITLE, 2)
  const [first, ...rest] = totals
  const height = 56 + lines.length * 68 + (dates ? 48 : 0) + (first ? 176 : 0) + rest.length * 56 + 44
  return (c) => ({
    height,
    draw: (top) => {
      c.fillStyle = INK.cover
      c.fillRect(0, top, WIDTH, height)
      // The stitched spine of the ledger, as on the balance cover.
      c.fillStyle = INK.onCover
      for (let y = top + 36; y < top + height - 36; y += 36) c.fillRect(EDGE, y, 5, 22)
      let y = top + 56
      for (const line of lines) {
        text(c, line, left, y + 34, TITLE)
        y += 68
      }
      if (dates) {
        text(c, dates, left, y + 24, { size: 32, weight: 400, colour: INK.onCover2 })
        y += 48
      }
      if (first) {
        text(c, first[0], left, y + 44, { size: 32, weight: 400, colour: INK.onCover2 })
        text(c, first[1], left, y + 116, { size: 92, weight: 600, colour: INK.onCover })
        y += 176
      }
      for (const [label, amount] of rest) {
        text(c, label, left, y + 28, { size: 34, weight: 400, colour: INK.onCover2 })
        text(c, amount, WIDTH - EDGE, y + 28, { size: 34, weight: 500, colour: INK.onCover }, 'right')
        y += 56
      }
    },
  })
}

function dayHead(c: CanvasRenderingContext2D, day: string, spent: string): Block {
  return {
    height: 108,
    draw: (top) => {
      text(c, day, EDGE, top + 70, DAY)
      if (spent) text(c, spent, WIDTH - EDGE, top + 70, { ...DETAIL, colour: INK.text2 }, 'right')
    },
  }
}

function row(c: CanvasRenderingContext2D, name: string, detail: string, amount: string, plus: boolean): Block {
  const amountStyle: Style = { ...NAME, colour: plus ? INK.action : INK.text }
  const room = WIDTH - EDGE * 2 - widthOf(amount, amountStyle) - 40
  const names = wrap(name, room, NAME, 3)
  const details = detail ? wrap(detail, room, DETAIL, 2) : []
  const height = 20 + names.length * 54 + details.length * 42 + 20
  return {
    height,
    draw: (top) => {
      c.fillStyle = INK.line
      c.fillRect(EDGE, top, WIDTH - EDGE * 2, 2)
      text(c, amount, WIDTH - EDGE, top + 47, amountStyle, 'right')
      names.forEach((line, i) => text(c, line, EDGE, top + 47 + i * 54, NAME))
      details.forEach((line, i) => text(c, line, EDGE, top + 20 + names.length * 54 + 21 + i * 42, DETAIL))
    },
  }
}

const FOOTER = 104

function finish(blocks: Block[], c: CanvasRenderingContext2D, note: string, page: string): Promise<Blob> {
  const height = blocks.reduce((sum, b) => sum + b.height, 0) + FOOTER
  c.canvas.width = WIDTH
  c.canvas.height = height
  c.fillStyle = INK.page
  c.fillRect(0, 0, WIDTH, height)
  let top = 0
  for (const block of blocks) {
    block.draw(top)
    top += block.height
  }
  text(c, note, EDGE, height - 46, { ...DETAIL, size: 28 })
  if (page) text(c, page, WIDTH - EDGE, height - 46, { ...DETAIL, size: 28 }, 'right')
  return new Promise((resolve, reject) => c.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png'))
}

const newCanvas = () => document.createElement('canvas').getContext('2d')!
const loadFont = (words: string) => Promise.all([400, 500, 600].map((weight) => document.fonts.load(`${weight} 40px ${FAMILY}`, `${words}০৳0a`)))

/** One entry, with its details written out. */
export async function drawEntry(entry: Entry, { names, t, language }: Omit<PictureRequest, 'title' | 'entries'>): Promise<Blob[]> {
  const type = names.type(entry)
  const facts: [string, string][] = [[t.type, type]]
  if (hasCategory(entry.type)) facts.push([t.category, names.category(entry.category)])
  if (entry.person) facts.push([t.person, entry.person])
  facts.push([t.date, formatDay(entry.date, language, 'full')])
  await loadFont([entry.description, ...facts.flat(), t.appName].join(' '))
  const c = newCanvas()
  const blocks = [header(entry.description || entry.person || type, '', [[t.total, formatMoney(entry.amount, language)]])(c), { height: 28, draw: () => {} }]
  for (const [label, value] of facts) {
    const lines = wrap(value, 620, NAME, 3)
    blocks.push({
      height: 36 + lines.length * 54,
      draw: (top) => {
        text(c, label, EDGE, top + 45, { ...DETAIL, size: 34 })
        lines.forEach((line, i) => text(c, line, WIDTH - EDGE, top + 45 + i * 54, NAME, 'right'))
      },
    })
  }
  return [await finish(blocks, c, t.appName, '')]
}

/** A list under its days, oldest first, with the totals on top. */
export async function drawList({ title, entries, names, t, language }: PictureRequest): Promise<Blob[]> {
  await loadFont([title, t.appName, ...entries.flatMap((e) => [e.description, e.person, names.type(e), names.category(e.category)])].join(' '))
  const money = (paisa: number) => formatMoney(paisa, language)
  const days = shareDays(entries)
  const [from, to] = [days[0]?.day, days.at(-1)?.day]
  const dates = !from || !to ? '' : from === to ? formatDay(from, language, 'full') : `${formatDay(from, language, 'full')} - ${formatDay(to, language, 'full')}`
  const totals = shareTotals(entries).map(({ sample, amount }): [string, string] => [sample ? names.type(sample) : t.totalSpent, money(amount)])

  const c = newCanvas()
  const pages: Block[][] = [[header(title, dates, totals)(c)]]
  let used = pages[0]![0]!.height
  for (const { day, entries: list } of days) {
    const spent = list.reduce((sum, e) => (isSpending(e) ? sum + e.amount : sum), 0)
    const head = () => dayHead(c, formatDay(day, language), spent ? money(spent) : '')
    let headed = false
    for (const e of list) {
      const type = names.type(e)
      const name = e.description || e.person || type
      const category = hasCategory(e.type) && e.category !== 'other' ? names.category(e.category) : ''
      const details = [(e.type !== 'expense' || e.typeId) && type, category, e.person].filter((d) => d && d !== name)
      const plus = e.type === 'income'
      const block = row(c, name, details.join(', '), `${plus ? '+' : ''}${money(e.amount)}`, plus)
      if (used + block.height + (headed ? 0 : 108) + FOOTER > TALLEST) {
        const next = header(title, '', [])(c)
        pages.push([next])
        used = next.height
        headed = false
      }
      if (!headed) {
        pages.at(-1)!.push(head())
        used += 108
        headed = true
      }
      pages.at(-1)!.push(block)
      used += block.height
    }
  }
  const pictures: Blob[] = []
  for (const [i, blocks] of pages.entries()) {
    pictures.push(await finish(blocks, c, t.appName, pages.length > 1 ? `${formatNumber(i + 1, language)} / ${formatNumber(pages.length, language)}` : ''))
  }
  return pictures
}
