// Fails when app text or docs contain an em dash or stock marketing words.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, extname } from 'node:path'

const root = process.cwd()
const targets = ['README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'index.html', 'package.json', 'src', 'docs', 'scripts', '.claude/skills', '.github']
const extensions = new Set(['.md', '.html', '.ts', '.tsx', '.css', '.json', '.svg', '.xml', '.yml', '.mjs'])
const self = join('scripts', 'check-text.mjs')

const dashes = /[\u2014\u2015]|&mdash;|&#8212;|&#x2014;|\\u2014/i
const words = /\b(seamless(ly)?|effortless(ly)?|supercharge|unleash|revolutioni[sz]e|game[- ]chang(er|ing)|cutting[- ]edge|delve|elevate your|unlock the|empower(s|ing)?|robust|next[- ]level|blazing(ly)?[- ]fast)\b/i

function* files(path) {
  const info = statSync(path, { throwIfNoEntry: false })
  if (!info) return
  if (info.isDirectory()) for (const name of readdirSync(path)) yield* files(join(path, name))
  else if (extensions.has(extname(path))) yield path
}

let count = 0
let problems = 0
for (const target of targets) {
  for (const file of files(join(root, target))) {
    const name = relative(root, file)
    if (name === self) continue
    count++
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      const reason = dashes.test(line) ? 'em dash' : line.match(words)?.[0]
      if (!reason) return
      problems++
      console.error(`${name}:${i + 1}: ${reason}`)
    })
  }
}
console.log(`Text check: ${count} files, ${problems} problems`)
process.exit(problems ? 1 : 0)
