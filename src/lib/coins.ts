/**
 * Trail Coins pay for remembering, not for finishing, guessing or replaying:
 *
 * - 1 for each due review answered right after a day or more away, the first time
 *   a place gets that far
 * - 3 when a place or extra-lesson card becomes Mastered
 * - 3 for the first finished lesson of the day, however it went, and 1 more
 *   when something missed before was won back in it
 * - games and quick recall: 1 for each new step a personal best climbs, so a
 *   replay at the same level pays nothing and every game has a last coin
 *
 * (Weekly trophies and the once-per-stop map placement are paid where they happen.)
 */
import { countsAsReview, dayKey, type CardState, type Grade } from './srs'
import type { Explorer } from './storage'

export const COIN = { remembered: 1, mastered: 3, tried: 3, wonBack: 1 } as const

/** What one lesson has earned so far, for the end screen. */
export type LessonCoins = { remembered: number; mastered: number; wonBack: number; tried: boolean }

export const NO_COINS: LessonCoins = { remembered: 0, mastered: 0, wonBack: 0, tried: false }

/**
 * What an answer was worth, and the card with a note of what has been paid.
 * `before` is the card as it was when the question came up.
 *
 * A coin is for remembering longer than ever before: once a place has been
 * right three times in a row, forgetting it and climbing back pays nothing until
 * the fourth. So missing on purpose, to be asked more often, only loses coins.
 */
export function payForAnswer(
  before: CardState,
  after: CardState,
  grade: Grade,
  now = Date.now(),
): { card: CardState; earned: Omit<LessonCoins, 'tried'> } {
  // Picking from the choices after "I'm not sure" (grade 1) is fine, but it isn't remembering yet.
  const recalled = grade >= 2 && countsAsReview(before, now)
  const further = after.repetitions > (before.paid ?? 0)
  // First tries right after a tour, and cards a game made due early, don't pay.
  const remembered = recalled && further && before.repetitions >= 1 && !before.early
  const mastered = after.mastered && !before.mastered && further
  return {
    card: remembered || mastered ? { ...after, paid: after.repetitions } : after,
    earned: {
      remembered: remembered ? 1 : 0,
      mastered: mastered ? 1 : 0,
      wonBack: recalled && before.lapses > 0 && !remembered ? 1 : 0,
    },
  }
}

export function addCoins(a: LessonCoins, b: Omit<LessonCoins, 'tried'>): LessonCoins {
  return {
    ...a,
    remembered: a.remembered + b.remembered,
    mastered: a.mastered + b.mastered,
    wonBack: a.wonBack + b.wonBack,
  }
}

/** Coins given on the spot for one answer. */
export function answerCoins(x: Omit<LessonCoins, 'tried'>): number {
  return x.remembered * COIN.remembered + x.mastered * COIN.mastered
}

export function lessonCoinTotal(x: LessonCoins): number {
  return answerCoins(x) + (x.tried ? COIN.tried + (x.wonBack ? COIN.wonBack : 0) : 0)
}

/** The first finished lesson of the day pays for showing up and trying. */
export function payForTrying(explorer: Explorer, coins: LessonCoins, now = Date.now()): { explorer: Explorer; coins: LessonCoins } {
  const today = dayKey(now)
  if (explorer.tryCoinDay === today) return { explorer, coins }
  const paid = { ...coins, tried: true }
  return {
    explorer: {
      ...explorer,
      tryCoinDay: today,
      trailCoins: explorer.trailCoins + lessonCoinTotal(paid) - lessonCoinTotal(coins),
    },
    coins: paid,
  }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** One line per reason, for the end of a lesson. */
export function coinReasons(x: LessonCoins): { text: string; coins: number }[] {
  const out: { text: string; coins: number }[] = []
  if (x.remembered) out.push({ text: `You remembered ${plural(x.remembered, 'thing')} from another day`, coins: x.remembered })
  if (x.mastered) out.push({ text: `${plural(x.mastered, 'new one')} Mastered`, coins: x.mastered * COIN.mastered })
  if (x.tried) out.push({ text: 'You practiced today', coins: COIN.tried })
  if (x.tried && x.wonBack) out.push({ text: 'You won back something you missed before', coins: COIN.wonBack })
  return out
}

// ── Games ────────────────────────────────────────────────────────

/** Steps a score (percent) has climbed: 20, 40, 60, 80, 100. */
export function scoreStep(pct: number | undefined): number {
  return pct === undefined ? 0 : Math.floor(Math.max(0, Math.min(100, pct)) / 20)
}

const PACE_STEPS = [12, 8, 5, 3.5, 2.5]

/** Steps a fill-the-map time has climbed, by seconds per place. */
export function paceStep(seconds: number | undefined, places: number): number {
  if (seconds === undefined || places <= 0) return 0
  return PACE_STEPS.filter((s) => seconds / places <= s).length
}

/** Coins for a game: how many steps the best climbed past the old best. */
export function climbCoins(oldStep: number, newStep: number): number {
  return Math.max(0, newStep - oldStep)
}
