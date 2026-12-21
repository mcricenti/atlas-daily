import { FACTS, type GeoFact } from '../curriculum'
import { CAPITAL_COORDS } from '../geo/capitalCoords'
import { WORLD_PLACES } from '../geo/worldCoords'
import type { Explorer } from '../../lib/storage'
import type { Dir, LonLat } from './types'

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
