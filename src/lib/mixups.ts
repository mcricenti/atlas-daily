/**
 * Places that are easy to mix up (similar names, flags, shapes or capitals, or
 * right next to each other) are first taught on different days, beside unlike
 * ones. This decides how alike two places are, and which new places go together.
 */
import { factsForUnit, type GeoFact } from '../data/curriculum'
import { CAPITAL_COORDS } from '../data/geo/capitalCoords'
import { GEO_FACTS } from '../data/geo/geoFacts'
import { WORLD_PLACES } from '../data/geo/worldCoords'
import { dayKey } from './srs'
import type { Explorer } from './storage'

/** 0 = nothing alike, 1 = close by, 2 = they touch, 3 = lookalikes. From 2 up they get different days. */
export type MixupLevel = 0 | 1 | 2 | 3
export const KEEP_APART: MixupLevel = 2

/** Flags that share a design closely enough to swap in your head. */
const FLAG_FAMILIES: string[][] = [
  ['eu-denmark', 'eu-norway', 'eu-sweden', 'eu-finland', 'wr-iceland'],
  ['eu-romania', 'eu-moldova', 'eu-andorra', 'af-chad'],
  ['eu-monaco', 'as-indonesia', 'as-singapore', 'eu-poland'],
  ['eu-ireland', 'af-ivory-coast', 'eu-italy', 'na-mexico'],
  ['eu-france', 'eu-netherlands', 'eu-luxembourg', 'sa-paraguay', 'eu-croatia'],
  ['eu-russia', 'eu-slovakia', 'eu-slovenia', 'eu-serbia', 'eu-croatia', 'eu-bulgaria', 'eu-czechia'],
  ['eu-hungary', 'eu-italy', 'eu-bulgaria', 'as-iran', 'as-tajikistan'],
  ['eu-austria', 'eu-latvia', 'as-lebanon'],
  ['eu-belgium', 'eu-germany'],
  ['wr-australia', 'wr-new-zealand', 'wr-fiji', 'wr-tuvalu', 'eu-uk'],
  ['sa-colombia', 'sa-ecuador', 'sa-venezuela'],
  ['na-guatemala', 'na-honduras', 'na-el-salvador', 'na-nicaragua', 'sa-argentina'],
  ['na-usa', 'af-liberia', 'as-malaysia'],
  ['na-cuba', 'wr-bahamas', 'na-panama'],
  ['af-guinea', 'af-mali', 'af-senegal', 'af-cameroon'],
  ['af-guinea-bissau', 'af-benin', 'af-ghana'],
  ['as-iraq', 'as-syria', 'as-yemen', 'af-egypt', 'af-sudan'],
  ['as-jordan', 'as-kuwait', 'as-uae', 'af-sudan', 'af-south-sudan', 'af-kenya'],
  ['as-qatar', 'as-bahrain'],
  ['as-turkey', 'af-tunisia'],
  ['af-morocco', 'as-vietnam'],
  ['as-japan', 'as-bangladesh', 'wr-palau'],
]

/** Outlines that look alike on the map. */
const SHAPE_FAMILIES: string[][] = [
  ['us-co', 'us-wy', 'us-ut'],
  ['us-nd', 'us-sd', 'us-ne', 'us-ks'],
  ['us-nh', 'us-vt'],
  ['us-al', 'us-ms', 'us-in'],
  ['us-nm', 'us-az'],
  ['ca-ab', 'ca-sk', 'ca-mb'],
]

/** Names (or capitals) children swap that the spelling rules below don't catch. */
const SOUND_FAMILIES: string[][] = [
  ['us-ia', 'us-oh', 'us-id'],
  ['ca-ns', 'ca-nb', 'ca-nl'],
  ['sa-paraguay', 'sa-uruguay'],
  ['as-india', 'as-indonesia'],
  ['eu-estonia', 'eu-latvia', 'eu-lithuania'],
  ['eu-hungary', 'eu-romania'], // Budapest and Bucharest
  ['as-kazakhstan', 'as-uzbekistan', 'as-kyrgyzstan', 'as-tajikistan', 'as-turkmenistan', 'as-pakistan', 'as-afghanistan'],
  ['ocean-arctic', 'ocean-southern', 'cont-an'],
  ['cont-au', 'cont-an'],
]

const FAMILIES = [...FLAG_FAMILIES, ...SHAPE_FAMILIES, ...SOUND_FAMILIES].map((ids) => new Set(ids))

/** Words many unrelated places share, so sharing one doesn't make them alike. */
const COMMON = new Set(
  ('and of the city river ocean mount desert rainforest great islands island republic democratic federated states ' +
    'united north south east west northern southern central port san santo santa fort').split(' '),
)

function words(name: string): string[] {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f’ʻ'.]/g, '')
    .replace(/\bst\b/g, 'saint')
    .split(/[^a-z]+/)
    .filter((w) => w.length > 1 && !COMMON.has(w))
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]
}

/** "Mississippi" and "Missouri", "Iran" and "Iraq", "North Dakota" and "South Dakota". */
export function soundsAlike(a: string, b: string): boolean {
  const wa = words(a)
  const wb = words(b)
  if (wa.some((w) => wb.includes(w))) return true
  const x = wa.join('')
  const y = wb.join('')
  const shorter = Math.min(x.length, y.length)
  if (shorter < 4) return false
  if (x.slice(0, 4) === y.slice(0, 4)) return true
  return editDistance(x, y) <= (shorter <= 6 ? 1 : 2)
}

/** Closer than this (in miles) counts as close by, even with water or a small country in between. */
const CLOSE_MILES = 350

function spot(fact: GeoFact): [number, number] | null {
  const c = CAPITAL_COORDS[fact.id]
  return c ? [c.lon, c.lat] : (WORLD_PLACES[fact.id]?.at ?? null)
}

function milesApart(a: GeoFact, b: GeoFact): number {
  const p = spot(a)
  const q = spot(b)
  if (!p || !q) return Infinity
  const rad = Math.PI / 180
  const h =
    Math.sin(((q[1] - p[1]) * rad) / 2) ** 2 +
    Math.cos(p[1] * rad) * Math.cos(q[1] * rad) * Math.sin(((q[0] - p[0]) * rad) / 2) ** 2
  return 3959 * 2 * Math.asin(Math.sqrt(Math.min(1, h)))
}

function measure(a: GeoFact, b: GeoFact): MixupLevel {
  if (FAMILIES.some((f) => f.has(a.id) && f.has(b.id))) return 3
  if (soundsAlike(a.name, b.name)) return 3
  if (a.capital && b.capital && soundsAlike(a.capital, b.capital)) return 3
  if (GEO_FACTS[a.id]?.neighbors.includes(b.id) || GEO_FACTS[b.id]?.neighbors.includes(a.id)) return 2
  return a.kind === b.kind && milesApart(a, b) < CLOSE_MILES ? 1 : 0
}

const known = new Map<string, MixupLevel>()

/** How easy it is to mix these two places up. */
export function mixupLevel(a: GeoFact, b: GeoFact): MixupLevel {
  if (a.id === b.id) return 3
  const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`
  let level = known.get(key)
  if (level === undefined) {
    level = measure(a, b)
    known.set(key, level)
  }
  return level
}

const worst = (fact: GeoFact, others: GeoFact[]) => others.reduce((m, o) => Math.max(m, mixupLevel(fact, o)), 0)
const clash = (a: GeoFact, b: GeoFact) => mixupLevel(a, b) >= KEEP_APART

/**
 * The new places for one day, from the ones still to learn (in trail order).
 * The next place on the trail comes first. The rest are unlike it and each
 * other, and the ones with the most lookalikes still ahead go first, so they
 * aren't all left for the end. A day may hold fewer places than its limit.
 */
export function pickDay(left: GeoFact[], limit: number, already: GeoFact[] = [], recent: GeoFact[] = []): GeoFact[] {
  if (limit <= 0 || !left.length) return []
  const crowd = (f: GeoFact) => left.filter((o) => o.id !== f.id && clash(f, o)).length
  const order = new Map(left.map((f, i) => [f.id, i]))
  const day: GeoFact[] = []
  while (day.length < limit) {
    const today = [...already, ...day]
    const open = left.filter((f) => !day.includes(f) && worst(f, today) < KEEP_APART)
    if (!open.length) break
    if (!day.length) {
      // Not a lookalike of what was new a day or two ago, if there is another choice.
      day.push(open.find((f) => worst(f, recent) < 3) ?? open[0])
      continue
    }
    const rank = (f: GeoFact) => [worst(f, recent) === 3 ? 1 : 0, -crowd(f), worst(f, today), order.get(f.id)!]
    day.push(
      open
        .map((f) => ({ f, r: rank(f) }))
        .sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2] || a.r[3] - b.r[3])[0].f,
    )
  }
  if (day.length) return day
  // Everything left is like something met today: still teach one, the least alike.
  return [[...left].sort((a, b) => worst(a, already) - worst(b, already))[0]]
}

const DAY = 24 * 60 * 60 * 1000

/** Places first met today, and the ones first met in the two days before. */
function lately(explorer: Explorer, now: number): { today: GeoFact[]; recent: GeoFact[] } {
  const today: GeoFact[] = []
  const recent: GeoFact[] = []
  const met = new Set(explorer.introduced)
  const again = new Set(explorer.again?.places)
  for (const f of factsForUnit(explorer.currentUnitId, explorer)) {
    const at = met.has(f.id) ? (explorer.cards[f.id]?.touredAt ?? explorer.cards[f.id]?.introducedAt) : undefined
    if (!at || again.has(f.id)) continue
    if (dayKey(at) === dayKey(now)) today.push(f)
    else if (now - at < 3 * DAY) recent.push(f)
  }
  return { today, recent }
}

/** Places in the current unit that haven't been met yet, or are to be gone over again, in trail order. */
function unmet(explorer: Explorer): GeoFact[] {
  return factsForUnit(explorer.currentUnitId, explorer).filter(
    (f) => !explorer.introduced.includes(f.id) || explorer.again?.places.includes(f.id),
  )
}

/** The new places for today's lesson. */
export function newPlacesForToday(explorer: Explorer, limit: number, now = Date.now()): GeoFact[] {
  const { today, recent } = lately(explorer, now)
  return pickDay(unmet(explorer), limit, today, recent)
}

/** The next days of new places in the current unit, for the grown-ups report. */
export function comingDays(explorer: Explorer, perDay: number, days: number, now = Date.now()): GeoFact[][] {
  let { today, recent } = lately(explorer, now)
  let left = unmet(explorer)
  const out: GeoFact[][] = []
  while (left.length && out.length < days) {
    const day = pickDay(left, perDay, today, recent)
    out.push(day)
    recent = [...(out.length > 1 ? out[out.length - 2] : today), ...day]
    today = []
    left = left.filter((f) => !day.includes(f))
  }
  return out
}
