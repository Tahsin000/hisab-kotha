// Takes screenshots of the design preview and measures layout, touch size and contrast.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const out = '.shots'
mkdirSync(out, { recursive: true })
const server = await createServer({ server: { port: 0 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome' })

const sentence = { bn: 'বাজার ৫০০ টাকা, রিকশা ৪০ টাকা, রহিমকে বিকাশে ৩০০ টাকা ধার', en: 'market 500 taka, rickshaw 40 taka and lent 300 to Rahim by bkash' }
const tab = (p, n) => p.locator('.tabs button').nth(n).click()
const cash = (text) => Number(text.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/[^0-9.]/g, ''))
const total = async (p) => cash(await p.locator('.cover .total').innerText())
const expect = (label, got, want) => { if (got !== want) throw new Error(`${label}: got ${got}, expected ${want}`) }
const steps = {
  home: async () => {},
  speak: async (p) => { await tab(p, 2) },
  review: async (p, lang) => {
    await tab(p, 2)
    await p.locator('textarea').fill(sentence[lang])
    await p.locator('.savebar .button').click()
    await p.locator('.review').waitFor()
  },
  saved: async (p, lang) => {
    const before = await total(p)
    await steps.review(p, lang)
    await p.locator('.savebar .button').click()
    await p.locator('.cover').waitFor()
    expect('total after saving', await total(p), before - 840)
  },
  form: async (p) => {
    await tab(p, 2)
    await p.locator('[role=tab]').nth(1).click()
    await p.locator('.savebar .button').click()
  },
  entries: async (p) => { await tab(p, 1) },
  nothing: async (p) => { await tab(p, 1); await p.locator('.search input').fill('zzz'); await p.locator('.empty').waitFor() },
  edit: async (p) => { await p.locator('.rows').last().locator('button').first().click() },
  ask: async (p) => { await steps.edit(p); await p.locator('.topbar .end').click(); await p.locator('dialog').waitFor() },
  deleted: async (p) => {
    const before = await total(p)
    await steps.ask(p)
    await p.locator('dialog .danger').click()
    await p.locator('.cover').waitFor()
    expect('total after deleting', await total(p), before + 640)
  },
  people: async (p) => { await tab(p, 3) },
  person: async (p) => { await tab(p, 3); await p.locator('.rows button').first().click(); await p.locator('.topbar .back').waitFor() },
  reports: async (p) => { await tab(p, 4) },
  budget: async (p) => { await tab(p, 4); await p.locator('.rows button').first().click(); await p.locator('dialog').waitFor() },
  settings: async (p) => { await p.locator('.topbar .end').click() },
  khatas: async (p) => { await p.locator('.section-head .text-button').first().click(); await p.locator('.topbar .back').waitFor() },
  // The market khata was written in last, so it comes first.
  khata: async (p) => { await p.locator('.rows button').first().click(); await p.locator('.khata-facts').first().waitFor() },
  khatatour: async (p) => { await p.locator('.rows button').nth(1).click(); await p.locator('.khata-facts').waitFor() },
  khatanew: async (p) => {
    await steps.khatas(p)
    await p.locator('.savebar .button').click()
    await p.locator('dialog .button').click()
    await p.locator('dialog .problem').waitFor()
  },
  khatafirst: async (p) => {
    await p.locator('.setup').last().click()
    await p.locator('dialog input').first().fill('কক্সবাজার ট্যুর ২০২৭, বন্ধুদের সঙ্গে')
    await p.locator('dialog input').last().fill('5000')
    await p.locator('dialog .button').click()
    await p.locator('.khata-facts').waitFor()
  },
  khataadd: async (p) => {
    await steps.khata(p)
    await p.locator('.savebar .button').click()
    await p.locator('.speak').waitFor()
  },
  khatasaved: async (p, lang) => {
    await steps.khata(p)
    const spent = () => p.locator('.khata-facts dd').first().innerText().then(cash)
    const before = await spent()
    await p.locator('.savebar .button').click()
    await p.locator('textarea').fill(sentence[lang])
    await p.locator('.savebar .button').click()
    await p.locator('.review').waitFor()
    await p.locator('.savebar .button').click()
    await p.locator('.khata-facts').first().waitFor()
    // The loan in the sentence is filed here too, but it is not spending.
    expect('khata spending after saving', await spent(), before + 540)
  },
  khatamenu: async (p) => { await steps.khata(p); await p.locator('.topbar .end').click(); await p.locator('dialog').waitFor() },
  khataclosed: async (p) => {
    await steps.khatamenu(p)
    await p.locator('dialog button').nth(2).click()
    await p.locator('.savebar .quiet').waitFor()
  },
  khataask: async (p) => { await steps.khatamenu(p); await p.locator('dialog button').nth(3).click(); await p.locator('dialog .danger').waitFor() },
  khatadeleted: async (p) => {
    const before = await total(p)
    await steps.khataask(p)
    await p.locator('dialog .danger').click()
    await p.locator('.cover').waitFor()
    expect('total after deleting a khata', await total(p), before)
    expect('khatas left on Home', await p.locator('.rows').first().locator('button').count(), 1)
  },
  filtered: async (p) => {
    await tab(p, 1)
    await p.locator('.khata-filter').selectOption('sample-tour')
    expect('entries in the tour', await p.locator('.rows button').count(), 2)
  },
  // Press and hold, then choose one more with a tap.
  picking: async (p) => {
    await tab(p, 1)
    const rows = p.locator('.holdable')
    const box = await rows.first().boundingBox()
    await p.mouse.move(box.x + 60, box.y + 20)
    await p.mouse.down()
    await p.waitForTimeout(600)
    await p.mouse.up()
    await rows.nth(1).click()
    expect('chosen by hold and tap', await p.locator('.holdable[aria-pressed=true]').count(), 2)
  },
  pickmove: async (p) => { await steps.picking(p); await p.locator('.pickbar button').nth(1).click(); await p.locator('dialog').waitFor() },
  pickask: async (p) => { await steps.picking(p); await p.locator('.pickbar button').nth(2).click(); await p.locator('dialog .danger').waitFor() },
  pickdeleted: async (p) => {
    await steps.pickask(p)
    const before = await p.locator('.holdable').count()
    await p.locator('dialog .danger').click()
    await p.locator('.pickbar').waitFor({ state: 'detached' })
    expect('rows after deleting two', await p.locator('.holdable').count(), before - 2)
  },
  sharekhata: async (p) => { await steps.khata(p); await p.locator('.topbar .icon-button').nth(1).click(); await p.locator('.pictures img').first().waitFor() },
  shareone: async (p) => { await steps.edit(p); await p.locator('.topbar .icon-button').nth(1).click(); await p.locator('.pictures img').first().waitFor() },
  lists: async (p) => { await steps.settings(p); await p.locator('.links').first().locator('button').nth(0).click(); await p.locator('.list-note').waitFor() },
  listtypes: async (p) => { await steps.settings(p); await p.locator('.links').first().locator('button').nth(2).click(); await p.locator('.list-note').waitFor() },
  listrename: async (p) => { await steps.lists(p); await p.locator('.links button').nth(1).click(); await p.locator('dialog').waitFor() },
  // Add an account once, then find it in the form and in a sentence.
  ownaccount: async (p) => {
    await steps.lists(p)
    await p.locator('.savebar .button').click()
    await p.locator('dialog input').first().fill('রকেট')
    await p.locator('dialog input').last().fill('2500')
    await p.locator('dialog .primary').click()
    await p.locator('dialog').waitFor({ state: 'detached' })
    await p.locator('.topbar .back').click()
    await p.locator('.topbar .back').click()
    await p.locator('.cover').waitFor()
    expect('accounts on Home', await p.locator('.cover dd').count(), 4)
    await tab(p, 2)
    await p.locator('textarea').fill('রকেটে চা ২০ টাকা')
    await p.locator('.savebar .button').click()
    await p.locator('.review-open').click()
    expect('account read from the sentence', await p.locator('.review select').nth(2).evaluate((s) => s.selectedOptions[0].text), 'রকেট')
  },
  // Add a type from the form itself.
  owntype: async (p) => {
    await steps.form(p)
    await p.locator('.page select').nth(1).selectOption('+')
    await p.locator('dialog input').fill('যাকাত')
  },
  owntypeused: async (p) => {
    await steps.owntype(p)
    await p.locator('dialog .primary').click()
    await p.locator('dialog').waitFor({ state: 'detached' })
    expect('type chosen in the form', await p.locator('.page select').nth(1).evaluate((s) => s.selectedOptions[0].text), 'যাকাত')
  },
  empty: async () => {},
}
const looks = [
  { name: 'light-360', width: 360, height: 640, scheme: 'light', lang: 'bn', text: 1 },
  { name: 'dark-412', width: 412, height: 915, scheme: 'dark', lang: 'bn', text: 1 },
  { name: 'en-360', width: 360, height: 640, scheme: 'light', lang: 'en', text: 1 },
  { name: 'big-360', width: 360, height: 640, scheme: 'light', lang: 'bn', text: 1.3 },
]

function measure() {
  const found = []
  const label = (el) => `${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className} "${(el.textContent || '').trim().slice(0, 24)}"`
  if (document.documentElement.scrollWidth > innerWidth) found.push(`sideways scroll ${document.documentElement.scrollWidth}`)
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgba = (c) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data] }
  const light = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  for (const el of document.querySelectorAll('button, input:not([hidden]), select, textarea, a')) {
    const r = el.getBoundingClientRect()
    if (r.width < 47.5 || r.height < 47.5) found.push(`touch ${Math.round(r.width)}x${Math.round(r.height)} ${label(el)}`)
  }
  for (const el of document.querySelectorAll('.amount')) {
    const range = document.createRange()
    range.selectNodeContents(el)
    const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top / 8)))
    if (tops.size > 1) found.push(`amount wraps ${label(el)}`)
  }
  for (const el of document.querySelectorAll('#root *')) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    if (!own || el.closest(':disabled') || el.tagName === 'OPTION') continue
    let node = el
    let back = [0, 0, 0, 0]
    while (node && back[3] < 255) { back = rgba(getComputedStyle(node).backgroundColor); node = node.parentElement }
    const [a, b] = [light(rgba(getComputedStyle(el).color)), light(back)].sort((x, y) => y - x)
    const ratio = (a + 0.05) / (b + 0.05)
    if (ratio < 4.5) found.push(`contrast ${ratio.toFixed(2)} ${label(el)}`)
  }
  return found
}

// `npm run shots -- khata reports` checks only those screens.
const only = process.argv.slice(2)
const wanted = Object.entries(steps).filter(([name]) => !only.length || only.includes(name))

let problems = 0
await Promise.all(looks.map(async (look) => {
  const context = await browser.newContext({ viewport: { width: look.width, height: look.height }, deviceScaleFactor: 2, colorScheme: look.scheme })
  await Promise.all([0, 1, 2].map(async (part) => {
  for (const [name, go] of wanted.filter((_, i) => i % 3 === part)) {
    const page = await context.newPage()
    page.on('pageerror', (e) => { problems++; console.log(`${look.name} ${name}: ${e.message}`) })
    await page.goto(`${base}?lang=${look.lang}${['empty', 'khatafirst'].includes(name) ? '&empty' : ''}`)
    await page.locator('.cover').waitFor({ timeout: 30000 })
    page.setDefaultTimeout(8000)
    await page.addStyleTag({ content: `html{font-size:${look.text * 100}%}` })
    try { await go(page, look.lang) } catch (e) { problems++; console.log(`${look.name} ${name}: ${e.message.split('\n')[0]}`) }
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(400)
    for (const text of await page.evaluate(measure)) { problems++; console.log(`${look.name} ${name}: ${text}`) }
    // A taller window instead of a full page picture, so the bottom bar stays at the bottom.
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    await page.setViewportSize({ width: look.width, height: Math.max(look.height, height) })
    await page.screenshot({ path: `${out}/${look.name}-${name}.png` })
    await page.close()
  }
  }))
  await context.close()
}))
await browser.close()
await server.close()
console.log(`Shots done, ${problems} problems`)
process.exit(problems ? 1 : 0)
