/** SM-2 inspired spaced repetition for geography facts. */

export type CardState = {
  factId: string
  /** Ease factor (min 1.3) */
  ease: number
  /** Interval in days */
  interval: number
  repetitions: number
  dueAt: number
  /** Consecutive correct in a row across sessions */
  streak: number
  lapses: number
  introducedAt?: number
  /** When its tour was last given again (see lib/moves.ts) */
  touredAt?: number
  mastered: boolean
  /** Local day (YYYY-MM-DD) this card's schedule last changed, so it moves at most once a day */
  lastReviewDay?: string
  /** The last few questions asked about this card, newest last (see lib/fresh.ts) */
  asked?: string[]
  /** Due before its time, because it was missed in a game (no coin for the next review) */
  early?: boolean
  /** The most reviews in a row a coin has been paid for (see lib/coins.ts) */
  paid?: number
}

export type Grade = 0 | 1 | 2 | 3
/** 0 = miss, 1 = hard, 2 = good, 3 = easy */

const DAY = 24 * 60 * 60 * 1000

export function newCard(factId: string, now = Date.now()): CardState {
  return {
    factId,
    ease: 2.5,
    interval: 0,
    repetitions: 0,
    dueAt: now,
    streak: 0,
    lapses: 0,
    mastered: false,
  }
}

export function isDue(card: CardState, now = Date.now()): boolean {
  return card.dueAt <= now
}

/** Local calendar day, so an evening lesson counts for the right day. */
export function dayKey(now = Date.now()): string {
  const d = new Date(now)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/**
 * A right answer only counts as a spaced review when the place is due and has
 * not already been reviewed today. Extra practice (drills, the weekly
 * challenge, a second question about a place learned a minute ago) is still
 * logged, but it can't push a place toward "Mastered" in one sitting.
 */
export function countsAsReview(card: CardState, now = Date.now()): boolean {
  return isDue(card, now) && card.lastReviewDay !== dayKey(now)
}

/**
 * Grade one answer. Misses always count (they bring the place back soon);
 * right answers move the schedule only when `countsAsReview` says so.
 */
export function answerCard(card: CardState, grade: Grade, now = Date.now()): CardState {
  if (grade !== 0 && !countsAsReview(card, now)) return card
  return { ...reviewCard(card, grade, now), lastReviewDay: dayKey(now) }
}

export function reviewCard(
  card: CardState,
  grade: Grade,
  now = Date.now(),
): CardState {
  const next = { ...card }
  delete next.early

  if (grade === 0) {
    next.repetitions = 0
    next.interval = 0
    next.dueAt = now + 10 * 60 * 1000 // re-ask later today
    next.streak = 0
    next.lapses += 1
    next.ease = Math.max(1.3, next.ease - 0.2)
    next.mastered = false
    return next
  }

  if (next.repetitions === 0) {
    next.interval = grade === 1 ? 0.25 : grade === 2 ? 1 : 2
  } else if (next.repetitions === 1) {
    next.interval = grade === 1 ? 1 : grade === 2 ? 3 : 5
  } else {
    const mult = grade === 1 ? 1.2 : grade === 2 ? next.ease : next.ease * 1.3
    next.interval = Math.max(1, Math.round(next.interval * mult * 10) / 10)
  }

  next.repetitions += 1
  next.streak += 1
  next.ease =
    grade === 1
      ? Math.max(1.3, next.ease - 0.15)
      : grade === 3
        ? next.ease + 0.1
        : next.ease
  next.dueAt = now + next.interval * DAY
  next.mastered = next.repetitions >= 4 && next.interval >= 14 && next.streak >= 3
  return next
}

/**
 * Makes a card due now. Its gap shrinks to the days that really went by, so
 * coming back early can't carry a place to "Mastered" sooner.
 */
export function bringForward(card: CardState, now: number): CardState {
  const since = (now - (card.dueAt - card.interval * DAY)) / DAY
  return { ...card, early: true, dueAt: now, interval: Math.min(card.interval, Math.max(0.25, Math.round(since * 10) / 10)) }
}

export function masteryLabel(card: CardState | undefined): string {
  if (!card || !card.introducedAt) return 'New'
  if (card.mastered) return 'Mastered'
  if (card.repetitions >= 3) return 'Strong'
  if (card.repetitions >= 1) return 'Learning'
  return 'Introduced'
}
