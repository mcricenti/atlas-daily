/** The Canadian provinces: their lessons, map and games. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Topology } from 'topojson-specification'
import { FACTS, UNITS, distractorsFor, factsForUnit, getUnit, type GeoFact } from '../src/data/curriculum'
import { FUN_FACTS } from '../src/data/funFacts'
import { GEO_FACTS } from '../src/data/geo/geoFacts'
import { WORLD_PLACES } from '../src/data/geo/worldCoords'
import { MAP_H, MAP_W, anchorForFact, buildAtlas, pointForFact, shapeForFact } from '../src/lib/geoData'
import { decksFor } from '../src/lib/mapGames'
import { quickReady } from '../src/lib/quickRecall'
import { buildDailySession, makeQuestion, makeReview, modesFor } from '../src/lib/session'
import { newCard } from '../src/lib/srs'
import { createExplorer, isUnitUnlocked, nextUnitId, unitReadyForPlacement } from '../src/lib/storage'
import { buildTour, tourContextFor } from '../src/lib/tour'

const topo = JSON.parse(readFileSync(new URL('../public/geo/canada-provinces.json', import.meta.url), 'utf8')) as Topology
const atlas = buildAtlas(topo, 'canada')
const provinces = factsForUnit('canada-provinces')
const by = (id: string) => provinces.find((f) => f.id === id)!

const CAPITALS: Record<string, string> = {
  'British Columbia': 'Victoria',
  Alberta: 'Edmonton',
  Saskatchewan: 'Regina',
  Manitoba: 'Winnipeg',
  Ontario: 'Toronto',
  Quebec: 'Quebec City',
  'New Brunswick': 'Fredericton',
  'Nova Scotia': 'Halifax',
  'Prince Edward Island': 'Charlottetown',
  'Newfoundland and Labrador': 'St. John’s',
}

test('all ten provinces are there, each with its capital', () => {
  const plain = (s?: string) => s?.replace(/’/g, "'")
  assert.equal(provinces.length, 10)
  for (const [name, capital] of Object.entries(CAPITALS)) {
    assert.equal(plain(provinces.find((f) => f.name === name)?.capital), plain(capital), name)
  }
})

test('the stop comes right after the U.S. ones, and the rest of the trail still follows', () => {
  assert.deepEqual(UNITS.slice(4, 7).map((u) => u.id), ['us-west', 'canada-provinces', 'world-basics'])
  assert.deepEqual(UNITS.map((u) => u.order), UNITS.map((_, i) => i + 1))
  const e = createExplorer('Ada')
  assert.equal(nextUnitId(e, 'us-west'), 'canada-provinces')
  assert.equal(nextUnitId(e, 'canada-provinces'), 'world-basics')
  assert.equal(isUnitUnlocked(e, 'canada-provinces'), false)
  assert.equal(isUnitUnlocked({ ...e, completedUnits: ['us-west'] }, 'canada-provinces'), true)
  // Someone already further along keeps their place, and isn't sent back into finished stops later.
  const far = { ...e, currentUnitId: 'north-america', completedUnits: ['us-west', 'world-basics'] }
  assert.equal(isUnitUnlocked(far, 'canada-provinces'), true)
  assert.equal(nextUnitId(far, 'canada-provinces'), 'north-america')
})

test('every province is on the map of Canada, with its capital inside the picture', () => {
  assert.equal(atlas.shapes.length, 13, 'ten provinces and three territories')
  for (const f of provinces) {
    const shape = shapeForFact(atlas, f)
    assert.ok(shape, f.id)
    assert.ok(anchorForFact(atlas, f), f.id)
    const [x, y] = pointForFact(atlas, f)!
    assert.ok(x > 0 && x < MAP_W && y > 0 && y < MAP_H, `${f.id}: ${x},${y}`)
    assert.ok(WORLD_PLACES[f.id], f.id)
    assert.ok(FUN_FACTS[f.id], f.id)
  }
})

test('borders and sizes are the real ones', () => {
  const next = (id: string) => [...GEO_FACTS[id].borderNames].sort()
  assert.deepEqual(next('ca-ab'), ['British Columbia', 'Northwest Territories', 'Saskatchewan'])
  assert.deepEqual(next('ca-on'), ['Manitoba', 'Quebec'])
  assert.deepEqual(next('ca-ns'), ['New Brunswick'])
  assert.deepEqual(next('ca-pe'), [])
  // Square miles, from Statistics Canada; the outlines are a little simplified.
  const real: Record<string, number> = { 'ca-qc': 595_391, 'ca-on': 415_598, 'ca-bc': 364_764, 'ca-pe': 2185 }
  for (const [id, area] of Object.entries(real)) {
    assert.ok(Math.abs(GEO_FACTS[id].areaSqMi / area - 1) < 0.04, `${id}: ${GEO_FACTS[id].areaSqMi}`)
  }
})

test('every kind of question works, and wrong choices are other provinces', () => {
  const names = new Set(provinces.map((f) => f.name))
  const capitals = new Set(provinces.map((f) => f.capital))
  for (const f of provinces) {
    assert.ok(distractorsFor(f, 'name', 3).every((n) => names.has(n)), f.id)
    for (const tier of [1, 2, 3] as const) {
      for (const kind of modesFor(f, tier)) {
        assert.notEqual(kind, 'flag', 'provinces have no flag pictures')
        for (let i = 0; i < 5; i++) {
          const q = makeQuestion(f, kind, 'x')
          assert.doesNotMatch(q.prompt + (q.openPrompt ?? '') + (q.explain ?? ''), /undefined|\bcountry\b|\bstate\b/, `${f.id} ${kind}`)
          for (const c of q.choices ?? []) assert.ok(names.has(c) || capitals.has(c), `${f.id} ${kind}: ${c}`)
          if (q.choices) assert.ok(q.choices.includes(q.answer), `${f.id} ${kind}`)
        }
      }
    }
  }
  assert.equal(modesFor(by('ca-pe'), 2).includes('neighbor'), false, 'an island has no neighbor question')
})

test('tours read well: an island, one neighbor, many neighbors', () => {
  const text = (f: GeoFact) => buildTour(f, tourContextFor(atlas, f)).map((s) => `${s.say ?? ''} ${s.caption}`).join('\n')
  for (const f of provinces) assert.doesNotMatch(text(f), /undefined|NaN|\bstate\b/, f.id)
  assert.match(text(by('ca-ns')), /New Brunswick/)
  assert.match(text(by('ca-ab')), /Northwest Territories/)
  assert.ok(getUnit('canada-provinces'))
})

test('a child who gets there is taught provinces, then plays them, then places them on the map', () => {
  const e = createExplorer('Ada')
  e.currentUnitId = 'canada-provinces'
  const first = buildDailySession(e).filter((s) => s.kind === 'teach')
  assert.ok(first.length >= 1)
  for (const f of provinces) {
    e.introduced.push(f.id)
    e.cards[f.id] = { ...newCard(f.id), introducedAt: 1, repetitions: 3, interval: 5, streak: 3 }
  }
  assert.ok(unitReadyForPlacement(e))
  assert.ok(decksFor(e).some((d) => d.facts.length === 10 && d.facts.every((f) => f.kind === 'province')))
  assert.ok(quickReady(e).some((s) => s.id === 'provinces'))
  assert.ok(makeReview(e, by('ca-bc')).prompt)
  assert.equal(FACTS.filter((f) => f.kind === 'province').length, 10)
})
