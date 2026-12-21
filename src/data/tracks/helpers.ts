import { FACTS, type GeoFact } from '../curriculum'
import { CAPITAL_COORDS } from '../geo/capitalCoords'
import { WORLD_PLACES } from '../geo/worldCoords'
import type { Explorer } from '../../lib/storage'
import type { Dir, LonLat, Tier, TrackId, TrackItem, TrackQuestion, Visual } from './types'

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

/** The answer plus up to `count` other choices, shuffled, with no repeats. */
export function withChoices(answer: string, others: string[], count = 3): string[] {
  const rest = shuffle([...new Set(others.filter((o) => o !== answer))]).slice(0, count)
  return shuffle([answer, ...rest])
}

/** Where a place is: a state's capital, a country's capital, or a point for anything else. */
export function placeCoords(factId: string): LonLat | null {
  const c = CAPITAL_COORDS[factId]
  if (c) return [c.lon, c.lat]
  return WORLD_PLACES[factId]?.at ?? null
}

export const DIR_NAMES: Record<Dir, string> = {
  N: 'north',
  NE: 'northeast',
  E: 'east',
  SE: 'southeast',
  S: 'south',
  SW: 'southwest',
  W: 'west',
  NW: 'northwest',
}

export const CARDINALS: Dir[] = ['N', 'E', 'S', 'W']
export const BETWEENS: Dir[] = ['NE', 'SE', 'SW', 'NW']

const DIR_ANGLE: Record<Dir, number> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 }

/** Compass bearing (degrees, 0 = north) from one [x, y] spot to another, with y going up. */
export function bearing(dx: number, dy: number): number {
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360
}

/**
 * The direction from A to B when it is clear-cut: within `slack` degrees of
 * that compass point. Otherwise null, so a question never has two fair answers.
 */
export function clearDirection(dx: number, dy: number, dirs: Dir[], slack = 22): Dir | null {
  if (Math.hypot(dx, dy) === 0) return null
  const b = bearing(dx, dy)
  for (const d of dirs) {
    const diff = Math.abs(((b - DIR_ANGLE[d] + 540) % 360) - 180)
    if (diff <= slack) return d
  }
  return null
}

/** Direction from one place to another on a flat map (longitude shrunk by latitude). */
export function directionBetween(from: LonLat, to: LonLat, dirs: Dir[], slack = 22): Dir | null {
  let dLon = to[0] - from[0]
  if (dLon > 180) dLon -= 360
  if (dLon < -180) dLon += 360
  const midLat = ((from[1] + to[1]) / 2) * (Math.PI / 180)
  return clearDirection(dLon * Math.cos(midLat), to[1] - from[1], dirs, slack)
}

/** Places this explorer has learned in daily lessons, of the given kinds. */
export function knownPlaces(explorer: Explorer | null, kinds: GeoFact['kind'][]): GeoFact[] {
  if (!explorer) return []
  const known = new Set(explorer.introduced)
  return FACTS.filter((f) => known.has(f.id) && kinds.includes(f.kind))
}

/** "the United States", "Brazil": how a country reads in the middle of a sentence. */
export function placeName(fact: GeoFact): string {
  return /^(United|Netherlands|Dominican|Central African|Bahamas|Philippines|Marshall|Solomon|Czech)/.test(fact.name)
    ? `the ${fact.name}`
    : fact.name
}

export function capitalize(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s
}

// ── Concept cards (Earth in space, weather, volcanoes, where things come from, landmarks) ──

/** A question that is always worded the same way, so it can be recorded in a real voice. */
export type FixedQ = {
  prompt: string
  /** The right answer, or several right answers to pick one from (the others never appear as choices) */
  answer: string | string[]
  /** Wrong choices to draw three from */
  wrong: string[]
  visual?: Visual
  explain?: string
}

export type Concept = {
  id: string
  unitId: string
  title: string
  teach: string[]
  visual?: Visual
  /** Questions for level 1, 2 and 3. A level with none uses the level below. */
  asks: [FixedQ[], FixedQ[], FixedQ[]]
  /** A question built from what this child knows; when it gives null, a fixed one is asked */
  dynamic?: (tier: Tier, explorer: Explorer | null) => TrackQuestion | null
  placeId?: string
}

export function fixedQuestion(q: FixedQ): TrackQuestion {
  const answer = Array.isArray(q.answer) ? pick(q.answer) : q.answer
  const right = Array.isArray(q.answer) ? q.answer : [q.answer]
  return {
    prompt: q.prompt,
    answer,
    choices: withChoices(answer, q.wrong.filter((w) => !right.includes(w))),
    visual: q.visual,
    explain: q.explain,
    fixed: true,
  }
}

export function conceptItem(track: TrackId, c: Concept): TrackItem {
  return {
    id: c.id,
    track,
    unitId: c.unitId,
    title: c.title,
    placeId: c.placeId,
    teach: { lines: c.teach, visual: c.visual },
    ask(tier: Tier, explorer: Explorer | null): TrackQuestion {
      const made = c.dynamic?.(tier, explorer)
      if (made) return made
      for (let t = tier; t >= 1; t--) {
        const list = c.asks[t - 1]
        if (list.length) return fixedQuestion(pick(list))
      }
      throw new Error(`${c.id} has no questions`)
    },
  }
}

/** Every fixed question a concept can ask, for tests. */
export function conceptQuestions(c: Concept): FixedQ[] {
  return c.asks.flat()
}
