// Draws the README cover and Download button. The phone pictures are real screenshots from docs/images.
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const data = (path, type) => `data:${type};base64,${readFileSync(path).toString('base64')}`
const fonts = 'node_modules/@fontsource-variable/anek-bangla/files/anek-bangla'
const face = (part, range) => `@font-face{font-family:Anek;font-weight:100 800;src:url(${data(`${fonts}-${part}-wght-normal.woff2`, 'font/woff2')});unicode-range:${range}}`
const base = `${face('bengali', 'U+0951-0952,U+0964-0965,U+0980-09FE,U+200C-200D,U+25CC')}${face('latin', 'U+0000-00FF,U+2000-206F')}
*{margin:0;box-sizing:border-box}body{font-family:Anek;color:#fff}`
const shot = (name) => data(`docs/images/${name}.png`, 'image/png')

const cover = `<style>${base}
body{width:1280px;height:640px;background:#145C45;overflow:hidden;position:relative}
.thread{position:absolute;left:56px;top:0;bottom:0;width:4px;background:repeating-linear-gradient(#fff 0 22px,transparent 22px 38px)}
.words{position:absolute;left:112px;top:0;bottom:0;width:500px;display:flex;flex-direction:column;justify-content:center}
.logo{width:104px;height:104px;margin:0 0 20px -22px}
h1{font-size:88px;line-height:100px;font-weight:600}
h2{font-size:34px;line-height:44px;font-weight:500}
p{font-size:25px;line-height:36px;margin-top:20px;color:#D3E5DD}
.phone{position:absolute;width:290px;border-radius:26px;border:7px solid #0C2A20;background:#0C2A20;overflow:hidden}
.phone img{display:block;width:100%}
</style><div class="thread"></div>
<div class="words"><img class="logo" src="${data('docs/brand/logo-512.png', 'image/png')}"><h1>হিসাব কথা</h1><h2>Hisab Kotha</h2><p>মুখে বলুন, খরচ লেখা হয়ে যাবে।<br>হিসাব থাকবে আপনার ফোনেই।</p></div>
<div class="phone" style="left:640px;top:56px"><img src="${shot('home')}"></div>
<div class="phone" style="left:954px;top:112px"><img src="${shot('review')}"></div>`

const button = `<style>${base}body{width:280px;height:56px}
div{height:56px;border-radius:10px;background:#145C45;display:flex;align-items:center;justify-content:center;gap:10px;font-size:20px;font-weight:600}</style>
<div><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>Download APK</div>`

const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-lcd-text'] })
for (const [name, html, width, height] of [['cover', cover, 1280, 640], ['download', button, 280, 56]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 })
  await page.setContent(html)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `docs/images/${name}.png`, omitBackground: true })
}
await browser.close()
