/**
 * One-time moves on the trail, asked for by a parent and done by the app itself
 * the next time it opens. A move only changes where the child is on the trail:
 * coins, streaks, trophies and what was learned all stay.
 *
 * Places already met from that stop on come up as new lessons again ("going over
 * again"), because otherwise a finished stop would have nothing left to teach.
 */
import { UNITS, factsForUnit, getUnit } from '../data/curriculum'
import { dayKey, newCard } from './srs'
import type { AppState, Explorer } from './storage'

/** What is left to go over after a move back on the trail. */
export type GoOver = {
  /** When the move was asked for; the same on every tablet, so copies can be compared */
  at: number
  /** Units to finish again, though they may be complete */
  units: string[]
  /** Places in them that haven't had their second lesson yet */
  places: string[]
  /** The furthest unit reached before the move, so nothing that was open gets locked */
  reached: string
}

export type Move = { id: string; name: string; unitId: string; at: number }

const MOVES: Move[] = [
  { id: 'midwest-2026-12-30', name: 'giada', unitId: 'us-midwest', at: Date.UTC(2026, 11, 31, 6) },
]

/** "Giada", "giada " and "Giada C." are all her. */
const firstName = (name: string) => name.trim().toLowerCase().split(/[^\p{L}]+/u)[0]

/** Sends a child to a unit, to go over it and everything after it that was already met. */
export function moveBack(explorer: Explorer, unitId: string, at: number): Explorer {
  const from = getUnit(unitId)
  if (!from) return explorer
  const met = new Set(explorer.introduced)
  const units = UNITS.filter(
    (u) =>
      u.order >= from.order &&
      (explorer.completedUnits.includes(u.id) || factsForUnit(u.id, explorer).some((f) => met.has(f.id))),
  )
  return {
    ...explorer,
    currentUnitId: unitId,
    again: {
      at,
      units: units.map((u) => u.id),
      places: units.flatMap((u) => factsForUnit(u.id, explorer).filter((f) => met.has(f.id)).map((f) => f.id)),
      reached: explorer.currentUnitId,
    },
  }
}

/**
 * Does the moves this tablet hasn't done yet. Each is done once: the tablet
 * remembers it, so a place a parent picks later (or a restored backup) stays.
 */
export function applyMoves(state: AppState, moves: Move[] = MOVES): AppState {
  let next = state
  for (const move of moves) {
    if (next.movesDone?.includes(move.id)) continue
    const isHer = (e: Explorer) => firstName(e.name) === move.name && e.createdAt < move.at
    if (!next.explorers.some(isHer)) continue
    next = {
      ...next,
      explorers: next.explorers.map((e) =>
        // A copy that came from another tablet may have been moved there already.
        isHer(e) && (e.again?.at ?? 0) < move.at ? moveBack(e, move.unitId, move.at) : e,
      ),
      movesDone: [...(next.movesDone ?? []), move.id],
    }
  }
  return next
}

/** Places in a unit still waiting for their second lesson. */
export function leftToGoOver(explorer: Explorer, unitId: string): string[] {
  const places = explorer.again?.places
  if (!places?.length) return []
  const here = new Set(factsForUnit(unitId, explorer).map((f) => f.id))
  return places.filter((id) => here.has(id))
}

/** Finished, and not being gone over again. */
export function unitFinished(explorer: Explorer, unitId: string): boolean {
  return explorer.completedUnits.includes(unitId) && !explorer.again?.units.includes(unitId)
}

/** The unit has been gone over: it counts as finished again. */
export function doneGoingOver(explorer: Explorer, unitId: string): Explorer {
  if (!explorer.again?.units.includes(unitId)) return explorer
  return { ...explorer, again: { ...explorer.again, units: explorer.again.units.filter((u) => u !== unitId) } }
}

/** A grown-up picked a stop: go there, and drop whatever was left to go over. */
export function jumpToUnit(explorer: Explorer, unitId: string): Explorer {
  const again = explorer.again && { ...explorer.again, units: [], places: [] }
  return { ...explorer, currentUnitId: unitId, ...(again ? { again } : {}) }
}

/**
 * Notes the second lesson about a place. The questions right after it are
 * practice: they don't count as remembering it on a later day.
 */
export function noteSecondLesson(explorer: Explorer, factId: string, now = Date.now()): Explorer {
  if (!explorer.again?.places.includes(factId)) return explorer
  return {
    ...explorer,
    again: { ...explorer.again, places: explorer.again.places.filter((id) => id !== factId) },
    cards: {
      ...explorer.cards,
      [factId]: {
        ...(explorer.cards[factId] ?? { ...newCard(factId, now), introducedAt: now }),
        touredAt: now,
        lastReviewDay: dayKey(now),
      },
    },
  }
}
