/**
 * Flags & capitals: an add-on review stream for places a child already knows
 * well. Each place gets its own flag card and capital card, which open once the
 * place itself is Strong (three spaced reviews right) in the daily lessons.
 * The questions reuse the daily lessons' wording, so recorded clips are shared.
 */
import { FACTS, distractorsFor, type GeoFact } from '../curriculum'
import { ISO2 } from '../flags'
import type { Explorer } from '../../lib/storage'
import { shuffle, withChoices } from './helpers'
import type { Tier, TrackItem, TrackQuestion, TrackUnit } from './types'

export const FLAG_CAPITAL_UNITS: TrackUnit[] = [
  {
    id: 'fc-flags',
    track: 'flags-capitals',
    title: 'Flags',
    subtitle: 'Flags of the countries you know well',
    icon: '🏳️',
  },
  {
    id: 'fc-capitals',
    track: 'flags-capitals',
    title: 'Capitals',
    subtitle: 'Capitals of the places you know well',
    icon: '⭐',
  },
]

/** How many spaced reviews right before a place's flag and capital cards open. */
export const FC_UNLOCK_REPS = 3

/** Look-alike flags first: other countries from the same unit, then the same region. */
function flagLookalikes(fact: GeoFact, count: number): string[] {
  const withFlag = FACTS.filter((f) => f.id !== fact.id && ISO2[f.id] && f.kind === 'country')
  const sameUnit = shuffle(withFlag.filter((f) => f.unitId === fact.unitId))
  const sameRegion = shuffle(withFlag.filter((f) => f.region === fact.region && f.unitId !== fact.unitId))
  const rest = shuffle(withFlag.filter((f) => f.region !== fact.region))
  return [...sameUnit, ...sameRegion, ...rest].slice(0, count).map((f) => f.id)
}

function flagItem(fact: GeoFact): TrackItem {
  return {
    id: `fc-flag-${fact.id}`,
    track: 'flags-capitals',
    unitId: 'fc-flags',
    title: `Flag of ${fact.name}`,
    teach: {
      lines: [`This is the flag of ${fact.name}.`],
      visual: { type: 'flag', factId: fact.id },
    },
    ask(tier: Tier): TrackQuestion {
      if (tier >= 2) {
        // Pick the flag: harder at level 3 with more look-alikes.
        const ids = shuffle([fact.id, ...flagLookalikes(fact, tier === 3 ? 5 : 3)])
        return {
          prompt: `Which one is the flag of ${fact.name}?`,
          answer: fact.id,
          choices: ids,
          flagChoices: true,
          fixed: true,
        }
      }
      return {
        prompt: 'Which country has this flag?',
        answer: fact.name,
        choices: withChoices(fact.name, distractorsFor(fact, 'name', 6)),
        visual: { type: 'flag', factId: fact.id },
        fixed: true,
      }
    },
  }
}

function capitalItem(fact: GeoFact): TrackItem {
  const what = fact.kind === 'state' || fact.kind === 'province' ? fact.kind : 'country'
  return {
    id: `fc-cap-${fact.id}`,
    track: 'flags-capitals',
    unitId: 'fc-capitals',
    title: `${fact.name}, ${fact.capital}`,
    ask(tier: Tier): TrackQuestion {
      if (tier >= 3) {
        return { prompt: `Type the capital of ${fact.name}`, answer: fact.capital!, typed: true, fixed: true }
      }
      if (tier === 2) {
        return {
          prompt: `${fact.capital} is the capital of which ${what}?`,
          answer: fact.name,
          choices: withChoices(fact.name, distractorsFor(fact, 'name', 6)),
          fixed: true,
        }
      }
      return {
        prompt: `What is the capital of ${fact.name}?`,
        answer: fact.capital!,
        choices: withChoices(fact.capital!, distractorsFor(fact, 'capital', 6)),
        fixed: true,
      }
    },
  }
}

export const FLAG_CAPITAL_ITEMS: TrackItem[] = [
  ...FACTS.filter((f) => f.kind === 'country' && ISO2[f.id]).map(flagItem),
  ...FACTS.filter((f) => f.capital).map(capitalItem),
]

/** The daily-lesson place behind a flags & capitals card. */
export function baseFactId(itemId: string): string | null {
  const m = /^fc-(?:flag|cap)-(.+)$/.exec(itemId)
  return m ? m[1] : null
}

/** A place's flag and capital cards open once the place is Strong. */
export function fcItemOpen(explorer: Explorer, itemId: string): boolean {
  const base = baseFactId(itemId)
  return Boolean(base && (explorer.cards[base]?.repetitions ?? 0) >= FC_UNLOCK_REPS)
}
