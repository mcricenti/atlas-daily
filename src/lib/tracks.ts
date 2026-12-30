/**
 * Explorer tracks (map skills, physical geography, flags & capitals, Earth in
 * space, weather, volcanoes, people & cultures, where things come from,
 * landmarks): which
 * units are open for a child, what is new or due, and the short lesson that
 * mixes them. Track cards use the same spaced-review rules as places
 * (`answerCard` in srs.ts: a right answer counts once a day, only when due).
 */
import {
  TRACKS,
  TRACK_ITEMS,
  TRACK_UNITS,
  getTrack,
  type Tier,
  type TrackId,
  type TrackItem,
  type TrackQuestion,
  type TrackUnit,
} from '../data/tracks'
import { baseFactId, fcItemOpen } from '../data/tracks/flagsCapitals'
import { smallSteps, type SmallStep } from '../data/tracks/smallSteps'
import type { HowAnswered } from './answerFirst'
import { answerCoins, payForAnswer, type LessonCoins } from './coins'
import { freshest, noteAsked } from './fresh'
import { answerCard, isDue, newCard, type CardState, type Grade } from './srs'
import { logAnswer, type Explorer } from './storage'
import { voiceKey } from './voiceKey'

/** Physical geography is asked through known places, so it opens after a few. */
export const PHYSICAL_OPENS_AT = 10
const MAX_REVIEWS = 8
/** Teaching parts and tries for new cards in one lesson: ten is five of each. */
const MAX_NEW_STEPS = 10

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
  /** Teaching steps: the part of the card to show now, one idea at a time */
  part?: { from: number; to: number; sim: boolean }
  /** More of this card is still to come, so it doesn't count as met yet */
  more?: boolean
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

/**
 * Due cards from every extra lesson this child has started, most overdue first,
 * taking turns between the lessons so one of them can't crowd out the others.
 * These are mixed into the daily lesson.
 */
export function dueExtras(explorer: Explorer, now = Date.now()): TrackItem[] {
  const queues = shuffle(TRACKS.map((t) => t.id))
    .map((track) => {
      const shown = new Set(trackUnitsFor(explorer, track).map((u) => u.id))
      return dueTrackItems(explorer, track, now).filter((i) => shown.has(i.unitId))
    })
    .filter((q) => q.length)
  const out: TrackItem[] = []
  for (let turn = 0; queues.some((q) => q.length > turn); turn++) {
    out.push(...queues.filter((q) => q.length > turn).map((q) => q[turn]))
  }
  return out
}

/** The place an extra-lesson card is about, if it is about one. */
export function placeBehind(item: TrackItem): string | null {
  return baseFactId(item.id) ?? item.placeId ?? null
}

/** An extra-lesson review inside the daily lesson, labelled so the change of subject is clear. */
export function dailyExtra(item: TrackItem, explorer: Explorer): TrackStep {
  const step = reviewStep(item, explorer)
  const info = getTrack(item.track)
  return { ...step, label: `${info.icon} ${info.title}` }
}

/**
 * Saves one answer to a track question: the card's schedule (same rules as
 * places), the log, and a coin if it was remembered. Used by the extra lessons
 * and by the daily lesson when it reviews one of their cards.
 */
export function answerTrackStep(
  explorer: Explorer,
  step: TrackStep,
  ok: boolean,
  how: HowAnswered,
  elapsedMs: number,
  now = Date.now(),
): { explorer: Explorer; earned: Omit<LessonCoins, 'tried'> } {
  const next: Explorer = { ...explorer, cards: { ...explorer.cards } }
  const id = step.item.id
  const before = { ...(next.cards[id] ?? newCard(id, now)) }
  if (!step.more && !before.introducedAt) before.introducedAt = now
  const fast = ok && !step.retry && step.tier >= 2 && elapsedMs < 5000
  // Picked from the choices after "I'm not sure": right, but not remembered yet.
  const grade: Grade = !ok ? 0 : step.retry || how === 'unsure' ? 1 : fast ? 3 : 2
  const { card, earned } = payForAnswer(before, answerCard(before, grade, now), grade, now)
  next.cards[id] = noteAsked(card, askedKey(step.question!))
  next.trailCoins += answerCoins(earned)
  next.totalAnswered += 1
  if (ok) next.totalCorrect += 1
  next.log = logAnswer(next, { t: now, f: id, ok, q: `track:${step.item.track}` })
  return { explorer: next, earned }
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

function askStep(item: TrackItem, tier: Tier, question: TrackQuestion, label: string): TrackStep {
  return { id: uid(item, 'ask'), item, kind: 'ask', tier, question, label }
}

const SAMPLES = 16

/** The different questions a card can ask at the given levels, own level first. */
export function questionPool(item: TrackItem, tiers: Tier[], explorer: Explorer): TrackQuestion[] {
  const pool = new Map<string, TrackQuestion>()
  for (const tier of tiers) {
    for (let i = 0; i < SAMPLES; i++) {
      const q = item.ask(tier, explorer)
      if (!pool.has(q.prompt)) pool.set(q.prompt, q)
    }
  }
  // Starter-path children can't write yet, so they are never asked to type.
  const all = [...pool.values()]
  const spoken = explorer.track === 'starter' ? all.filter((q) => !q.typed) : all
  return spoken.length ? spoken : all
}

/** What a card remembers about a question it asked (short, since it is saved). */
export function askedKey(q: TrackQuestion): string {
  return voiceKey(q.prompt).slice(0, 8)
}

/** Levels to draw a review from: its own first, then others, so the wording changes each time. */
const REVIEW_TIERS: Record<Tier, Tier[]> = { 1: [1, 2], 2: [2, 3, 1], 3: [3, 2, 1] }

function reviewStep(item: TrackItem, explorer: Explorer): TrackStep {
  const card = explorer.cards[item.id]
  const tier = trackTier(card)
  // Typing an answer waits for level 3.
  const pool = questionPool(item, REVIEW_TIERS[tier], explorer).filter((q, _i, all) => tier === 3 || !q.typed || all.length === 1)
  return askStep(item, tier, freshest(pool, askedKey, card?.asked), TIER_LABEL[tier])
}

/** An easy second try at something missed earlier in the lesson, asked another way when there is one. */
export function trackRetry(item: TrackItem, explorer: Explorer, missed?: TrackStep): TrackStep {
  const easy = questionPool(item, [1], explorer)
  const other = easy.filter((q) => q.prompt !== missed?.question?.prompt)
  return {
    ...askStep(item, 1, shuffle(other.length ? other : easy)[0], 'Try again'),
    retry: true,
    more: missed?.more,
  }
}

/** Does the card's text so far say this answer? */
function taught(lines: string[], answer: string): boolean {
  return lines.join(' ').toLowerCase().includes(answer.toLowerCase())
}

/**
 * The question to try right after a small step: at its level, not one already
 * tried in this card, and about something the card has said if it can be.
 */
export function tryQuestion(item: TrackItem, tier: Tier, explorer: Explorer, lines: string[], tried: string[] = []): TrackQuestion {
  const asks = Array.from({ length: SAMPLES * 2 }, () => item.ask(tier, explorer))
  const fresh = asks.filter((q) => !tried.includes(q.prompt))
  const pool = fresh.length ? fresh : asks
  return pool.find((q) => taught(lines, q.answer)) ?? pool[0]
}

/** One new card as small steps: a little teaching, a try, a little more, another try. */
function newBlock(item: TrackItem, explorer: Explorer): TrackStep[] {
  if (!item.teach) return [askStep(item, 1, item.ask(1, explorer), 'New')]
  const lines = item.teach.lines
  const parts: (SmallStep & { question: TrackQuestion })[] = []
  for (const part of smallSteps(item.id, lines.length)) {
    const soFar = lines.slice(0, part.to)
    const question = tryQuestion(item, part.ask, explorer, soFar, parts.map((p) => p.question.prompt))
    const before = parts[parts.length - 1]
    // Never ask a child to pick a place the card hasn't named: those lines join the step before.
    if (before && question.alsoRight && !taught(soFar, question.answer)) {
      before.to = part.to
      before.sim ||= part.sim
    } else parts.push({ ...part, question })
  }
  return parts.flatMap((part, i) => {
    const more = i < parts.length - 1
    const teach: TrackStep = {
      id: uid(item, 'teach'),
      item,
      kind: 'teach',
      tier: 1,
      label: i ? 'One more thing' : 'New',
      part: { from: part.from, to: part.to, sim: part.sim },
      more,
    }
    return [teach, { ...askStep(item, 1, part.question, 'Practice'), more }]
  })
}

/** The question from memory that ends a simulation: about the part of the card it shows. */
export function simQuestion(item: TrackItem, explorer: Explorer): TrackStep {
  const lines = item.teach?.lines ?? []
  const parts = smallSteps(item.id, lines.length)
  const part = parts.find((p) => p.sim) ?? parts[0]
  return askStep(item, 1, tryQuestion(item, part.ask, explorer, lines.slice(0, part.to)), 'From memory')
}

/**
 * A short track lesson (about 5 minutes): what is due, plus up to two new
 * items (three for flags & capitals), fewer on days with lots to review.
 * Each new item is taught one idea at a time, and each idea is tried straight away.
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
  // One or two new cards, as long as that isn't too many small steps for one sitting.
  const blocks: TrackStep[][] = []
  for (const item of fresh) {
    const block = newBlock(item, explorer)
    const size = blocks.flat().length + block.length
    if (blocks.length && size > MAX_NEW_STEPS) break
    blocks.push(block)
  }

  const steps: TrackStep[] = reviews.splice(0, 2)
  for (const block of blocks) steps.push(...block, ...reviews.splice(0, 2))
  steps.push(...reviews)
  return steps
}
