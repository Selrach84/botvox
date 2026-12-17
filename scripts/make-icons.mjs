// Draws the BOTVOX mark straight into PNG bytes. No image library, no placeholder.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
mkdirSync(OUT, { recursive: true })

const crcTable = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function png(width, height, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const lerp = (a, b, t) => a + (b - a) * t
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]

/** Rounded-rect coverage with 3x3 supersampling, so edges are smooth, not jagged. */
function rrectCoverage(px, py, x, y, w, h, r) {
  let hits = 0
  for (let sy = 0; sy < 3; sy++) {
    for (let sx = 0; sx < 3; sx++) {
      const fx = px + (sx + 0.5) / 3
      const fy = py + (sy + 0.5) / 3
      if (fx < x || fy < y || fx > x + w || fy > y + h) continue
      const cx = Math.min(Math.max(fx, x + r), x + w - r)
      const cy = Math.min(Math.max(fy, y + r), y + h - r)
      const dx = fx - cx, dy = fy - cy
      if (dx * dx + dy * dy <= r * r + 1e-9) hits++
    }
  }
  return hits / 9
}

function circleCoverage(px, py, cx, cy, r) {
  let hits = 0
  for (let sy = 0; sy < 3; sy++) {
    for (let sx = 0; sx < 3; sx++) {
      const dx = px + (sx + 0.5) / 3 - cx
      const dy = py + (sy + 0.5) / 3 - cy
      if (dx * dx + dy * dy <= r * r) hits++
    }
  }
  return hits / 9
}

const TEAL = [0, 181, 163]
const VIOLET = [124, 92, 255]
const INK = [4, 8, 14]
const BG = [11, 14, 20]

function draw(size, maskable) {
  const buf = Buffer.alloc(size * size * 4)
  const u = size / 32
  const pad = maskable ? 4.6 * u : 0
  const put = (i, rgb, a) => {
    const dr = buf[i], dg = buf[i + 1], db = buf[i + 2], da = buf[i + 3] / 255
    const na = a + da * (1 - a)
    if (na <= 0) return
    buf[i] = Math.round((rgb[0] * a + dr * da * (1 - a)) / na)
    buf[i + 1] = Math.round((rgb[1] * a + dg * da * (1 - a)) / na)
    buf[i + 2] = Math.round((rgb[2] * a + db * da * (1 - a)) / na)
    buf[i + 3] = Math.round(na * 255)
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      // backing plate
      const plate = maskable
        ? 1
        : rrectCoverage(x, y, 0, 0, size, size, 7 * u)
      if (plate > 0) put(i, BG, plate)

      // speech bubble body
      const bx = 3 * u + pad, by = 4.5 * u + pad
      const bw = size - 2 * (3 * u + pad), bh = (19 / 32) * (size - 2 * pad)
      const body = rrectCoverage(x, y, bx, by, bw, bh, 6.5 * u * (1 - pad / size))
      // tail
      const tail = rrectCoverage(x, y, 10.5 * u + pad * 0.8, by + bh - 1.2 * u, 5.4 * u, 5.2 * u, 1.6 * u)
      const grad = mix(TEAL, VIOLET, Math.min(1, (x + y) / (2 * size)))
      if (body > 0) put(i, grad, body)
      if (tail > 0) put(i, grad, tail * 0.98)

      // eyes + antenna
      const cxl = bx + bw * 0.34, cxr = bx + bw * 0.66, cy = by + bh * 0.5
      const eyeL = circleCoverage(x, y, cxl, cy, 2 * u * (1 - pad / (size * 1.6)))
      const eyeR = circleCoverage(x, y, cxr, cy, 2 * u * (1 - pad / (size * 1.6)))
      if (eyeL > 0) put(i, INK, eyeL)
      if (eyeR > 0) put(i, INK, eyeR)
      const ant = rrectCoverage(x, y, size / 2 - 0.85 * u, by - 2.2 * u, 1.7 * u, 3.2 * u, 0.85 * u)
      const dot = circleCoverage(x, y, size / 2, by - 2.6 * u, 1.3 * u)
      if (ant > 0) put(i, grad, ant)
      if (dot > 0) put(i, grad, dot)
    }
  }
  return buf
}

const targets = [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['icon-maskable-512.png', 512, true],
]

for (const [name, size, maskable] of targets) {
  const file = join(OUT, name)
  writeFileSync(file, png(size, size, draw(size, maskable)))
  console.log(`wrote ${name} (${size}x${size}${maskable ? ', maskable' : ''})`)
}
