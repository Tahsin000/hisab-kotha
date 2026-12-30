// Draws the Android icon and splash images from the SVG files in docs/brand.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const res = 'android/app/src/main/res'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
async function png(svg, size, path) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${readFileSync(`docs/brand/${svg}.svg`, 'utf8')}`)
  await page.screenshot({ path, omitBackground: true })
}
for (const [name, scale] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  mkdirSync(`${res}/mipmap-${name}`, { recursive: true })
  mkdirSync(`${res}/drawable-${name}`, { recursive: true })
  await png('icon-foreground', 108 * scale, `${res}/mipmap-${name}/ic_launcher_foreground.png`)
  await png('icon-monochrome', 108 * scale, `${res}/mipmap-${name}/ic_launcher_monochrome.png`)
  await png('icon-foreground', 288 * scale, `${res}/drawable-${name}/splash_icon.png`)
}
await png('logo', 512, 'docs/brand/logo-512.png')
await browser.close()

mkdirSync(`${res}/mipmap-anydpi-v26`, { recursive: true })
writeFileSync(`${res}/mipmap-anydpi-v26/ic_launcher.xml`, `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/brand" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`)
