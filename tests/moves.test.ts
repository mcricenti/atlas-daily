/** The one-time move back to an earlier stop, and going over it again. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UNITS, factsForUnit } from '../src/data/curriculum'
import { mergeExplorer, sameExplorer } from '../src/lib/merge'
import { applyMoves, jumpToUnit, leftToGoOver, noteSecondLesson } from '../src/lib/moves'
import { answerPlaceStep, buildDailySession, markIntroduced, type DailyStep, type LessonStep } from '../src/lib/session'
import { dayKey, newCard } from '../src/lib/srs'
import {
  createExplorer,
  isUnitUnlocked,
  markPlacementCleared,
  normalizeState,
  recordSessionComplete,
  unitReadyForPlacement,
  type AppState,
  type Explorer,
} from '../src/lib/storage'
import { weeklyReport } from '../src/lib/weeklyReport'

const DAY = 864e5
const BEFORE = Date.UTC(2026, 10, 1)
const NOW = Date.UTC(2027, 0, 4, 18)
const midwest = factsForUnit('us-midwest').map((f) => f.id)

/** Someone who finished every stop before `at`, and met the first few places there. */
function traveller(name: string, at: string, met = 3): Explorer {
  const e = createExplorer(name)
  e.createdAt = BEFORE
  e.updatedAt = BEFORE + 40 * DAY
  e.trailCoins = 240
  e.gentleStreak = 9
  e.lastSessionDate = dayKey(NOW - DAY)
  e.sessionsCompleted = 40
  e.bosses = [{ t: BEFORE + 20 * DAY, correct: 14, total: 15 }]
  e.stamps = { 'us-oh': 3 }
  for (const u of UNITS) {
    const facts = factsForUnit(u.id)
    const done = u.id !== at
    for (const f of done ? facts : facts.slice(0, met)) {
      e.introduced.push(f.id)
      e.cards[f.id] = { ...newCard(f.id), introducedAt: BEFORE + DAY, repetitions: 4, interval: 30, streak: 4, dueAt: NOW + 9 * DAY }
    }
    if (!done) break
    e.completedUnits.push(u.id)
    e.placementClearedUnits.push(u.id)
  }
  e.currentUnitId = at
  return e
}

const stateOf = (...explorers: Explorer[]): AppState => normalizeState({ explorers, activeExplorerId: explorers[0].id })
const isPlace = (s: DailyStep): s is LessonStep => s.kind !== 'extra'
const taught = (steps: DailyStep[]) => steps.filter(isPlace).filter((s) => s.kind === 'teach').map((s) => s.fact.id)

/** One daily lesson, all answered right, as the lesson screen saves it. */
function lesson(start: Explorer, now: number): { explorer: Explorer; taught: string[] } {
  const steps = buildDailySession(start, now)
  let e = start
  steps.forEach((s, i) => {
    if (!isPlace(s)) return
    const t = now + i * 15_000
    if (s.kind === 'teach') e = noteSecondLesson(markIntroduced(e, s.fact.id, t), s.fact.id, t)
    else e = answerPlaceStep(e, s, true, 'recalled', 8000, {}, t).explorer
  })
  e = recordSessionComplete(e)
  if (unitReadyForPlacement(e)) e = markPlacementCleared(e, e.currentUnitId)
  return { explorer: e, taught: taught(steps) }
}

test('Giada opens at the Midwest; nothing she earned or learned changes, and no one else moves', () => {
  const giada = traveller('Giada ', 'world-basics')
  const luca = traveller('Luca', 'us-southwest')
  const next = applyMoves(stateOf(giada, luca))
  const [g, l] = next.explorers
  assert.equal(g.currentUnitId, 'us-midwest')
  assert.deepEqual(l, normalizeState({ explorers: [luca] }).explorers[0])
  const { again, currentUnitId: _to, ...rest } = g
  const { currentUnitId: _from, ...before } = normalizeState({ explorers: [giada] }).explorers[0]
  assert.deepEqual(rest, before)
  assert.deepEqual(leftToGoOver(g, 'us-midwest'), midwest)
  assert.ok(!again!.units.includes('us-southeast'))
})

test('it happens once: not on the next open, not over a stop a parent picks, not for a new Giada', () => {
  const moved = applyMoves(stateOf(traveller('Giada', 'world-basics')))
  assert.equal(applyMoves(moved), moved)
  const reopened = applyMoves(normalizeState(JSON.parse(JSON.stringify(moved))))
  assert.deepEqual(JSON.stringify(reopened), JSON.stringify(moved))
  const picked = { ...moved, explorers: [jumpToUnit(moved.explorers[0], 'world-basics')] }
  assert.equal(applyMoves(normalizeState(JSON.parse(JSON.stringify(picked)))).explorers[0].currentUnitId, 'world-basics')
  assert.deepEqual(picked.explorers[0].again?.places, [])
  // A backup from before the move, restored on this tablet, stays as it was.
  const restored = { ...stateOf(traveller('Giada', 'world-basics')), movesDone: moved.movesDone }
  assert.equal(applyMoves(restored).explorers[0].currentUnitId, 'world-basics')
  const young = { ...createExplorer('Giada'), createdAt: Date.UTC(2027, 1, 1) }
  assert.equal(applyMoves(stateOf(young)).explorers[0].currentUnitId, 'us-northeast')
  assert.equal(applyMoves(stateOf(traveller('Gianna', 'world-basics'))).explorers[0].currentUnitId, 'world-basics')
})

test('it also works if she has not reached the Midwest, or is in the middle of it', () => {
  const early = applyMoves(stateOf(traveller('Giada', 'us-northeast', 2))).explorers[0]
  assert.equal(early.currentUnitId, 'us-midwest')
  assert.deepEqual(early.again?.places, [])
  const middle = applyMoves(stateOf(traveller('Giada', 'us-midwest', 5))).explorers[0]
  assert.equal(leftToGoOver(middle, 'us-midwest').length, 5)
})

test('every Midwest state comes up again as a lesson, once, and then the trail goes on', () => {
  let e = applyMoves(stateOf(traveller('Giada', 'world-basics'))).explorers[0]
  const coins = e.trailCoins
  const seen: string[] = []
  let days = 0
  while (e.currentUnitId === 'us-midwest' && days < 20) {
    const now = NOW + days * DAY
    const steps = buildDailySession(e, now).filter(isPlace)
    // Never asked about a state before its lesson.
    const first = new Map<string, string>()
    for (const s of steps) if (!first.has(s.fact.id)) first.set(s.fact.id, s.kind)
    for (const id of leftToGoOver(e, 'us-midwest')) if (first.has(id)) assert.equal(first.get(id), 'teach', id)
    const day = lesson(e, now)
    assert.ok(day.taught.length >= 1, 'a new lesson every day')
    seen.push(...day.taught)
    e = day.explorer
    days++
  }
  assert.deepEqual([...seen].sort(), [...midwest].sort())
  assert.equal(e.currentUnitId, 'us-southwest', 'then on to the next stop, which she goes over too')
  assert.ok(leftToGoOver(e, 'us-southwest').length > 0)
  assert.ok(e.trailCoins >= coins)
  assert.ok(e.completedUnits.includes('us-midwest'))
  // On past the stops she had done, through Canada, to where she was.
  for (; e.currentUnitId !== 'world-basics' && days < 90; days++) e = lesson(e, NOW + days * DAY).explorer
  assert.equal(e.currentUnitId, 'world-basics')
  assert.deepEqual(e.again?.units.filter((u) => u !== 'world-basics'), [])
  assert.ok(e.completedUnits.includes('canada-provinces'))
})

test('a second lesson is practice: it pays no memory coin and does not speed a place up', () => {
  const start = applyMoves(stateOf(traveller('Giada', 'world-basics'))).explorers[0]
  const id = midwest[0]
  start.cards[id] = { ...start.cards[id], dueAt: NOW - DAY }
  const e = noteSecondLesson(start, id, NOW)
  const step = buildDailySession(start, NOW).filter(isPlace).find((s) => s.kind === 'name' || s.kind === 'capital')!
  const right = answerPlaceStep(e, { ...step, fact: factsForUnit('us-midwest')[0] }, true, 'recalled', 8000, {}, NOW + 60_000)
  assert.equal(right.explorer.trailCoins, start.trailCoins)
  assert.equal(right.explorer.cards[id].repetitions, start.cards[id].repetitions)
  const report = weeklyReport(right.explorer, NOW + DAY)
  assert.deepEqual(report.learned.map((f) => f.id), [id])
})

test('a day with a pile of reviews still has one Midwest lesson', () => {
  const e = applyMoves(stateOf(traveller('Giada', 'world-basics'))).explorers[0]
  for (const id of e.introduced) e.cards[id] = { ...e.cards[id], dueAt: NOW - DAY }
  assert.equal(taught(buildDailySession(e, NOW)).length, 1)
})

test('stops she had opened stay open', () => {
  const e = applyMoves(stateOf(traveller('Giada', 'south-america'))).explorers[0]
  for (const id of ['canada-provinces', 'world-basics', 'south-america']) assert.ok(isUnitUnlocked(e, id), id)
  assert.equal(isUnitUnlocked(e, 'africa'), false)
})

test('two tablets agree about the move, whichever was used last', () => {
  const old = traveller('Giada', 'world-basics')
  const [moved] = applyMoves(stateOf(old)).explorers
  const usedLast = { ...normalizeState({ explorers: [old] }).explorers[0], updatedAt: NOW }
  for (const m of [mergeExplorer(moved, usedLast), mergeExplorer(usedLast, moved)]) {
    assert.equal(m.currentUnitId, 'us-midwest')
    assert.deepEqual(m.again, moved.again)
  }
  // One tablet went on to the next stop; the other, opened later, is still at the start.
  let ahead = moved
  for (let d = 0; ahead.currentUnitId === 'us-midwest' && d < 20; d++) ahead = lesson(ahead, NOW + d * DAY).explorer
  const behind = { ...moved, updatedAt: NOW + 60 * DAY }
  const both = mergeExplorer(behind, { ...ahead, updatedAt: NOW })
  assert.equal(both.currentUnitId, 'us-southwest')
  assert.deepEqual(leftToGoOver(both, 'us-midwest'), [])
  assert.ok(sameExplorer(mergeExplorer(both, both), both))
  assert.ok(sameExplorer(mergeExplorer(both, ahead), mergeExplorer(mergeExplorer(both, ahead), ahead)))
})
