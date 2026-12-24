/**
 * The four learning rules: answer before choices, mastery only from due
 * reviews, fresh questions at each review, and small steps.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FACTS, factsForUnit } from '../src/data/curriculum'
import { TRACK_ITEMS, getTrackItem } from '../src/data/tracks'
import { LAB, SIM_FOR_CARD } from '../src/data/tracks/sims'
import { PLANNED_CARDS, smallSteps } from '../src/data/tracks/smallSteps'
import { answerFirstMode, checkFirstTry, needsChoices, openPrompt } from '../src/lib/answerFirst'
import { freshest, noteAsked } from '../src/lib/fresh'
import { buildDailySession, makeQuestion, makeReview } from '../src/lib/session'
import { answerCard, bringForward, newCard } from '../src/lib/srs'
import { createExplorer, normalizeState, type Explorer } from '../src/lib/storage'
import { askedKey, buildTrackSession, questionPool, simQuestion, trackRetry } from '../src/lib/tracks'

const DAY = 24 * 60 * 60 * 1000
const ohio = FACTS.find((f) => f.id === 'us-oh')!

function knows(e: Explorer, ids: string[], repetitions: number): Explorer {
  e.introduced = ids
  for (const id of ids) {
    e.cards[id] = { ...newCard(id), introducedAt: 1, repetitions, interval: 1, dueAt: Date.now() - DAY }
  }
  return e
}

// ── 1. Answer before choices ─────────────────────────────────────

test('a child who cannot write yet is asked to say it, never to type it', () => {
  assert.equal(answerFirstMode('starter'), 'say')
  assert.equal(answerFirstMode('standard'), 'type')
  const luca = knows(createExplorer('Luca', { track: 'starter' }), ['us-oh'], 6)
  for (let i = 0; i < 60; i++) assert.notEqual(makeReview(luca, ohio).kind, 'type')
  const item = getTrackItem('fc-cap-us-oh')!
  assert.ok(questionPool(item, [3, 2, 1], luca).every((q) => !q.typed))
})

test('questions that lean on their choices are reworded for the first try', () => {
  assert.equal(openPrompt('Which of these countries is warm all year?'), 'Which country is warm all year?')
  assert.equal(openPrompt('The Alps are in which of these countries?'), 'The Alps are in which country?')
  assert.equal(openPrompt('Which one is the flag of Japan?'), 'What does the flag of Japan look like?')
  assert.equal(openPrompt('What is the sun?'), 'What is the sun?')
  assert.ok(needsChoices('Which one is bigger?'))
  assert.equal(makeQuestion(ohio, 'neighbor', '').openPrompt, 'Which state shares a border with Ohio?')
  assert.match(makeQuestion(ohio, 'name', '').openPrompt!, /^Which state is this\? /)
  // No question shown before its choices still says "of these".
  for (const item of TRACK_ITEMS) {
    for (const tier of [1, 2, 3] as const) {
      const q = item.ask(tier, null)
      if (q.choices && !needsChoices(q.prompt)) assert.ok(!/of these/.test(openPrompt(q.prompt)), q.prompt)
    }
  }
})

test('a typed first try is kind to spelling but never takes one answer for another', () => {
  assert.equal(checkFirstTry('columbus', ['Columbus']), 'exact')
  assert.equal(checkFirstTry('colombus', ['Columbus']), 'close')
  assert.equal(checkFirstTry('east', ['In the east']), 'exact')
  assert.equal(checkFirstTry('in the west', ['In the east']), 'wrong')
  assert.equal(checkFirstTry('southeast', ['northeast']), 'wrong')
  assert.equal(checkFirstTry('northwest', ['northeast']), 'wrong')
  assert.equal(checkFirstTry('Southern Hemisphere', ['Northern Hemisphere']), 'wrong')
  assert.equal(checkFirstTry('Austria', ['Australia']), 'wrong')
  assert.equal(checkFirstTry('12 hours', ['24 hours']), 'wrong')
  assert.equal(checkFirstTry('24 hours', ['24 hours']), 'exact')
  assert.equal(checkFirstTry('45', ['30']), 'wrong')
  assert.equal(checkFirstTry('  ', ['Ohio']), 'wrong')
  // Any real neighbor is right, not only the one in the choices.
  const q = makeQuestion(ohio, 'neighbor', '')
  assert.equal(checkFirstTry('michigan', [q.answer, ...q.alsoRight!]), 'exact')
  assert.equal(checkFirstTry('texas', [q.answer, ...q.alsoRight!]), 'wrong')
})

// ── 2. Mastery only from due reviews ─────────────────────────────

test('no amount of practice in one day masters a place, and it takes days of due reviews', () => {
  let now = new Date(2026, 0, 5, 9).getTime()
  let card = newCard('us-oh', now)
  for (let i = 0; i < 50; i++) card = answerCard(card, 3, now + i * 60_000)
  assert.equal(card.repetitions, 1)
  assert.equal(card.mastered, false)
  let days = 0
  while (!card.mastered && days < 60) {
    days += 1
    now += DAY
    card = answerCard(card, 2, now)
  }
  assert.ok(days >= 7 && days < 60, `${days} days`)
})

test('a place missed in a map game comes back early without racing to Mastered', () => {
  const now = Date.now()
  const card = { ...newCard('us-oh'), repetitions: 4, streak: 4, interval: 12, dueAt: now + 10 * DAY }
  const early = bringForward(card, now)
  assert.equal(early.dueAt, now)
  assert.equal(early.interval, 2) // two days had really gone by, not twelve
  assert.equal(answerCard(early, 2, now).mastered, false)
})

// ── 3. Fresh questions ───────────────────────────────────────────

test('the freshest question is one not asked yet, then the one asked longest ago', () => {
  const same = (s: string) => s
  assert.equal(freshest(['a', 'b', 'c'], same, ['a', 'b']), 'c')
  assert.equal(freshest(['a', 'b', 'c'], same, ['b', 'c', 'a']), 'b')
  assert.equal(freshest(['a'], same, ['a']), 'a')
  let card = newCard('x')
  for (const k of ['a', 'b', 'a']) card = noteAsked(card, k)
  assert.deepEqual(card.asked, ['b', 'a'])
})

test('a place is asked about in a different way at every review', () => {
  for (const reps of [1, 3, 6]) {
    const e = knows(createExplorer('Giada'), ['us-oh', 'us-in', 'us-mi'], reps)
    const kinds: string[] = []
    for (let i = 0; i < 6; i++) {
      const { kind } = makeReview(e, ohio)
      e.cards['us-oh'] = noteAsked(e.cards['us-oh'], kind)
      kinds.push(kind)
    }
    for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1])
    assert.ok(new Set(kinds).size >= 3, kinds.join())
  }
})

test('every extra-lesson card has several questions and never repeats one back to back', () => {
  const e = createExplorer('Giada')
  e.introduced = FACTS.map((f) => f.id)
  for (const item of TRACK_ITEMS) {
    // Coordinates always ask "Where is the dot?" at first, with the dot somewhere new each time.
    const enough = item.id === 'ms-ll-coords' ? 1 : 2
    assert.ok(questionPool(item, [2, 3, 1], e).length >= enough, item.id)
  }
  const id = 'sp-spin'
  e.cards[id] = { ...newCard(id), introducedAt: 1, repetitions: 2, dueAt: 0 }
  const seen: string[] = []
  for (let i = 0; i < 6; i++) {
    const ask = buildTrackSession(e, 'earth-space').find((s) => s.item.id === id && s.kind === 'ask')!
    seen.push(ask.question!.prompt)
    e.cards[id] = noteAsked(e.cards[id], askedKey(ask.question!))
  }
  assert.equal(new Set(seen.slice(0, 3)).size, 3)
  assert.deepEqual(seen.slice(0, 3), seen.slice(3))
})

test('progress saved before this change still loads and works', () => {
  const old = JSON.parse(
    JSON.stringify({ explorers: [knows(createExplorer('Giada'), ['us-oh'], 3)], activeExplorerId: null }),
  )
  const e = normalizeState(old).explorers[0]
  assert.equal(e.cards['us-oh'].asked, undefined)
  assert.equal(e.cards['us-oh'].repetitions, 3)
  assert.ok(makeReview(e, ohio).prompt)
  assert.ok(buildDailySession(e).length > 0)
})

// ── 4. Small steps, and one question from memory ─────────────────

test('small steps cover every line of every card once, with one simulation at most', () => {
  for (const id of PLANNED_CARDS) assert.ok(getTrackItem(id), id)
  for (const item of TRACK_ITEMS) {
    if (!item.teach) continue
    const count = item.teach.lines.length
    const steps = smallSteps(item.id, count)
    assert.equal(steps[0].from, 0, item.id)
    assert.equal(steps[steps.length - 1].to, count, item.id)
    for (let i = 1; i < steps.length; i++) assert.equal(steps[i].from, steps[i - 1].to, item.id)
    if (SIM_FOR_CARD[item.id]) assert.equal(steps.filter((s) => s.sim).length, 1, item.id)
    if (PLANNED_CARDS.includes(item.id) && !item.id.startsWith('fl-')) {
      assert.ok(steps.length > 1, `${item.id}: its plan no longer matches its lines`)
    }
  }
})

test('each small step is tried before the next one, with a different question', () => {
  const steps = buildTrackSession(createExplorer('Giada'), 'earth-space')
  const first = steps.filter((s) => s.item.id === steps[0].item.id)
  assert.deepEqual(first.map((s) => s.kind), ['teach', 'ask', 'teach', 'ask'])
  assert.notEqual(first[1].question!.prompt, first[3].question!.prompt)
  // The card only counts as met after its last step.
  assert.deepEqual(first.map((s) => Boolean(s.more)), [true, true, false, false])
  const retry = trackRetry(first[1].item, createExplorer('Giada'), first[1])
  assert.equal(retry.more, true)
  assert.equal(retry.retry, true)
})

test('a daily lesson teaches one place, asks about it, then adds the next', () => {
  const e = createExplorer('Giada')
  const kinds = buildDailySession(e).map((s) => (s.kind === 'teach' ? 'teach' : 'try'))
  assert.deepEqual(kinds, ['teach', 'try', 'try', 'teach', 'try', 'try', 'teach', 'try', 'try'])
  assert.ok(factsForUnit(e.currentUnitId, e).length >= 3)
})

test('every simulation can end with one question from memory', () => {
  const e = createExplorer('Luca', { track: 'starter' })
  for (const id of Object.keys(SIM_FOR_CARD)) {
    const step = simQuestion(getTrackItem(id)!, e)
    assert.ok(step.question!.prompt && step.question!.choices!.includes(step.question!.answer), id)
  }
  for (const { entries } of LAB) for (const x of entries) assert.ok(getTrackItem(x.cardId), x.cardId)
})
