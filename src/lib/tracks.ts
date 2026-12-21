/**
 * Explorer tracks (map skills, physical geography, flags & capitals, Earth in
 * space, weather, volcanoes, people & cultures, where things come from,
 * landmarks): which
 * units are open for a child, what is new or due, and the short lesson that
 * mixes them. Track cards use the same spaced-review rules as places
 * (`answerCard` in srs.ts: a right answer counts once a day, only when due).
 */
import {
  TRACK_ITEMS,
  TRACK_UNITS,
  type Tier,
  type TrackId,
  type TrackItem,
  type TrackQuestion,
  type TrackUnit,
} from '../data/tracks'
import { baseFactId, fcItemOpen } from '../data/tracks/flagsCapitals'
import { isDue, type CardState } from './srs'
import type { Explorer } from './storage'

/** Physical geography is asked through known places, so it opens after a few. */
export const PHYSICAL_OPENS_AT = 10
const MAX_REVIEWS = 8

/** Tracks that open place by place, as places are met in daily lessons, not unit by unit. */
const BY_PLACE: TrackId[] = ['flags-capitals', 'people']

function itemOpen(explorer: Explorer, item: TrackItem): boolean {
  if (item.track === 'flags-capitals') return fcItemOpen(explorer, item.id)
  return !item.placeId || explorer.introduced.includes(item.placeId)
}

function placeStarted(explorer: Explorer, item: TrackItem): number {
  const place = item.track === 'flags-capitals' ? baseFactId(item.id) : item.placeId
  return explorer.cards[place ?? '']?.introducedAt ?? 0
}
const DAY = 24 * 60 * 60 * 1000

export type TrackStep = {
  id: string
  item: TrackItem
  kind: 'teach' | 'ask'
  tier: Tier
  question?: TrackQuestion
  label: string
  /** A second, easier try at something missed earlier in the lesson */
  retry?: boolean
}

function uid(item: TrackItem, kind: string) {
  return `${kind}-${item.id}-${Math.random().toString(36).slice(2, 7)}`
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Same ladder as places: 1 = just learned, 2 = getting there, 3 = knows it well. */
export function trackTier(card: CardState | undefined): Tier {
  const reps = card?.repetitions ?? 0
  if (reps <= 1) return 1
  if (reps <= 3) return 2
  return 3
}

const TIER_LABEL = ['', 'Review', 'Review · Level 2', 'Review · Level 3']

/** A track item counts as met once its teaching card (or first question) is done. */
export function trackItemMet(explorer: Explorer, id: string): boolean {
  return Boolean(explorer.cards[id]?.introducedAt)
}

/** This child's units in a track, in order. Starter-path children skip latitude & longitude. */
export function trackUnitsFor(explorer: Explorer, track: TrackId): TrackUnit[] {
  const starter = explorer.track === 'starter'
  const units = TRACK_UNITS.filter((u) => u.track === track && !(starter && u.standardOnly))
  return starter ? [...units.filter((u) => u.starterFirst), ...units.filter((u) => !u.starterFirst)] : units
}

export function trackItemsForUnit(unitId: string): TrackItem[] {
  return TRACK_ITEMS.filter((i) => i.unitId === unitId)
}

/** Learned enough to open the next unit: every item met and most reviewed right twice. */
export function trackUnitLearned(explorer: Explorer, unitId: string): boolean {
  const items = trackItemsForUnit(unitId)
  if (!items.length) return true
  if (!items.every((i) => trackItemMet(explorer, i.id))) return false
  const twice = items.filter((i) => (explorer.cards[i.id]?.repetitions ?? 0) >= 2).length
  return twice / items.length >= 0.7
}

/** Units the child can learn from now. Flags & capitals open place by place instead. */
export function openTrackUnits(explorer: Explorer, track: TrackId): TrackUnit[] {
  const units = trackUnitsFor(explorer, track)
  if (BY_PLACE.includes(track)) return units
  const open: TrackUnit[] = []
  for (const u of units) {
    open.push(u)
    if (!trackUnitLearned(explorer, u.id)) break
  }
  return open
}

/** Every item this child can meet in the track right now (open units, Strong places). */
function availableItems(explorer: Explorer, track: TrackId): TrackItem[] {
  if (BY_PLACE.includes(track)) {
    return TRACK_ITEMS.filter((i) => i.track === track && itemOpen(explorer, i)).sort(
      (a, b) => placeStarted(explorer, a) - placeStarted(explorer, b),
    )
  }
  const open = new Set(openTrackUnits(explorer, track).map((u) => u.id))
  const order = trackUnitsFor(explorer, track).map((u) => u.id)
  return TRACK_ITEMS.filter((i) => open.has(i.unitId)).sort(
    (a, b) => order.indexOf(a.unitId) - order.indexOf(b.unitId),
  )
}

/** Why a track is closed, or null when it is open. */
export function trackLock(explorer: Explorer, track: TrackId): string | null {
  if (track === 'physical' && explorer.introduced.length < PHYSICAL_OPENS_AT) {
    return `Opens after ${PHYSICAL_OPENS_AT} places (${explorer.introduced.length}/${PHYSICAL_OPENS_AT})`
  }
  if (track === 'flags-capitals' && availableItems(explorer, track).length === 0) {
    return 'Opens when a place in your lessons is Strong'
  }
  if (track === 'people' && availableItems(explorer, track).length === 0) {
    return 'Opens as you meet countries in your lessons'
  }
  return null
}

export function newTrackItems(explorer: Explorer, track: TrackId): TrackItem[] {
  if (trackLock(explorer, track)) return []
  return availableItems(explorer, track).filter((i) => !trackItemMet(explorer, i.id))
}

function overdueScore(card: CardState, now: number) {
  return (now - card.dueAt) / (Math.max(card.interval, 0.25) * DAY)
}

/** Met items that are due for review, most overdue first. */
export function dueTrackItems(explorer: Explorer, track: TrackId, now = Date.now()): TrackItem[] {
  return shuffle(
    TRACK_ITEMS.filter((i) => i.track === track && trackItemMet(explorer, i.id) && isDue(explorer.cards[i.id], now)),
  ).sort((a, b) => overdueScore(explorer.cards[b.id], now) - overdueScore(explorer.cards[a.id], now))
}

export type TrackSummary = {
  lock: string | null
  due: number
  fresh: number
  met: number
  strong: number
  /** Items this child can learn in the track (for flags & capitals: from Strong places so far) */
  total: number
  /** The unit new items come from next */
  nextUnit?: TrackUnit
}

export function trackSummary(explorer: Explorer, track: TrackId, now = Date.now()): TrackSummary {
  const lock = trackLock(explorer, track)
  const universe =
    BY_PLACE.includes(track)
      ? availableItems(explorer, track)
      : trackUnitsFor(explorer, track).flatMap((u) => trackItemsForUnit(u.id))
  const fresh = newTrackItems(explorer, track)
  const nextUnit = fresh.length ? trackUnitsFor(explorer, track).find((u) => u.id === fresh[0].unitId) : undefined
  return {
    lock,
    due: dueTrackItems(explorer, track, now).length,
    fresh: fresh.length,
    met: universe.filter((i) => trackItemMet(explorer, i.id)).length,
    strong: universe.filter((i) => (explorer.cards[i.id]?.repetitions ?? 0) >= 3).length,
    total: universe.length,
    nextUnit,
  }
}

function askStep(item: TrackItem, explorer: Explorer, tier: Tier, label: string): TrackStep {
  return { id: uid(item, 'ask'), item, kind: 'ask', tier, question: item.ask(tier, explorer), label }
}

function reviewStep(item: TrackItem, explorer: Explorer): TrackStep {
  const tier = trackTier(explorer.cards[item.id])
  return askStep(item, explorer, tier, TIER_LABEL[tier])
}

/** An easy second try at something missed earlier in the lesson. */
export function trackRetry(item: TrackItem, explorer: Explorer): TrackStep {
  return { ...askStep(item, explorer, 1, 'Try again'), retry: true }
}

/**
 * A short track lesson (about 3 minutes): what is due, plus up to two new
 * items (three for flags & capitals), fewer on days with lots to review.
 * Each new item is taught, then practised straight away.
 */
export function buildTrackSession(explorer: Explorer, track: TrackId, now = Date.now()): TrackStep[] {
  if (trackLock(explorer, track) && dueTrackItems(explorer, track, now).length === 0) return []
  const due = dueTrackItems(explorer, track, now).slice(0, MAX_REVIEWS)
  const limit = track === 'flags-capitals' ? 3 : 2
  const newCount = due.length >= 8 ? 0 : due.length >= 5 ? 1 : limit
  const fresh = newTrackItems(explorer, track).slice(0, newCount)
  if (!due.length && !fresh.length) return []

  let reviewItems = due
  // A little warm-up from what's already met, so a lesson never starts cold.
  // These answers are logged but can't move a schedule (they aren't due).
  if (reviewItems.length < 2 && fresh.length) {
    const extra = shuffle(
      TRACK_ITEMS.filter(
        (i) => i.track === track && trackItemMet(explorer, i.id) && !reviewItems.some((r) => r.id === i.id),
      ),
    )
    reviewItems = [...reviewItems, ...extra].slice(0, 2)
  }

  const reviews = shuffle(reviewItems).map((i) => reviewStep(i, explorer))
  const blocks = fresh.map((item) => {
    const block: TrackStep[] = []
    if (item.teach) block.push({ id: uid(item, 'teach'), item, kind: 'teach', tier: 1, label: 'New' })
    block.push(askStep(item, explorer, 1, item.teach ? 'Practice' : 'New'))
    return block
  })

  const steps: TrackStep[] = reviews.splice(0, 2)
  for (const block of blocks) steps.push(...block, ...reviews.splice(0, 2))
  steps.push(...reviews)
  return steps
}
