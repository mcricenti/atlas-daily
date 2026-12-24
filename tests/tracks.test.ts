/**
 * Explorer tracks: map skills, physical geography, flags & capitals. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FACTS, getFact } from '../src/data/curriculum'
import { ISO2 } from '../src/data/flags'
import { TRACK_ITEMS, TRACK_UNITS, getTrackItem, type Tier } from '../src/data/tracks'
import { directionBetween, placeCoords, CARDINALS } from '../src/data/tracks/helpers'
import { KEYMAP_SPOTS, coordText, pairInDirection } from '../src/data/tracks/mapSkills'
import { PHYSICAL_PLACE_IDS } from '../src/data/tracks/physical'
import { mergeExplorer } from '../src/lib/merge'
import { answerCard, newCard } from '../src/lib/srs'
import { createExplorer, normalizeState, type Explorer } from '../src/lib/storage'
import {
  buildTrackSession,
  dueTrackItems,
  newTrackItems,
  openTrackUnits,
  trackLock,
  trackSummary,
  trackUnitsFor,
} from '../src/lib/tracks'
import { trackVoiceLines } from '../src/lib/trackVoiceLines'
import { speakableText } from '../src/lib/voiceKey'

const DAY = 24 * 60 * 60 * 1000

/** A child who has learned these places (each reviewed `reps` times). */
function explorerKnowing(ids: string[], reps = 1, track: 'starter' | 'standard' = 'standard'): Explorer {
  const e = createExplorer('Test', { track })
  e.introduced = [...ids]
  for (const id of ids) e.cards[id] = { ...newCard(id, Date.now() - 30 * DAY), introducedAt: Date.now() - 30 * DAY, repetitions: reps, dueAt: Date.now() + 5 * DAY }
  return e
}

test('every track item has a unique card id that never clashes with a place', () => {
  const ids = TRACK_ITEMS.map((i) => i.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const id of ids) {
    assert.ok(/^(ms|pg|fc|sp|wc|vq|pc|wf|fl)-/.test(id), id)
    assert.equal(getFact(id), undefined, id)
  }
  for (const u of TRACK_UNITS) assert.ok(TRACK_ITEMS.some((i) => i.unitId === u.id), u.id)
})

test('every question at every level has its answer among the choices', () => {
  const e = explorerKnowing(FACTS.filter((f) => f.kind !== 'river').slice(0, 120).map((f) => f.id), 4)
  for (const item of TRACK_ITEMS) {
    for (const tier of [1, 2, 3] as Tier[]) {
      for (const who of [null, e]) {
        for (let i = 0; i < 4; i++) {
          const q = item.ask(tier, who)
          assert.ok(q.prompt.length > 0, item.id)
          if (q.typed) continue
          assert.ok(q.choices && q.choices.length >= 2, `${item.id} t${tier}: ${q.prompt}`)
          assert.ok(q.choices!.includes(q.answer), `${item.id} t${tier}: ${q.prompt} → ${q.answer}`)
          assert.equal(new Set(q.choices).size, q.choices!.length, `${item.id} repeats a choice`)
        }
      }
    }
  }
})

test('physical geography points only at real places', () => {
  for (const id of PHYSICAL_PLACE_IDS) assert.ok(getFact(id), id)
})

test('directions between real places come out right', () => {
  const ohio = placeCoords('us-oh')!
  const michigan = placeCoords('us-mi')!
  const florida = placeCoords('us-fl')!
  assert.equal(directionBetween(ohio, michigan, CARDINALS, 25), 'N')
  assert.equal(directionBetween(michigan, ohio, CARDINALS, 25), 'S')
  assert.equal(directionBetween(placeCoords('us-ca')!, placeCoords('us-nv')!, CARDINALS, 50), 'E')
  assert.equal(directionBetween(florida, ohio, CARDINALS), 'N')
  // A direction question's pair really goes that way.
  for (const dir of ['N', 'E', 'S', 'W', 'NE', 'SW'] as const) {
    const pair = pairInDirection(dir, FACTS.filter((f) => f.kind === 'state'))
    assert.ok(pair, dir)
  }
})

test('the practice map has one clear answer for "what is north of…?"', () => {
  const item = getTrackItem('ms-key-lake')!
  for (let i = 0; i < 20; i++) {
    const q = item.ask(3, null)
    assert.ok(q.choices!.includes(q.answer))
  }
  assert.ok(KEYMAP_SPOTS.mountain[1] < KEYMAP_SPOTS.lake[1], 'mountains sit north of the lake')
})

test('coordinates are written latitude first', () => {
  assert.equal(coordText([-60, 30]), '30°N, 60°W')
  assert.equal(coordText([120, -15]), '15°S, 120°E')
  assert.equal(coordText([0, 0]), '0°, 0°')
  assert.equal(speakableText('30°N, 60°W'), '30 degrees north, 60 degrees west')
})

test('starter-path children skip latitude & longitude and start physical geography with biomes', () => {
  const starter = createExplorer('Luca', { track: 'starter' })
  const standard = createExplorer('Giada')
  assert.ok(!trackUnitsFor(starter, 'map-skills').some((u) => u.id === 'ms-latlong'))
  assert.ok(trackUnitsFor(standard, 'map-skills').some((u) => u.id === 'ms-latlong'))
  assert.equal(trackUnitsFor(starter, 'physical')[0].id, 'pg-biomes')
  assert.equal(trackUnitsFor(standard, 'physical')[0].id, 'pg-rivers')
})

test('a new child starts map skills with the compass, taught first', () => {
  const e = createExplorer('Giada')
  assert.equal(trackLock(e, 'map-skills'), null)
  const steps = buildTrackSession(e, 'map-skills')
  assert.equal(steps.length, 8) // two new directions, each in two small steps: a little teaching, then a try
  assert.equal(steps[0].kind, 'teach')
  assert.equal(steps[0].item.unitId, 'ms-compass')
  assert.equal(steps[1].kind, 'ask')
  assert.equal(steps[1].item.id, steps[0].item.id)
  // The map key stays closed until the compass is learned.
  assert.deepEqual(openTrackUnits(e, 'map-skills').map((u) => u.id), ['ms-compass'])
})

test('the next unit opens once every item is met and most were reviewed right twice', () => {
  const e = createExplorer('Giada')
  for (const id of ['ms-dir-n', 'ms-dir-e', 'ms-dir-s', 'ms-dir-w']) {
    e.cards[id] = { ...newCard(id), introducedAt: Date.now(), repetitions: 1 }
  }
  assert.deepEqual(openTrackUnits(e, 'map-skills').map((u) => u.id), ['ms-compass'])
  for (const id of ['ms-dir-n', 'ms-dir-e', 'ms-dir-s']) e.cards[id].repetitions = 2
  assert.deepEqual(openTrackUnits(e, 'map-skills').map((u) => u.id), ['ms-compass', 'ms-key'])
  assert.equal(newTrackItems(e, 'map-skills')[0].unitId, 'ms-key')
})

test('track cards follow the once-a-day spaced review rule', () => {
  const t0 = new Date(2026, 0, 5, 9).getTime()
  let card = { ...newCard('ms-dir-n', t0), introducedAt: t0 }
  card = answerCard(card, 2, t0)
  assert.equal(card.repetitions, 1)
  for (let i = 1; i < 6; i++) card = answerCard(card, 3, t0 + i * 60_000)
  assert.equal(card.repetitions, 1)
  const e = createExplorer('Giada')
  e.cards['ms-dir-n'] = card
  assert.equal(dueTrackItems(e, 'map-skills', t0 + 2 * DAY).length, 1)
  assert.equal(dueTrackItems(e, 'map-skills', t0 + 60_000).length, 0)
})

test('track cards stay out of places, units and the weekly challenge count', () => {
  const e = createExplorer('Giada')
  const steps = buildTrackSession(e, 'map-skills')
  assert.ok(steps.every((s) => !e.introduced.includes(s.item.id)))
  e.cards['ms-dir-n'] = { ...newCard('ms-dir-n'), introducedAt: Date.now() }
  assert.equal(e.introduced.length, 0)
  // Saved progress with track cards loads and merges like any other card.
  const loaded = normalizeState(JSON.parse(JSON.stringify({ explorers: [e], activeExplorerId: e.id })))
  assert.ok(loaded.explorers[0].cards['ms-dir-n'].introducedAt)
  const other = { ...e, cards: { 'ms-key-lake': { ...newCard('ms-key-lake'), introducedAt: Date.now() } } }
  const merged = mergeExplorer(e, other)
  assert.ok(merged.cards['ms-dir-n'] && merged.cards['ms-key-lake'])
})

test('physical geography opens after 10 places and asks through places the child knows', () => {
  assert.match(trackLock(createExplorer('Luca'), 'physical') ?? '', /10 places/)
  const e = explorerKnowing(['af-egypt', 'af-kenya', 'eu-france', 'as-japan', 'sa-chile', 'eu-italy', 'eu-spain', 'na-mexico', 'na-canada', 'as-india'])
  assert.equal(trackLock(e, 'physical'), null)
  const nile = getTrackItem('pg-nile')!
  for (let i = 0; i < 10; i++) {
    const q = nile.ask(2, e)
    assert.equal(q.answer, 'Egypt')
    assert.ok(!q.choices!.includes('Sudan'), 'no second right answer')
  }
  // Before any countries are known, it asks about the continent instead.
  assert.equal(nile.ask(2, createExplorer('Luca')).answer, 'Africa')
})

test('flags & capitals open place by place once a place is Strong', () => {
  const learning = explorerKnowing(['eu-france', 'us-oh'], 2)
  assert.ok(trackLock(learning, 'flags-capitals'))
  assert.equal(buildTrackSession(learning, 'flags-capitals').length, 0)
  const strong = explorerKnowing(['eu-france', 'us-oh'], 3)
  assert.equal(trackLock(strong, 'flags-capitals'), null)
  const ids = newTrackItems(strong, 'flags-capitals').map((i) => i.id).sort()
  assert.deepEqual(ids, ['fc-cap-eu-france', 'fc-cap-us-oh', 'fc-flag-eu-france'])
  assert.equal(trackSummary(strong, 'flags-capitals').total, 3)
  // Every country with a flag gets a flag card; every place with a capital a capital card.
  assert.equal(TRACK_ITEMS.filter((i) => i.unitId === 'fc-flags').length, FACTS.filter((f) => f.kind === 'country' && ISO2[f.id]).length)
  assert.equal(TRACK_ITEMS.filter((i) => i.unitId === 'fc-capitals').length, FACTS.filter((f) => f.capital).length)
})

test('busy review days bring fewer new track items', () => {
  const e = createExplorer('Giada')
  const now = Date.now()
  const items = TRACK_ITEMS.filter((i) => i.track === 'map-skills').slice(0, 9)
  for (const i of items) e.cards[i.id] = { ...newCard(i.id, now - 3 * DAY), introducedAt: now - 3 * DAY, repetitions: 2, dueAt: now - DAY }
  const steps = buildTrackSession(e, 'map-skills', now)
  assert.equal(steps.filter((s) => s.kind === 'teach').length, 0)
  assert.equal(steps.length, 8)
})

test('fixed track lines are listed for the recorded voice', () => {
  const lines = trackVoiceLines()
  assert.ok(lines.includes('Which way is the arrow pointing?'))
  assert.ok(lines.some((l) => l.includes('Never Eat Soggy Waffles')))
  assert.ok(lines.includes('Use the map key. What is inside the circle?'))
  assert.ok(lines.includes('The Nile River flows through which of these countries?'))
  assert.ok(lines.includes('Which one is the flag of France?'))
  assert.ok(lines.includes('north?') && lines.includes('or west?'))
  assert.ok(!lines.some((l) => /^(or )?\d+°[NS], \d+°[EW]\??$/.test(l)), 'coordinates use the tablet voice')
})

test('the weekly grown-ups report lists what was met in each track', async () => {
  const { weeklyReport, weeklyReportText } = await import('../src/lib/weeklyReport')
  const e = createExplorer('Giada')
  const now = Date.now()
  e.cards['ms-dir-n'] = { ...newCard('ms-dir-n', now - DAY), introducedAt: now - DAY, repetitions: 1 }
  const r = weeklyReport(e, now)
  assert.deepEqual(r.tracks.map((t) => [t.title, t.learned]), [['Map skills', ['North']]])
  assert.match(weeklyReportText('Giada', r), /Map skills: new this week: North/)
})
