/**
 * Fresh questions: each card remembers the last few questions it was asked, so
 * a review asks about the same fact in a different way from last time.
 */
import type { CardState } from './srs'

/** Enough to cover every way one place can be asked about. */
const ASKED_KEPT = 8

/** Notes that this question was just asked. Older saves simply have no list yet. */
export function noteAsked(card: CardState, key: string): CardState {
  return { ...card, asked: [...(card.asked ?? []).filter((k) => k !== key), key].slice(-ASKED_KEPT) }
}

/**
 * The first option (in the order given) that hasn't been asked lately. When all
 * of them have, the one asked longest ago.
 */
export function freshest<T>(options: T[], keyOf: (option: T) => string, asked: string[] = []): T {
  let best = options[0]
  let bestAge = Infinity
  for (const option of options) {
    const at = asked.lastIndexOf(keyOf(option))
    if (at < 0) return option
    if (at < bestAge) {
      best = option
      bestAge = at
    }
  }
  return best
}
