import { seededRandom } from '../../components/effects/vortex/tunnel'

// Bit-reversed traversal keeps every prefix distributed over the entire mask.
// Shuffle small runs first to break the regular bands of a raster scan.
function progressiveOrder(data: Uint32Array, start: number, count: number, random: () => number) {
  for (let block = start; block < start + count; block += 16) {
    for (let i = Math.min(block + 16, start + count) - 1; i > block; i--) {
      const j = block + Math.floor(random() * (i - block + 1))
      const temp = data[j]!
      data[j] = data[i]!
      data[i] = temp
    }
  }
  const stride = 2 ** Math.ceil(Math.log2(Math.max(1, count)))
  let next = 0
  return () => {
    const pixel = data[start + next]!
    do {
      let bit = stride >>> 1
      while (next & bit) {
        next ^= bit
        bit >>>= 1
      }
      next |= bit
    } while (next >= count)
    return pixel
  }
}

export function createNameSamples(capacity: number, pad: number) {
  const positions = new Float32Array(capacity * 3)
  // Two orders share one vertex buffer. Dissolve uses a progressive prefix,
  // hover uses a short contiguous window into the x-sorted outline.
  const indices = capacity < 65536 ? new Uint16Array(capacity * 2) : new Uint32Array(capacity * 2)
  let pixels = new Uint32Array(0)
  let columns = new Uint32Array(1)
  let coverage = new Uint32Array(0)
  let bandsPerPixel = 1
  let width = 0
  let count = 0
  let edgeCount = 0
  let spacing = 1
  const range = { start: 0, count: 0 }

  function sample(alpha: Uint8ClampedArray, w: number, h: number, budget: number) {
    width = w
    count = edgeCount = 0
    const limit = Math.min(capacity, Math.floor(budget))
    if (!w || !h || limit <= 0) return
    const step = Math.max(1, Math.floor(Math.sqrt(w * h / (limit * 4))))
    const cells = Math.ceil(w / step) * Math.ceil(h / step)
    if (pixels.length < cells) pixels = new Uint32Array(cells)
    if (columns.length < w + 1) columns = new Uint32Array(w + 1)
    else columns.fill(0, 0, w + 1)
    if (coverage.length < w) coverage = new Uint32Array(w)
    else coverage.fill(0, 0, w)
    bandsPerPixel = 32 / h
    const random = seededRandom(237)
    const margin = Math.min(5, Math.max(1, Math.round((h - 2 * pad) * 0.025)))
    const ink = (i: number) => alpha[4 * i + 3]! > 90
    let edges = 0
    let fillStart = cells
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const px = x + Math.floor(random() * step)
        const py = y + Math.floor(random() * step)
        const i = py * w + px
        if (px >= w || py >= h || !ink(i)) continue
        const inside = px >= margin && px < w - margin && py >= margin && py < h - margin
          && ink(i - margin) && ink(i + margin) && ink(i - w * margin) && ink(i + w * margin)
        if (inside) pixels[--fillStart] = i
        else pixels[edges++] = i
      }
    }

    const fill = cells - fillStart
    count = Math.min(limit, edges + fill)
    if (!count) return
    spacing = step * Math.sqrt((edges + fill) / count)
    edgeCount = Math.min(edges, Math.max(Math.round(count * 0.4), count - fill))
    const edge = progressiveOrder(pixels, 0, edges, random)
    const interior = progressiveOrder(pixels, fillStart, fill, random)
    let edgeId = 0
    let interiorId = edgeCount
    for (let i = 0; i < count; i++) {
      const outline = edgeId * count < (i + 1) * edgeCount
      const pixel = outline ? edge() : interior()
      const id = outline ? edgeId++ : interiorId++
      const x = pixel % w
      const y = Math.floor(pixel / w)
      positions[id * 3] = x + 0.5 - pad
      positions[id * 3 + 1] = y + 0.5 - pad
      positions[id * 3 + 2] = random()
      indices[i] = id
      if (outline) {
        columns[x]!++
        coverage[x]! |= 1 << Math.floor((y + 0.5) * bandsPerPixel)
      }
    }

    // Counting sort makes pointer lookups independent of the total glyph area.
    for (let x = 1; x <= w; x++) columns[x]! += columns[x - 1]!
    for (let id = 0; id < edgeCount; id++) {
      const x = Math.floor(positions[id * 3]! + pad)
      indices[capacity + --columns[x]!] = id
    }
  }

  function hoverRange(x: number, y: number, radius: number, limit: number) {
    range.start = capacity
    range.count = 0
    if (!edgeCount || limit <= 0) return range
    let left = Math.max(0, Math.floor(x + pad - radius))
    let right = Math.min(width, Math.ceil(x + pad + radius))
    // One bit per vertical band avoids drawing the upper line while the
    // pointer rests in the empty space after JHA.
    const top = Math.max(0, Math.floor((y + pad - radius) * bandsPerPixel))
    const bottom = Math.min(31, Math.floor((y + pad + radius) * bandsPerPixel))
    if (top > bottom) return range
    const bands = (-1 << top) & (-1 >>> (31 - bottom))
    while (left < right && !(coverage[left]! & bands)) left++
    while (right > left && !(coverage[right - 1]! & bands)) right--
    if (left >= right) return range
    const start = columns[left]!
    const end = columns[right]!
    const center = columns[Math.max(left, Math.min(right, Math.round(x + pad)))]!
    range.count = Math.min(end - start, Math.floor(limit))
    range.start += Math.max(start, Math.min(end - range.count, center - (range.count >> 1)))
    return range
  }

  return {
    positions, indices, sample, hoverRange,
    get count() { return count },
    get edgeCount() { return edgeCount },
    get spacing() { return spacing },
  }
}
