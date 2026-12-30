/**
 * Quick recall: one minute of places a child already knows well, so naming and
 * finding them becomes automatic. Every answer is a tap on the map (nothing to
 * read or type), and it is practice only: a right answer never moves a place
 * toward Mastered. A place still missed at its last try comes back in the next
 * daily lesson, like in the map games.
 */
import { FACTS, type GeoFact } from '../data/curriculum'
import { ISO2 } from '../data/flags'
import { climbCoins } from './coins'
import { FULL_CAMERA, boundsAround, cameraFor, pointForFact, shapeForFact, unionBounds, type Atlas, type Bounds, type Camera } from './geoData'
import { centerFor, findPrompt, saveBest, shuffle } from './mapGames'
import { bringForward } from './srs'
import { logAnswer, type Explorer } from './storage'

export const ROUND_SECONDS = 60
/** Known-well places a map needs before it can be played. */
export const QUICK_MIN = 5
/** Strong: three spaced reviews right in a row. */
const KNOWN_REPS = 3
/** A missed place is asked again after this many others. */
const AGAIN_AFTER = 3

export type QuickSet = { id: string; title: string; icon: string; facts: GeoFact[]; best?: number }

const SETS: { id: string; title: string; icon: string; has: (f: GeoFact) => boolean }[] = [
  { id: 'world', title: 'Continents & oceans', icon: '🌍', has: (f) => f.kind === 'continent' || f.kind === 'ocean' },
  { id: 'states', title: 'U.S. states', icon: '🇺🇸', has: (f) => f.kind === 'state' },
  { id: 'provinces', title: 'Canada’s provinces', icon: '🍁', has: (f) => f.kind === 'province' },
  ...[
    ['North America', '🌎'],
    ['South America', '🦙'],
    ['Europe', '🏰'],
    ['Africa', '🦁'],
    ['Asia', '🐼'],
  ].map(([region, icon]) => ({
    id: region.toLowerCase().replace(' ', '-'),
    title: region,
    icon,
    // Pacific islands need a map turned the other way, so they stay in the map games.
    has: (f: GeoFact) => f.kind === 'country' && f.region === region && centerFor(f) === 0,
  })),
]

export const quickKey = (setId: string) => `quick:${setId}`

export function knownWell(explorer: Explorer, fact: GeoFact): boolean {
  return explorer.introduced.includes(fact.id) && (explorer.cards[fact.id]?.repetitions ?? 0) >= KNOWN_REPS
}

/** Every map with at least one known-well place, the fullest first. */
export function quickSets(explorer: Explorer): QuickSet[] {
  const known = FACTS.filter((f) => knownWell(explorer, f))
  return SETS.map(({ has, ...s }) => ({ ...s, facts: known.filter(has), best: explorer.gameBests?.[quickKey(s.id)] }))
    .filter((s) => s.facts.length > 0)
    .sort((a, b) => b.facts.length - a.facts.length)
}

export function quickReady(explorer: Explorer): QuickSet[] {
  return quickSets(explorer).filter((s) => s.facts.length >= QUICK_MIN)
}

/** One frame for the whole minute, so nothing moves while the clock runs. */
export function quickCamera(atlas: Atlas, set: QuickSet): Camera {
  if (atlas.kind !== 'world' || set.id === 'world') return FULL_CAMERA
  const list: Bounds[] = []
  for (const f of set.facts) {
    const shape = shapeForFact(atlas, f)
    const wide = shape && shape.bounds[1][0] - shape.bounds[0][0] > 260
    if (shape && !wide) list.push(shape.bounds)
    else {
      const p = pointForFact(atlas, f)
      if (p) list.push(boundsAround(p, 60))
    }
  }
  return list.length ? cameraFor(unionBounds(list), 0.1, 200) : FULL_CAMERA
}

// ── Questions ────────────────────────────────────────────────────

export type QuickAsk = { fact: GeoFact; kind: 'place' | 'capital' | 'flag' }

/** Starter-path children are only asked for places by name; others get capitals and flags too. */
export function quickAsk(fact: GeoFact, starter: boolean, turn: number): QuickAsk {
  const kinds: QuickAsk['kind'][] = ['place']
  if (!starter && fact.capital) kinds.push('capital')
  if (!starter && ISO2[fact.id]) kinds.push('flag')
  return { fact, kind: kinds[turn % kinds.length] }
}

export function quickPrompt(ask: QuickAsk): string {
  if (ask.kind === 'capital') return `Which ${ask.fact.kind} has the capital ${ask.fact.capital}?`
  if (ask.kind === 'flag') return 'Whose flag is this?'
  return findPrompt(ask.fact)
}

/** The order places come up in. It goes round again when all have been asked. */
export function quickQueue(facts: GeoFact[]): GeoFact[] {
  return shuffle(facts)
}

/** After an answer: a right one goes to the back, a miss comes back after a few others. */
export function afterQuick(queue: GeoFact[], ok: boolean): GeoFact[] {
  const [first, ...rest] = queue
  if (!first) return queue
  const at = ok ? rest.length : Math.min(AGAIN_AFTER, rest.length)
  return [...rest.slice(0, at), first, ...rest.slice(at)]
}

// ── Saving ───────────────────────────────────────────────────────

export type QuickAnswer = { fact: GeoFact; ok: boolean }

/** Steps a best has climbed: one for every 5 found in the minute, up to 6. */
export function quickStep(count: number | undefined): number {
  return Math.min(6, Math.floor((count ?? 0) / 5))
}

export type QuickResult = { explorer: Explorer; found: number; best: number; newBest: boolean; coins: number; missed: GeoFact[] }

export function saveQuick(explorer: Explorer, set: QuickSet, answers: QuickAnswer[], now = Date.now()): QuickResult {
  const found = answers.filter((a) => a.ok).length
  const old = explorer.gameBests?.[quickKey(set.id)]
  const coins = climbCoins(quickStep(old), quickStep(found))
  const last = new Map(answers.map((a) => [a.fact.id, a]))
  const missed = [...last.values()].filter((a) => !a.ok).map((a) => a.fact)

  let next: Explorer = { ...explorer, cards: { ...explorer.cards }, trailCoins: explorer.trailCoins + coins }
  let log = explorer.log ?? []
  for (const a of answers) log = logAnswer({ ...next, log }, { t: now, f: a.fact.id, ok: a.ok, q: 'game-quick' })
  next.log = log
  for (const f of missed) {
    const card = next.cards[f.id]
    if (card && card.dueAt > now) next.cards[f.id] = bringForward(card, now)
  }
  if (found > 0) next = saveBest(next, quickKey(set.id), found)
  return { explorer: next, found, best: Math.max(found, old ?? 0), newBest: old !== undefined && found > old, coins, missed }
}
