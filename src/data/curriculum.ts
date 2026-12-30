export type { FactKind, GeoFact, Unit } from './curriculum-types'
export { UNITS, STARTER_UNITS, formatPopulation, hasBorders } from './curriculum-types'
import { STARTER_UNITS, UNITS, type GeoFact, type Unit } from './curriculum-types'
import { FACTS_US } from './curriculum-facts-us'
import { FACTS_CANADA } from './curriculum-facts-canada'
import { FACTS_INTL_A } from './curriculum-facts-intl-a'
import { FACTS_INTL_B } from './curriculum-facts-intl-b'
import { FACTS_ASIA_WORLD } from './curriculum-facts-asia-world'
import { FACTS_MORE } from './curriculum-facts-more'

export const FACTS: GeoFact[] = [
  ...FACTS_US,
  ...FACTS_CANADA,
  ...FACTS_INTL_A,
  ...FACTS_INTL_B,
  ...FACTS_ASIA_WORLD,
  ...FACTS_MORE,
]

/** What a unit's places can depend on: the starter home unit uses the home state. */
export type UnitOwner = { homeState?: string } | null | undefined

/** How many neighboring states join the home state in the starter home unit. */
const HOME_NEIGHBORS = 3

/** The U.S. states a grown-up can pick as home, A to Z. */
export function homeStateChoices(): GeoFact[] {
  return FACTS.filter((f) => f.kind === 'state').sort((a, b) => a.name.localeCompare(b.name))
}

/** The home state and a few of the states that touch it (the starter home unit). */
export function homeFacts(homeState: string | undefined): GeoFact[] {
  const home = FACTS.find((f) => f.id === homeState && f.kind === 'state')
  if (!home) return []
  const neighbors = (home.neighbors ?? [])
    .map((name) => FACTS.find((f) => f.kind === 'state' && f.name === name))
    .filter((f): f is GeoFact => Boolean(f))
    .slice(0, HOME_NEIGHBORS)
  return [home, ...neighbors]
}

export function factsForUnit(unitId: string, owner?: UnitOwner): GeoFact[] {
  const starter = STARTER_UNITS.find((u) => u.id === unitId)
  if (starter) {
    if (starter.id === 'starter-home') return homeFacts(owner?.homeState)
    return (starter.factIds ?? [])
      .map((id) => FACTS.find((f) => f.id === id))
      .filter((f): f is GeoFact => Boolean(f))
  }
  return FACTS.filter((f) => f.unitId === unitId)
}

/** Whether a place is part of a unit (starter units borrow places from other units). */
export function unitHasFact(unitId: string, fact: GeoFact, owner?: UnitOwner): boolean {
  if (fact.unitId === unitId) return true
  if (!STARTER_UNITS.some((u) => u.id === unitId)) return false
  return factsForUnit(unitId, owner).some((f) => f.id === fact.id)
}

export function getFact(id: string): GeoFact | undefined {
  return FACTS.find((f) => f.id === id)
}

export function getUnit(id: string): Unit | undefined {
  return UNITS.find((u) => u.id === id) ?? STARTER_UNITS.find((u) => u.id === id)
}

export function isStarterUnit(id: string): boolean {
  return STARTER_UNITS.some((u) => u.id === id)
}

/** The units on an explorer's trail: starter units first for the starter track. */
export function trailUnits(owner?: { track?: 'starter' | 'standard' } | null): Unit[] {
  return owner?.track === 'starter' ? [...STARTER_UNITS, ...UNITS] : UNITS
}

export function distractorsFor(
  fact: GeoFact,
  field: 'name' | 'capital',
  count = 3,
  /** Places to leave out while there are enough others (lookalikes, on the day a place is new) */
  avoid?: (f: GeoFact) => boolean,
): string[] {
  const pool = FACTS.filter(
    (f) =>
      f.id !== fact.id &&
      f.kind === fact.kind &&
      (field === 'capital' ? Boolean(f.capital) : true) &&
      (f.unitId === fact.unitId || f.region === fact.region),
  )
  const mixed = [...pool].sort(() => Math.random() - 0.5)
  const shuffled = avoid ? [...mixed.filter((f) => !avoid(f)), ...mixed.filter(avoid)] : mixed
  const values = shuffled
    .map((f) => (field === 'capital' ? f.capital! : f.name))
    .filter((v, i, arr) => arr.indexOf(v) === i)
  while (values.length < count) {
    const extra = FACTS.filter(
      (f) => f.id !== fact.id && (field === 'capital' ? f.capital : true),
    )
    const pick = extra[Math.floor(Math.random() * extra.length)]
    const val = field === 'capital' ? pick.capital! : pick.name
    if (!values.includes(val) && val !== (field === 'capital' ? fact.capital : fact.name)) {
      values.push(val)
    }
    if (values.length >= count) break
  }
  return values.slice(0, count)
}
