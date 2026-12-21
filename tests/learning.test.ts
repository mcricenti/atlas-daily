/**
 * Checks for the learning rules that matter most. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { feature } from 'topojson-client'
import { FACTS, UNITS, factsForUnit } from '../src/data/curriculum'
import { ISO2 } from '../src/data/flags'
import { FUN_FACTS } from '../src/data/funFacts'
import { WORLD_PLACES } from '../src/data/geo/worldCoords'
import { countryMatchKey } from '../src/lib/geoData'
import {
  afterRightTry,
  afterWrongTry,
  lockedMsLeft,
  makeGate,
  makePuzzle,
  pinMatches,
  validPin,
} from '../src/lib/parentGate'
import { answerCard, countsAsReview, newCard, type CardState } from '../src/lib/srs'
import { normalizeState, readAloudOn } from '../src/lib/storage'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

// ── Spaced review can't be farmed ────────────────────────────────

test('a right answer on a due place moves it on, once per day', () => {
  const t0 = new Date(2026, 0, 5, 9).getTime()
  let card = newCard('us-me', t0)
  card = answerCard(card, 2, t0)
  assert.equal(card.repetitions, 1)
  // Same day, more right answers (drills, weekly challenge): nothing changes.
  for (let i = 1; i <= 10; i++) card = answerCard(card, 3, t0 + i * 60_000)
  assert.equal(card.repetitions, 1)
  assert.equal(countsAsReview(card, t0 + 2 * HOUR), false)
})

test('four quick drills in one sitting cannot make a place Strong or Mastered', () => {
  const t0 = new Date(2026, 0, 5, 16).getTime()
  let card: CardState = { ...newCard('us-me', t0), introducedAt: t0 }
  for (let i = 0; i < 40; i++) card = answerCard(card, 3, t0 + i * 20_000)
  assert.ok(card.repetitions <= 1)
  assert.equal(card.mastered, false)
})

test('Mastered takes real reviews spread over days', () => {
  let t = new Date(2026, 0, 5, 9).getTime()
  let card = newCard('us-me', t)
  let reviews = 0
  while (!card.mastered && reviews < 20) {
    card = answerCard(card, 2, t)
    reviews += 1
    t = card.dueAt + HOUR // come back when it is due
  }
  assert.ok(card.mastered)
  assert.ok(reviews >= 4)
  assert.ok(card.interval >= 14)
})

test('a miss always counts, even on a place that is not due', () => {
  const t0 = new Date(2026, 0, 5, 9).getTime()
  let card = answerCard(newCard('us-me', t0), 2, t0)
  card = answerCard(card, 0, t0 + HOUR)
  assert.equal(card.repetitions, 0)
  assert.equal(card.lapses, 1)
  // ...and a right answer later the same day doesn't undo it.
  card = answerCard(card, 2, t0 + 2 * HOUR)
  assert.equal(card.repetitions, 0)
  // The next day it counts again.
  card = answerCard(card, 2, t0 + DAY)
  assert.equal(card.repetitions, 1)
})

// ── Questions don't give the answer away ─────────────────────────

const STOP = new Set(['north', 'south', 'west', 'east', 'new', 'island', 'islands', 'republic', 'the', 'and',
  'saint', 'united', 'river', 'mount', 'great', 'lake', 'sea', 'ocean', 'desert', 'canal', 'falls',
  'mountains', 'central', 'city'])
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

test('no clue names its own place or capital', () => {
  const bad: string[] = []
  for (const f of FACTS) {
    const clue = plain(f.clue)
    const words = [...plain(f.name).split(/[^a-z]+/), ...(f.capital ? plain(f.capital).split(/[^a-z]+/) : [])]
    for (const w of words) {
      if (w.length >= 4 && !STOP.has(w) && new RegExp(`\\b${w}`).test(clue)) bad.push(`${f.id}: ${w}`)
    }
  }
  assert.deepEqual(bad, [])
})

// ── Every country is complete ────────────────────────────────────

test('every country has a map shape, capital spot, flag and fun fact', () => {
  const topo = JSON.parse(readFileSync(new URL('../public/geo/countries-50m.json', import.meta.url), 'utf8'))
  const shapes = new Set(
    (feature(topo, topo.objects.countries) as unknown as { features: { properties: { name: string } }[] }).features.map(
      (f) => countryMatchKey(f.properties.name),
    ),
  )
  const problems: string[] = []
  for (const f of FACTS.filter((x) => x.kind === 'country')) {
    // Tuvalu is too small for this map; its tour uses a pin instead.
    if (f.id !== 'wr-tuvalu' && !shapes.has(countryMatchKey(f.name))) problems.push(`${f.id}: no shape`)
    if (!WORLD_PLACES[f.id]) problems.push(`${f.id}: no capital spot`)
    if (!ISO2[f.id]) problems.push(`${f.id}: no flag`)
    if (!FUN_FACTS[f.id]) problems.push(`${f.id}: no fun fact`)
  }
  assert.deepEqual(problems, [])
  const count = (region: string) => FACTS.filter((f) => f.kind === 'country' && f.region === region).length
  assert.equal(count('Africa'), 54)
  assert.equal(count('Europe'), 44)
})

test('units form one unbroken trail', () => {
  const ids = new Set(FACTS.map((f) => f.id))
  assert.equal(ids.size, FACTS.length, 'fact ids are unique')
  UNITS.forEach((u, i) => {
    assert.equal(u.order, i + 1)
    if (i > 0) assert.equal(u.unlockAfter, UNITS[i - 1].id)
    assert.ok(factsForUnit(u.id).length > 0, `${u.id} has places`)
  })
})

// ── Saved progress keeps working ─────────────────────────────────

test('an old save loads, and read-aloud is on unless turned off', () => {
  const old = {
    explorers: [{ id: 'a', name: 'Luca', cards: { 'us-me': newCard('us-me') }, introduced: ['us-me'] }],
    activeExplorerId: 'a',
  }
  const state = normalizeState(old)
  assert.equal(state.explorers.length, 1)
  assert.equal(state.explorers[0].introduced[0], 'us-me')
  assert.equal(readAloudOn(state.explorers[0]), true)
  assert.equal(readAloudOn({ ...state.explorers[0], readAloud: false }), false)
})

// ── Grown-ups lock ───────────────────────────────────────────────

test('parent PIN: right PIN opens, wrong tries lock for longer each time', async () => {
  assert.equal(validPin('12'), false)
  assert.equal(validPin('4821'), true)
  const gate = await makeGate('4821')
  assert.ok(gate.pinHash && !gate.pinHash.includes('4821'))
  assert.equal(await pinMatches(gate, '4821'), true)
  assert.equal(await pinMatches(gate, '1234'), false)

  const now = 1_000_000
  let g = gate
  for (let i = 0; i < 2; i++) g = afterWrongTry(g, now)
  assert.equal(lockedMsLeft(g, now), 0, 'two slips are free')
  g = afterWrongTry(g, now)
  const first = lockedMsLeft(g, now)
  assert.ok(first > 0)
  g = afterWrongTry(g, now)
  assert.ok(lockedMsLeft(g, now) > first, 'lockouts grow')
  assert.equal(lockedMsLeft(afterRightTry(g), now), 0)
})

test('the setup sum is two digits times two digits', () => {
  for (let i = 0; i < 100; i++) {
    const p = makePuzzle()
    assert.ok(p.a >= 10 && p.b >= 10)
    assert.equal(p.answer, p.a * p.b)
  }
})
