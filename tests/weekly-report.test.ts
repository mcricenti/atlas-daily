/**
 * The weekly grown-ups report. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newCard } from '../src/lib/srs'
import { createExplorer, type Explorer } from '../src/lib/storage'
import { reportWeekKey, weeklyReport, weeklyReportText } from '../src/lib/weeklyReport'

const DAY = 864e5
const now = new Date(2026, 11, 20, 18).getTime() // a Sunday evening

function withHistory(): Explorer {
  const e = createExplorer('Giada')
  const learnedAt = (id: string, t: number) => {
    e.introduced.push(id)
    e.cards[id] = { ...newCard(id, t), introducedAt: t, repetitions: 1, dueAt: t + 3 * DAY }
  }
  learnedAt('us-me', now - 20 * DAY) // before this week
  learnedAt('us-nh', now - 3 * DAY)
  learnedAt('us-vt', now - 1 * DAY)
  // Vermont missed 3 of 4 times; Maine once; last week mostly wrong.
  e.log = [
    { t: now - 10 * DAY, f: 'us-me', ok: false, q: 'name' },
    { t: now - 9 * DAY, f: 'us-me', ok: false, q: 'name' },
    { t: now - 3 * DAY, f: 'us-nh', ok: true, q: 'name' },
    { t: now - 1 * DAY, f: 'us-vt', ok: false, q: 'capital' },
    { t: now - 1 * DAY + 1000, f: 'us-vt', ok: false, q: 'map' },
    { t: now - 1 * DAY + 2000, f: 'us-vt', ok: true, q: 'name' },
    { t: now - 2 * 3600e3, f: 'us-vt', ok: false, q: 'capital' },
  ]
  e.bosses = [{ t: now - 2 * DAY, correct: 12, total: 15 }]
  return e
}

test('the report counts this week only and compares with the week before', () => {
  const r = weeklyReport(withHistory(), now)
  assert.equal(r.answers, 5)
  assert.equal(r.daysPracticed, 3)
  assert.equal(r.accuracy, 2 / 5)
  assert.equal(r.lastWeekAccuracy, 0)
  assert.deepEqual(r.learned.map((f) => f.name), ['New Hampshire', 'Vermont'])
  assert.deepEqual(r.weeklyChallenge, { correct: 12, total: 15 })
})

test('it lists what comes next and the places that keep slipping', () => {
  const r = weeklyReport(withHistory(), now)
  assert.equal(r.unitTitle, 'U.S. Northeast')
  assert.ok(r.comingUp.length > 0 && r.comingUp.length <= 15)
  assert.ok(r.comingUp.every((f) => !['us-me', 'us-nh', 'us-vt'].includes(f.id)))
  assert.equal(r.reviewsNextWeek, 3)
  assert.deepEqual(
    r.keepMissing.map((m) => [m.fact.name, m.misses, m.tries]),
    [
      ['Vermont', 3, 4],
      ['Maine', 2, 2],
    ],
  )
  const text = weeklyReportText('Giada', r)
  assert.match(text, /Learned this week: New Hampshire, Vermont\./)
  assert.match(text, /Keeps missing: Vermont \(3 of 4\), Maine \(2 of 2\)\./)
})

test('a brand-new explorer gets an empty but friendly report', () => {
  const r = weeklyReport(createExplorer('Luca', { track: 'starter' }), now)
  assert.equal(r.answers, 0)
  assert.equal(r.accuracy, null)
  assert.equal(r.unitTitle, 'The Seven Continents')
  assert.equal(r.comingUp[0].kind, 'continent')
  assert.match(weeklyReportText('Luca', r), /Keeps missing: nothing stands out\./)
})

test('weeks start on Sunday', () => {
  assert.equal(reportWeekKey(now), '2026-12-20')
  assert.equal(reportWeekKey(now + 6 * DAY), '2026-12-20')
  assert.equal(reportWeekKey(now + 7 * DAY), '2026-12-27')
})
