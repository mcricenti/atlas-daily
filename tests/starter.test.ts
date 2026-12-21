/**
 * The starter track for younger explorers. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FACTS, STARTER_UNITS, UNITS, factsForUnit, homeFacts, trailUnits } from '../src/data/curriculum'
import { buildDailySession } from '../src/lib/session'
import {
  createExplorer,
  markPlacementCleared,
  maybeAdvanceUnit,
  nextUnitId,
  normalizeState,
  setTrack,
} from '../src/lib/storage'

test('starter units borrow the real continent and ocean places', () => {
  const continents = factsForUnit('starter-continents')
  const oceans = factsForUnit('starter-oceans')
  assert.equal(continents.length, 7)
  assert.equal(oceans.length, 5)
  assert.ok(continents.every((f) => f.kind === 'continent' && f.unitId === 'world-basics'))
  assert.ok(oceans.every((f) => f.kind === 'ocean'))
  // Every place in a starter unit is a real place, so progress counts in both trails.
  for (const u of STARTER_UNITS) {
    for (const id of u.factIds ?? []) assert.ok(FACTS.some((f) => f.id === id), id)
  }
})

test('the home unit is the home state and up to three states next door', () => {
  assert.deepEqual(homeFacts(undefined), [])
  const il = homeFacts('us-il')
  assert.equal(il[0].name, 'Illinois')
  assert.ok(il.length >= 2 && il.length <= 4)
  assert.ok(il.slice(1).every((f) => f.kind === 'state' && f.id !== 'us-il'))
  // Alaska touches no state: just Alaska.
  assert.deepEqual(homeFacts('us-ak').map((f) => f.name), ['Alaska'])
  assert.deepEqual(factsForUnit('starter-home', { homeState: 'us-il' }), il)
})

test('a starter explorer starts with continents, then oceans, home, then the states', () => {
  const luca = createExplorer('Luca', { track: 'starter', homeState: 'us-tx' })
  assert.equal(luca.currentUnitId, 'starter-continents')
  assert.deepEqual(
    trailUnits(luca).slice(0, 4).map((u) => u.id),
    ['starter-continents', 'starter-oceans', 'starter-home', UNITS[0].id],
  )
  // The first lesson teaches continents.
  const steps = buildDailySession(luca)
  const taught = steps.filter((s) => s.kind === 'teach').map((s) => s.fact)
  assert.ok(taught.length > 0)
  assert.ok(taught.every((f) => f.kind === 'continent'))

  let next = markPlacementCleared(luca, 'starter-continents')
  assert.equal(next.currentUnitId, 'starter-oceans')
  next = markPlacementCleared(next, 'starter-oceans')
  assert.equal(next.currentUnitId, 'starter-home')
  next = markPlacementCleared(next, 'starter-home')
  assert.equal(next.currentUnitId, 'us-northeast')
})

test('with no home state picked, the home stop is skipped instead of getting stuck', () => {
  const luca = createExplorer('Luca', { track: 'starter' })
  const done = { ...luca, completedUnits: ['starter-continents', 'starter-oceans'] }
  assert.equal(nextUnitId(done, 'starter-oceans'), 'us-northeast')
  const stuck = { ...done, currentUnitId: 'starter-home' }
  assert.equal(maybeAdvanceUnit(stuck).currentUnitId, 'us-northeast')
})

test('the standard trail is unchanged, and switching paths keeps progress', () => {
  const giada = createExplorer('Giada')
  assert.equal(giada.track, 'standard')
  assert.equal(giada.currentUnitId, UNITS[0].id)
  assert.equal(trailUnits(giada), UNITS)
  assert.equal(nextUnitId(giada, 'us-northeast'), 'us-southeast')

  const midway = { ...giada, currentUnitId: 'us-midwest', completedUnits: ['us-northeast', 'us-southeast'] }
  const starter = setTrack(midway, 'starter')
  assert.equal(starter.currentUnitId, 'starter-continents')
  assert.deepEqual(starter.completedUnits, midway.completedUnits)
  // After the starter stops, the trail picks up at the first unfinished unit.
  assert.equal(nextUnitId(starter, 'starter-home'), 'us-midwest')
  assert.equal(setTrack(starter, 'standard').currentUnitId, 'us-midwest')
})

test('an old save with no track loads as the standard path', () => {
  const state = normalizeState({ explorers: [{ id: 'a', name: 'Giada', currentUnitId: 'us-west' }] })
  assert.equal(state.explorers[0].currentUnitId, 'us-west')
  assert.equal(trailUnits(state.explorers[0]), UNITS)
})
