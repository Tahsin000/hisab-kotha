// Writes the three Lottie files in src/animations. Colours are placeholders, CSS sets the real ones.
import { mkdirSync, writeFileSync } from 'node:fs'

const FPS = 30
const still = (k) => ({ a: 0, k })
const ease = { i: { x: [0.3], y: [1] }, o: { x: [0.3], y: [0] } }
const move = (...frames) => ({ a: 1, k: frames.map(([t, s], i) => ({ t, s: [s].flat(), ...(i < frames.length - 1 && ease) })) })
const place = (x = 0, y = 0) => ({ ty: 'tr', p: still([x, y]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) })
const stroke = (w) => ({ ty: 'st', c: still([0, 0, 0, 1]), o: still(100), w: still(w), lc: 2, lj: 2 })
const line = (points, closed = false) => ({
  ty: 'sh', ks: still({ c: closed, v: points, i: points.map(() => [0, 0]), o: points.map(() => [0, 0]) }),
})
const draw = (from, to) => ({ ty: 'tm', s: still(0), e: move([from, 0], [to, 100]), o: still(0), m: 1 })
const group = (...it) => ({ ty: 'gr', it: [...it, place()] })
const layer = (ind, size, length, shapes, change = {}) => ({
  ddd: 0, ind, ty: 4, nm: `shape ${ind}`, sr: 1, ip: 0, op: length, st: 0, bm: 0, shapes,
  ks: { o: still(100), r: still(0), p: still([size / 2, size / 2, 0]), a: still([size / 2, size / 2, 0]), s: still([100, 100, 100]), ...change },
})
const file = (name, size, length, layers) => {
  mkdirSync('src/animations', { recursive: true })
  writeFileSync(`src/animations/${name}.json`, JSON.stringify({ v: '5.7.0', fr: FPS, ip: 0, op: length, w: size, h: size, nm: name, ddd: 0, assets: [], layers }) + '\n')
}

// Listening: two rings leave the microphone button, one after the other
const ring = (ind, start) => {
  const wrap = (t) => t + start
  return layer(ind, 104, 90, [group({ ty: 'el', p: still([52, 52]), s: still([72, 72]) }, stroke(2.5))], {
    s: move([wrap(0), [100, 100, 100]], [wrap(45), [138, 138, 100]]),
    o: move([wrap(0), 80], [wrap(45), 0]),
  })
}
file('listening', 104, 90, [ring(1, 0), ring(2, 45)])

// Saved: a tick is written like a pen stroke
file('saved', 24, 24, [layer(1, 24, 24, [group(line([[5, 12.5], [10, 17.5], [19.5, 7]]), draw(2, 16), stroke(2.4))])])

// Empty: a ledger is drawn, then its spine is stitched
const cover = line([[24, 14], [74, 14], [74, 82], [24, 82]], true)
const stitches = [0, 1, 2, 3, 4].map((n) => group(line([[35, 22 + n * 12], [35, 28 + n * 12]]), draw(26 + n * 6, 32 + n * 6), stroke(3)))
file('empty', 96, 66, [layer(1, 96, 66, [group(cover, draw(0, 28), stroke(3)), ...stitches])])
