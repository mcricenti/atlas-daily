/**
 * Combines two copies of one explorer (for example this tablet's and the cloud's)
 * so that nothing learned on either tablet is lost. Merging is safe to repeat:
 * merging a copy with itself, or merging the result again, changes nothing.
 */
import { unitFinished } from './moves'
import type { CardState } from './srs'
import type { AnswerLog, BossResult, Explorer } from './storage'

const LOG_CAP = 5000

/** The card that has seen more practice; ties go to the one with a miss (it comes back sooner). */
function laterCard(a: CardState, b: CardState): CardState {
  const dayA = a.lastReviewDay ?? ''
  const dayB = b.lastReviewDay ?? ''
  let pick: CardState
  if (dayA !== dayB) pick = dayA > dayB ? a : b
  else if (a.lapses !== b.lapses) pick = a.lapses > b.lapses ? a : b
  else if (a.repetitions !== b.repetitions) pick = a.repetitions > b.repetitions ? a : b
  else pick = a.dueAt <= b.dueAt ? a : b
  const introducedAt =
    a.introducedAt && b.introducedAt
      ? Math.min(a.introducedAt, b.introducedAt)
      : (a.introducedAt ?? b.introducedAt)
  return introducedAt === pick.introducedAt ? pick : { ...pick, introducedAt }
}

function union(first: string[] = [], second: string[] = []): string[] {
  return [...new Set([...first, ...second])]
}

function mergeLog(a: AnswerLog[] = [], b: AnswerLog[] = []): AnswerLog[] {
  const seen = new Map<string, AnswerLog>()
  for (const entry of [...a, ...b]) seen.set(`${entry.t}|${entry.f}|${entry.ok}|${entry.q}`, entry)
  const all = [...seen.values()].sort((x, y) => x.t - y.t)
  return all.length > LOG_CAP ? all.slice(all.length - LOG_CAP) : all
}

function mergeBosses(a: BossResult[] = [], b: BossResult[] = []): BossResult[] {
  const seen = new Map<string, BossResult>()
  for (const r of [...a, ...b]) seen.set(`${r.t}|${r.correct}|${r.total}`, r)
  return [...seen.values()].sort((x, y) => x.t - y.t)
}

/** Map-game bests: the fastest time for "fill" games, the highest score for the rest. */
function mergeBests(a: Record<string, number> = {}, b: Record<string, number> = {}) {
  const out: Record<string, number> = { ...a }
  for (const [key, value] of Object.entries(b)) {
    const old = out[key]
    const lowerIsBetter = key.startsWith('fill:')
    if (old === undefined || (lowerIsBetter ? value < old : value > old)) out[key] = value
  }
  return out
}

function mergeMax(a: Record<string, number> = {}, b: Record<string, number> = {}) {
  const out: Record<string, number> = { ...a }
  for (const [key, value] of Object.entries(b)) out[key] = Math.max(out[key] ?? 0, value)
  return out
}

export function mergeExplorer(a: Explorer, b: Explorer): Explorer {
  // A reset (or "undo today") wins over everything from before it.
  const resetA = a.resetAt ?? 0
  const resetB = b.resetAt ?? 0
  if (resetA !== resetB) return resetA > resetB ? a : b

  // Settings, coins and the like come from the copy changed most recently.
  const aNewer = (a.updatedAt ?? 0) >= (b.updatedAt ?? 0)
  const newer = aNewer ? a : b
  const older = aNewer ? b : a

  const cards: Record<string, CardState> = { ...older.cards }
  for (const [id, card] of Object.entries(newer.cards ?? {})) {
    cards[id] = cards[id] ? laterCard(card, cards[id]) : card
  }

  const completedUnits = union(newer.completedUnits, older.completedUnits)
  // A move back on the trail counts even if the other tablet, not moved yet, was used last.
  const movedA = newer.again?.at ?? 0
  const movedB = older.again?.at ?? 0
  const again =
    movedA === movedB && newer.again && older.again
      ? {
          ...newer.again,
          units: newer.again.units.filter((u) => older.again!.units.includes(u)),
          places: newer.again.places.filter((p) => older.again!.places.includes(p)),
        }
      : movedA >= movedB
        ? newer.again
        : older.again
  const [here, there] = movedA >= movedB ? [newer, older] : [older, newer]
  // Don't sit on a unit the other tablet already finished.
  const finished = (unitId: string) => unitFinished({ ...newer, completedUnits, again }, unitId)
  const currentUnitId =
    movedA === movedB && finished(here.currentUnitId) && !finished(there.currentUnitId)
      ? there.currentUnitId
      : here.currentUnitId

  return {
    ...newer,
    ...(again ? { again } : {}),
    currentUnitId,
    cards,
    introduced: union(newer.introduced, older.introduced),
    completedUnits,
    placementClearedUnits: union(newer.placementClearedUnits, older.placementClearedUnits),
    ownedItems: union(newer.ownedItems, older.ownedItems),
    sessionsCompleted: Math.max(a.sessionsCompleted ?? 0, b.sessionsCompleted ?? 0),
    totalCorrect: Math.max(a.totalCorrect ?? 0, b.totalCorrect ?? 0),
    totalAnswered: Math.max(a.totalAnswered ?? 0, b.totalAnswered ?? 0),
    log: mergeLog(older.log, newer.log),
    bosses: mergeBosses(older.bosses, newer.bosses),
    gameBests: mergeBests(older.gameBests, newer.gameBests),
    stamps: mergeMax(older.stamps, newer.stamps),
    visited: { ...(older.visited ?? {}), ...(newer.visited ?? {}) },
    tryCoinDay: [a.tryCoinDay ?? '', b.tryCoinDay ?? ''].sort()[1] || undefined,
    updatedAt: Math.max(a.updatedAt ?? 0, b.updatedAt ?? 0) || undefined,
  }
}

/** True when two copies hold the same progress (so there is nothing to upload). */
export function sameExplorer(a: Explorer, b: Explorer): boolean {
  return stableJson(a) === stableJson(b)
}

function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, (v as Record<string, unknown>)[k]]))
      : v,
  )
}
