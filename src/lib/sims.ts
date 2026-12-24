/**
 * The rules behind the simulations: where the sun is, what the moon looks like,
 * which way water runs, which biome grows where. No drawing here, so all of it
 * can be tested. Everything is rounded for children.
 */
import { geoContains, geoDistance, type GeoPermissibleObjects } from 'd3-geo'

const RAD = Math.PI / 180
export const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Any angle as -180 to 180 */
export const wrap180 = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180

// ── Sun, day and night ───────────────────────────────────────────

export const TILT = 23.4

/** How high the sun is, in degrees, seen from a place. Below 0 it is night. */
export function sunHeight(lon: number, lat: number, sunLon: number, sunLat: number): number {
  const h = wrap180(lon - sunLon) * RAD
  const s =
    Math.sin(lat * RAD) * Math.sin(sunLat * RAD) + Math.cos(lat * RAD) * Math.cos(sunLat * RAD) * Math.cos(h)
  return Math.asin(clamp(s, -1, 1)) / RAD
}

export type DayPart = 'night' | 'sunrise' | 'day' | 'sunset'

/** Night, sunrise, day or sunset at a place. Morning is when the sun is still to the east. */
export function dayPart(lon: number, lat: number, sunLon: number, sunLat: number): DayPart {
  const high = sunHeight(lon, lat, sunLon, sunLat)
  if (high > 9) return 'day'
  if (high < -9) return 'night'
  // Near the poles the sun can circle just above or below the edge without rising or setting.
  if (90 - Math.abs(lat) < Math.abs(sunLat)) return high >= 0 ? 'day' : 'night'
  return wrap180(lon - sunLon) < 0 ? 'sunrise' : 'sunset'
}

// ── The year ─────────────────────────────────────────────────────

export const YEAR = 365
/** Day of the year of the June solstice, when the north leans straight at the sun */
const JUNE = 172
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

export function monthOf(day: number): number {
  let d = ((day % YEAR) + YEAR) % YEAR
  for (let m = 0; m < 12; m++) {
    if (d < MONTH_DAYS[m]) return m
    d -= MONTH_DAYS[m]
  }
  return 11
}

export type Season = 'Winter' | 'Spring' | 'Summer' | 'Fall'
const NORTH: Season[] = ['Winter', 'Spring', 'Summer', 'Fall']

export function seasonOf(day: number, half: 'north' | 'south'): Season {
  // December, January and February are the northern winter.
  const i = Math.floor(((monthOf(day) + 1) % 12) / 3)
  return NORTH[half === 'north' ? i : (i + 2) % 4]
}

/**
 * Where Earth is on its orbit, as a screen angle (0 = right, going down is
 * positive). The axis always leans to the right, so June is on the left of the
 * sun and Earth goes around the way it does seen from above the North Pole.
 */
export function orbitAngle(day: number): number {
  return Math.PI - ((day - JUNE) / YEAR) * 2 * Math.PI
}
export function dayFromOrbit(angle: number): number {
  const d = JUNE + ((Math.PI - angle) / (2 * Math.PI)) * YEAR
  return ((d % YEAR) + YEAR) % YEAR
}

// ── The moon ─────────────────────────────────────────────────────

export const MOON_DAYS = 29.5

/** What the moon looks like at an angle from the sun: 0 = same side as the sun, 180 = opposite side. */
export function moonName(angle: number): string {
  const a = ((angle % 360) + 360) % 360
  const off = Math.min(a, 360 - a)
  if (off < 14) return 'New moon'
  if (off > 166) return 'Full moon'
  if (off < 78) return 'Crescent moon'
  if (off <= 102) return 'Half moon'
  return 'Almost full'
}

/** The lit part of the moon as an SVG path around (0,0), seen from the Northern Hemisphere. */
export function moonPath(angle: number, r: number): string {
  const a = ((angle % 360) + 360) % 360
  const waxing = a <= 180
  const c = Math.cos(a * RAD)
  const rx = Math.abs(c) * r
  const side = waxing ? 1 : 0
  // The round edge on the lit side, then back along the line between light and dark.
  const back = c > 0 ? 1 - side : side
  return `M0,${-r} A${r},${r} 0 0 ${side} 0,${r} A${rx.toFixed(2)},${r} 0 0 ${back} 0,${-r} Z`
}

// ── Clocks ───────────────────────────────────────────────────────

export const wrapHour = (h: number) => ((h % 24) + 24) % 24

export function hourLabel(h: number): string {
  const r = Math.floor(wrapHour(h) + 0.01)
  if (r === 0) return '12 midnight'
  if (r === 12) return '12 noon'
  return `${r % 12} ${r < 12 ? 'AM' : 'PM'}`
}

/** What a child is probably doing at this hour. */
export function doingAt(h: number): { icon: string; word: string } {
  const r = Math.floor(wrapHour(h) + 0.01)
  if (r < 7 || r >= 21) return { icon: '😴', word: 'Sleeping' }
  if (r < 9) return { icon: '🥣', word: 'Breakfast' }
  if (r === 12) return { icon: '🥪', word: 'Lunch' }
  if (r < 15) return { icon: '🏫', word: 'School' }
  if (r < 18) return { icon: '⚽', word: 'Playing' }
  return { icon: '🍝', word: 'Dinner' }
}

// ── Weather and climate ──────────────────────────────────────────

export type ClimatePlace = 'rainforest' | 'desert' | 'seasons' | 'polar'
type Sky = { icon: string; word: string; weight: number }

export const CLIMATE_DAYS: Record<ClimatePlace, Sky[]> = {
  rainforest: [
    { icon: '🌧️', word: 'Hot and rainy', weight: 70 },
    { icon: '☀️', word: 'Hot and sunny', weight: 18 },
    { icon: '☁️', word: 'Warm and cloudy', weight: 12 },
  ],
  desert: [
    { icon: '☀️', word: 'Dry and sunny', weight: 91 },
    { icon: '💨', word: 'Dry and windy', weight: 7 },
    { icon: '🌧️', word: 'A little rain!', weight: 2 },
  ],
  seasons: [
    { icon: '☀️', word: 'Sunny', weight: 34 },
    { icon: '☁️', word: 'Cloudy', weight: 28 },
    { icon: '🌧️', word: 'Rainy', weight: 24 },
    { icon: '💨', word: 'Windy', weight: 14 },
  ],
  polar: [
    { icon: '❄️', word: 'Freezing and snowy', weight: 45 },
    { icon: '💨', word: 'Freezing and windy', weight: 30 },
    { icon: '☀️', word: 'Sunny, but freezing', weight: 25 },
  ],
}

/** One day's weather in a place; `r` is a random number from 0 to 1. */
export function weatherDay(place: ClimatePlace, r: number): Sky {
  const list = CLIMATE_DAYS[place]
  let left = r * list.reduce((n, s) => n + s.weight, 0)
  for (const s of list) {
    left -= s.weight
    if (left < 0) return s
  }
  return list[0]
}

export const KILI_FEET = 19341

/** Rough air temperature on Kilimanjaro: warm at the bottom, below freezing on top. */
export function kiliTemp(feet: number): number {
  return Math.round(82 - (feet / 1000) * 3.2)
}
/** What grows there, after NASA's zones of Kilimanjaro. */
export function kiliZone(feet: number): { icon: string; name: string; wear: string } {
  if (feet < 6000) return { icon: '🦒', name: 'Hot grassland and farms', wear: '👕' }
  if (feet < 9200) return { icon: '🐒', name: 'Rainy forest', wear: '👕' }
  if (feet < 13100) return { icon: '🌿', name: 'Cool, with low bushes', wear: '🧥' }
  if (feet < 16400) return { icon: '🪨', name: 'Cold, bare rock', wear: '🧥' }
  return { icon: '❄️', name: 'Freezing, with snow and ice', wear: '🧤' }
}

/** Sound needs about 5 seconds to go one mile (NOAA). */
export const thunderDelay = (miles: number) => miles * 5

export type HurricaneSpot = 'warm' | 'cool' | 'land'
/** Hurricanes grow over warm sea and fade over land or cool water. Strength is 0 to 5. */
export function hurricaneStep(strength: number, spot: HurricaneSpot, seconds: number): number {
  const rate = spot === 'warm' ? 0.9 : spot === 'cool' ? -0.7 : -1.3
  return clamp(strength + rate * seconds, 0, 5)
}
/** Roughly where the Atlantic is warm enough (about 80°F) in hurricane season. */
export const WARM_SEA_TO = 30

// ── Inside Earth ─────────────────────────────────────────────────

export const EARTH_MILES = 3959

export function layerAt(miles: number): 'Crust' | 'Mantle' | 'Core' {
  if (miles < 25) return 'Crust'
  return miles < 1800 ? 'Mantle' : 'Core'
}

/**
 * Two stuck plates: pulling builds up strain until they slip all at once.
 * Gives the new strain and how far they slipped.
 */
export function stickSlip(strain: number, pull: number, limit = 40): { strain: number; slip: number } {
  const next = strain + pull
  return Math.abs(next) >= limit ? { strain: 0, slip: next } : { strain: next, slip: 0 }
}

// ── Biomes ───────────────────────────────────────────────────────

export type MadeBiome = 'rainforest' | 'desert' | 'grassland' | 'tundra' | 'taiga' | 'polar' | 'forest'

/** Which biome grows with this much heat and rain (both 0 to 1). */
export function biomeFor(heat: number, rain: number): MadeBiome {
  if (heat < 0.16) return 'polar'
  if (heat < 0.34) return 'tundra'
  if (rain < 0.26) return 'desert'
  if (heat < 0.52) return rain < 0.44 ? 'grassland' : 'taiga'
  if (rain < 0.58) return 'grassland'
  return heat < 0.72 ? 'forest' : 'rainforest'
}

/** How much of the rain gets past a mountain (0 = low hills, 1 = very tall). */
export function rainShadow(height: number): { front: number; behind: number } {
  const blocked = clamp((height - 0.2) / 0.55, 0, 1)
  return { front: 0.35 + 0.65 * blocked, behind: 1 - blocked }
}

// ── Water running downhill ───────────────────────────────────────

export type Land = { w: number; h: number; height: Float32Array }
export type Water = {
  /** Which cell each cell's water runs to, -1 at the sea */
  to: Int32Array
  /** How many cells' rain comes through here */
  flow: Float32Array
  /** How deep a lake stands here */
  lake: Float32Array
}
export const SEA_LEVEL = 0.12

/** A gentle slope from hills in the north down to the sea in the south. */
export function newLand(w: number, h: number): Land {
  const height = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const bumps =
        Math.sin(x * 0.55 + y * 0.2) * 0.02 + Math.sin(x * 0.23 - y * 0.41) * 0.025 + Math.sin((x + y) * 1.7) * 0.006
      const coast = Math.sin(x * 0.32) * 1.1
      height[y * w + x] = clamp(0.46 - ((y + coast) / h) * 0.42 + bumps, 0, 1)
    }
  }
  return { w, h, height }
}

/** Push the land up (or down) in a round bump, like a finger in sand. */
export function pushLand(land: Land, cx: number, cy: number, by: number, r = 3.4): void {
  const { w, h, height } = land
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) {
      const d = Math.hypot(x - cx, y - cy) / r
      if (d < 1) height[y * w + x] = clamp(height[y * w + x] + by * (1 - d * d), 0, 1)
    }
  }
}

/**
 * Where rain falling everywhere ends up. Works outward from the sea, always
 * taking the lowest cell next, so water in a hollow fills it (a lake) and
 * then spills over its lowest edge.
 */
export function runWater(land: Land): Water {
  const { w, h, height } = land
  const n = w * h
  const to = new Int32Array(n).fill(-1)
  const level = new Float32Array(n)
  const seen = new Uint8Array(n)
  const order: number[] = []
  const heap: number[] = []
  const less = (a: number, b: number) => level[a] < level[b]
  const push = (i: number) => {
    heap.push(i)
    let k = heap.length - 1
    while (k > 0) {
      const p = (k - 1) >> 1
      if (!less(heap[k], heap[p])) break
      ;[heap[k], heap[p]] = [heap[p], heap[k]]
      k = p
    }
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      heap[0] = last
      let k = 0
      for (;;) {
        const l = k * 2 + 1
        let m = k
        if (l < heap.length && less(heap[l], heap[m])) m = l
        if (l + 1 < heap.length && less(heap[l + 1], heap[m])) m = l + 1
        if (m === k) break
        ;[heap[k], heap[m]] = [heap[m], heap[k]]
        k = m
      }
    }
    return top
  }
  // The sea: low land joined to the bottom edge, and the bottom edge itself.
  // A deep hole dug inland isn't joined to it, so it fills up as a lake.
  const sea: number[] = []
  const flood = (i: number) => {
    seen[i] = 1
    level[i] = height[i]
    sea.push(i)
    push(i)
  }
  for (let i = n - w; i < n; i++) flood(i)
  for (let k = 0; k < sea.length; k++) {
    const x = sea[k] % w
    const y = (sea[k] - x) / w
    for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
        const j = ny * w + nx
        if (!seen[j] && height[j] <= SEA_LEVEL) flood(j)
      }
    }
  }
  while (heap.length) {
    const i = pop()
    order.push(i)
    const x = i % w
    const y = (i - x) / w
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx
        const ny = y + dy
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue
        const j = ny * w + nx
        if (seen[j]) continue
        seen[j] = 1
        to[j] = i
        level[j] = Math.max(height[j], level[i] + 1e-5)
        push(j)
      }
    }
  }
  const flow = new Float32Array(n).fill(1)
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k]
    if (to[i] >= 0) flow[to[i]] += flow[i]
  }
  const lake = new Float32Array(n)
  for (let i = 0; i < n; i++) lake[i] = to[i] < 0 ? 0 : Math.max(0, level[i] - height[i] - 0.004)
  return { to, flow, lake }
}

// ── Riding along a river, a range or a trade route ───────────────

type XY = [number, number]

/** A smooth course through the points, as `n + 1` evenly timed spots (same curve as the drawn river). */
export function smoothCourse(pts: XY[], perLeg = 14): XY[] {
  if (pts.length < 2) return pts
  const out: XY[] = [pts[0]]
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[Math.min(i + 2, pts.length - 1)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    for (let k = 1; k <= perLeg; k++) {
      const t = k / perLeg
      const u = 1 - t
      out.push([0, 1].map((a) => u * u * u * p1[a] + 3 * u * u * t * c1[a] + 3 * u * t * t * c2[a] + t * t * t * p2[a]) as XY)
    }
  }
  return out
}

/** A gentle arc between two spots, like the dashed trips on the maps. */
export function arcCourse(a: XY, b: XY, n = 40): XY[] {
  const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.25]
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = k / n
    const u = 1 - t
    return [0, 1].map((i) => u * u * a[i] + 2 * u * t * m[i] + t * t * b[i]) as XY
  })
}

/** Distance travelled at each spot of a course, from 0 to 1. */
export function courseMarks(course: XY[]): number[] {
  const at = [0]
  for (let i = 1; i < course.length; i++) {
    at.push(at[i - 1] + Math.hypot(course[i][0] - course[i - 1][0], course[i][1] - course[i - 1][1]))
  }
  const total = at[at.length - 1] || 1
  return at.map((d) => d / total)
}

export function alongCourse(course: XY[], marks: number[], t: number): XY {
  const k = clamp(t, 0, 1)
  let i = marks.findIndex((m) => m >= k)
  if (i < 0) i = marks.length - 1
  if (i === 0) return course[0]
  const f = (k - marks[i - 1]) / (marks[i] - marks[i - 1] || 1)
  return [mix(course[i - 1][0], course[i][0], f), mix(course[i - 1][1], course[i][1], f)]
}

/**
 * The spot on the course nearest a finger. It only looks a little ahead of and
 * behind where the boat is, so the boat follows bends instead of jumping them.
 */
export function followFinger(course: XY[], marks: number[], t: number, finger: XY, reach = 0.16): number {
  let best = t
  let bestD = Infinity
  for (let i = 0; i < course.length; i++) {
    if (Math.abs(marks[i] - t) > reach) continue
    const d = Math.hypot(course[i][0] - finger[0], course[i][1] - finger[1])
    if (d < bestD) {
      bestD = d
      best = marks[i]
    }
  }
  return best
}

/** When along the line (0 to 1) each place is first reached; places it only skirts count where it comes closest. */
export function reachedAt(
  line: LonLat[],
  places: { id: string; shape?: GeoPermissibleObjects; at?: LonLat | null }[],
): { id: string; t: number }[] {
  const course = smoothCourse(line as XY[], 8)
  const marks = courseMarks(course)
  return places
    .map(({ id, shape, at }) => {
      if (shape) {
        const inside = course.findIndex((p) => geoContains(shape as never, p))
        if (inside >= 0) return { id, t: marks[inside] }
      }
      const edge: LonLat[] = shape ? shapePoints(shape) : at ? [at] : []
      let t = 1
      let best = Infinity
      course.forEach((p, i) => {
        for (const q of edge) {
          const d = geoDistance(p, q)
          if (d < best) {
            best = d
            t = marks[i]
          }
        }
      })
      return { id, t }
    })
    .sort((a, b) => a.t - b.t)
}

type LonLat = [number, number]

function shapePoints(shape: GeoPermissibleObjects): LonLat[] {
  const out: LonLat[] = []
  const walk = (c: unknown) => {
    if (!Array.isArray(c)) return
    if (typeof c[0] === 'number') out.push([c[0], c[1] as number])
    else c.forEach(walk)
  }
  const s = shape as { geometry?: { coordinates: unknown }; coordinates?: unknown }
  walk(s.geometry?.coordinates ?? s.coordinates)
  return out
}
