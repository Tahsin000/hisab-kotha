// Draws the README Download button, and the cover when Blender's Python module is available.
// Cover: python -m venv .cover/venv, install bpy 5.0.1 in it, then set BLENDER_PYTHON to that python.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const font = readFileSync('node_modules/@fontsource-variable/anek-bangla/files/anek-bangla-latin-wght-normal.woff2').toString('base64')
const button = `<style>@font-face{font-family:Anek;font-weight:100 800;src:url(data:font/woff2;base64,${font})}
*{margin:0;box-sizing:border-box}body{font-family:Anek;color:#fff;width:280px;height:56px}
div{height:56px;border-radius:10px;background:#145C45;display:flex;align-items:center;justify-content:center;gap:10px;font-size:20px;font-weight:600}</style>
<div><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F2B63C" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>Download APK</div>`

const python = process.env.BLENDER_PYTHON
const work = resolve('.cover')
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-lcd-text'] })
const page = await browser.newPage({ viewport: { width: 280, height: 56 }, deviceScaleFactor: 2 })
await page.setContent(button)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: 'docs/images/download.png', omitBackground: true })

if (python) {
  mkdirSync(work, { recursive: true })
  execFileSync(python, ['scripts/cover/assets.py', work], { stdio: 'inherit' })
  copyFileSync('scripts/cover/page.html', `${work}/page.html`)
  copyFileSync('docs/images/home.png', `${work}/screen.png`)
  const paper = await browser.newPage({ viewport: { width: 3600, height: 2500 } })
  await paper.goto(pathToFileURL(`${work}/page.html`).href)
  await paper.evaluate(() => document.fonts.ready)
  await paper.screenshot({ path: `${work}/page.png` })
  execFileSync(python, ['scripts/cover/scene.py', work, `${work}/cover.png`, '2560', '96'], { stdio: 'inherit' })
  const photo = await browser.newPage({ viewport: { width: 2560, height: 1280 } })
  await photo.goto(pathToFileURL(`${work}/cover.png`).href)
  await photo.screenshot({ path: 'docs/images/cover.jpg', type: 'jpeg', quality: 88 })
} else console.log('Button drawn. Cover skipped: BLENDER_PYTHON is not set.')
await browser.close()
