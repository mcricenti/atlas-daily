/**
 * The six newer Explorer tracks: Earth in space, weather & climate, volcanoes
 * & earthquakes, people & cultures, where things come from, famous landmarks.
 * Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FACTS, getFact } from '../src/data/curriculum'
import { TRACKS, TRACK_ITEMS, TRACK_UNITS, getTrackItem, type Tier, type Visual } from '../src/data/tracks'
import { EARTH_SPACE_CONCEPTS, STATE_ZONE } from '../src/data/tracks/earthSpace'
import { LANDMARKS, LANDMARK_PLACE_IDS } from '../src/data/tracks/landmarks'
import { CULTURES } from '../src/data/tracks/people'
import { VOLCANO_CONCEPTS } from '../src/data/tracks/volcanoes'
import { WEATHER_CONCEPTS } from '../src/data/tracks/weather'
import { WHERE_FROM_CONCEPTS } from '../src/data/tracks/whereFrom'
import { conceptQuestions } from '../src/data/tracks/helpers'
import { newCard } from '../src/lib/srs'
import { createExplorer, type Explorer } from '../src/lib/storage'
import { buildTrackSession, newTrackItems, trackLock, trackSummary, trackUnitsFor } from '../src/lib/tracks'
import { trackVoiceLines } from '../src/lib/trackVoiceLines'

const DAY = 24 * 60 * 60 * 1000
const NEW_TRACKS = ['earth-space', 'weather', 'volcanoes', 'people', 'where-from', 'landmarks'] as const

function explorerKnowing(ids: string[]): Explorer {
  const e = createExplorer('Test')
  e.introduced = [...ids]
  ids.forEach((id, i) => {
    e.cards[id] = { ...newCard(id, Date.now() - 30 * DAY), introducedAt: Date.now() - (30 - i) * DAY, repetitions: 1 }
  })
  return e
}

function visualPlaces(v: Visual | undefined): string[] {
  if (!v) return []
  if (v.type === 'world') return v.fills ?? []
  if (v.type === 'flag') return [v.factId]
  return []
}

test('all six new tracks are listed, each with units and items', () => {
  for (const id of NEW_TRACKS) {
    assert.ok(TRACKS.some((t) => t.id === id), id)
    assert.ok(TRACK_UNITS.some((u) => u.track === id), id)
    assert.ok(TRACK_ITEMS.filter((i) => i.track === id).length >= 10, id)
  }
})

test('the new tracks point only at real places', () => {
  for (const c of CULTURES) {
    assert.ok(getFact(c.place), c.place)
    for (const id of c.alsoTrue ?? []) assert.ok(getFact(id), `${c.place} alsoTrue ${id}`)
  }
  for (const id of LANDMARK_PLACE_IDS) assert.ok(getFact(id), id)
  for (const id of Object.keys(STATE_ZONE)) assert.equal(getFact(id)?.kind, 'state', id)
  for (const item of TRACK_ITEMS.filter((i) => (NEW_TRACKS as readonly string[]).includes(i.track))) {
    for (const id of visualPlaces(item.teach?.visual)) assert.ok(getFact(id), `${item.id} shades ${id}`)
  }
})

test('landmarks already in the daily lessons are not repeated', () => {
  const daily = FACTS.filter((f) => f.kind === 'landmark').map((f) => f.name.toLowerCase())
  for (const l of LANDMARKS) assert.ok(!daily.some((d) => d.includes(l.name.toLowerCase())), l.name)
})

test('fixed questions never list a right answer as a wrong one', () => {
  const concepts = [...EARTH_SPACE_CONCEPTS, ...WEATHER_CONCEPTS, ...VOLCANO_CONCEPTS, ...WHERE_FROM_CONCEPTS]
  for (const c of concepts) {
    for (const q of conceptQuestions(c)) {
      const right = Array.isArray(q.answer) ? q.answer : [q.answer]
      assert.ok(q.wrong.filter((w) => !right.includes(w)).length >= 1, `${c.id}: ${q.prompt}`)
    }
  }
})

test('every new card asks at every level, with no repeated or extra right choices', () => {
  const e = explorerKnowing(FACTS.filter((f) => f.kind !== 'river').map((f) => f.id))
  e.homeState = 'us-il'
  for (const item of TRACK_ITEMS.filter((i) => (NEW_TRACKS as readonly string[]).includes(i.track))) {
    for (const tier of [1, 2, 3] as Tier[]) {
      for (const who of [null, e]) {
        for (let i = 0; i < 6; i++) {
          const q = item.ask(tier, who)
          assert.ok(q.choices!.includes(q.answer), `${item.id} t${tier}`)
          assert.equal(new Set(q.choices).size, q.choices!.length, `${item.id} t${tier} repeats`)
        }
      }
    }
  }
})

test('people & cultures open country by country, never offering a country the question also fits', () => {
  const none = createExplorer('Luca')
  assert.match(trackLock(none, 'people') ?? '', /meet countries/)
  assert.equal(buildTrackSession(none, 'people').length, 0)

  const e = explorerKnowing(['as-china', 'as-south-korea', 'na-mexico', 'eu-france'])
  assert.equal(trackLock(e, 'people'), null)
  assert.deepEqual(
    newTrackItems(e, 'people').map((i) => i.id),
    ['pc-as-china', 'pc-as-south-korea', 'pc-na-mexico', 'pc-eu-france'],
  )
  assert.equal(trackSummary(e, 'people').total, 4)
  const china = getTrackItem('pc-as-china')!
  for (let i = 0; i < 30; i++) {
    const q = china.ask(3, e)
    if (q.answer === 'China') assert.ok(!q.choices!.includes('South Korea'))
  }
  // The language question never offers a second language from the same answer.
  const canada = getTrackItem('pc-na-canada')!
  for (let i = 0; i < 20; i++) {
    const q = canada.ask(2, e)
    assert.equal(q.answer, 'English and French')
    assert.ok(!q.choices!.some((c) => c !== q.answer && /English|French/.test(c)))
  }
})

test('landmark place questions only offer places without that landmark', () => {
  for (const l of LANDMARKS) {
    const item = getTrackItem(`fl-${l.key}`)!
    for (let i = 0; i < 10; i++) {
      const q = item.ask(2, null)
      const others = q.choices!.filter((c) => c !== q.answer)
      for (const o of others) assert.notEqual(LANDMARKS.find((x) => x.name === o)?.place, l.place, `${l.name}: ${o}`)
    }
  }
})

test('time zones are on the standard path only, and ask about the home state', () => {
  const starter = createExplorer('Luca', { track: 'starter' })
  assert.ok(!trackUnitsFor(starter, 'earth-space').some((u) => u.id === 'sp-time-zones'))
  const e = createExplorer('Giada', { homeState: 'us-il' })
  const item = getTrackItem('sp-us-zones')!
  let asked = false
  for (let i = 0; i < 40; i++) {
    const q = item.ask(3, e)
    if (q.prompt.includes('Illinois')) {
      asked = true
      assert.equal(q.answer, 'Central')
    }
  }
  assert.ok(asked)
})

test('a new child can start each open track right away', () => {
  const e = createExplorer('Giada')
  for (const id of ['earth-space', 'weather', 'volcanoes', 'where-from', 'landmarks'] as const) {
    assert.equal(trackLock(e, id), null, id)
    const steps = buildTrackSession(e, id)
    assert.ok(steps.length >= 4 && steps.length <= 12, id)
    // Teach a little, try it, teach a little more, try it.
    steps.forEach((s, i) => assert.equal(s.kind, i % 2 ? 'ask' : 'teach', id))
  }
})

test('the new teaching lines and fixed questions are listed for the recorded voice', () => {
  const lines = trackVoiceLines()
  assert.ok(lines.includes('Earth is always spinning, like a top.'))
  assert.ok(lines.includes('Which ocean does the Ring of Fire go around?'))
  assert.ok(lines.includes('Which country does sushi come from?'))
  assert.ok(lines.includes('Which country is the Eiffel Tower in?'))
  assert.ok(lines.includes('Which country grows the most cacao in the world?'))
  assert.ok(!lines.some((l) => l.includes('your home state')), 'home-state questions use the tablet voice')
})
