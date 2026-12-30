/**
 * The four upgrades: lookalikes on different days, extra lessons mixed into the
 * daily review, the one-minute quick recall round, and coins for remembering.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FACTS, STARTER_UNITS, UNITS, factsForUnit, getFact, type GeoFact } from '../src/data/curriculum'
import { TRACK_ITEMS, getTrackItem } from '../src/data/tracks'
import { NO_COINS, climbCoins, payForAnswer, lessonCoinTotal, paceStep, payForTrying, scoreStep, type LessonCoins } from '../src/lib/coins'
import { applyGameResults } from '../src/lib/mapGames'
import { mergeExplorer, sameExplorer } from '../src/lib/merge'
import { KEEP_APART, comingDays, mixupLevel, pickDay, soundsAlike } from '../src/lib/mixups'
import {
  QUICK_MIN,
  afterQuick,
  quickAsk,
  quickKey,
  quickPrompt,
  quickReady,
  quickSets,
  saveQuick,
  type QuickAnswer,
} from '../src/lib/quickRecall'
import {
  answerPlaceStep,
  buildDailySession,
  estimateSeconds,
  makeQuestion,
  makeRetry,
  markIntroduced,
  sessionMeta,
  type DailyStep,
  type LessonStep,
} from '../src/lib/session'
import { answerCard, bringForward, dayKey, newCard } from '../src/lib/srs'
import { createExplorer, markPlacementCleared, normalizeState, recordSessionComplete, type Explorer } from '../src/lib/storage'
import { answerTrackStep, dueExtras } from '../src/lib/tracks'
import { weeklyReport } from '../src/lib/weeklyReport'

const DAY = 24 * 60 * 60 * 1000
const place = (id: string) => getFact(id)!
const level = (a: string, b: string) => mixupLevel(place(a), place(b))

function knows(e: Explorer, ids: string[], repetitions: number, now = Date.now()): Explorer {
  e.introduced = [...new Set([...e.introduced, ...ids.filter((id) => getFact(id))])]
  for (const id of ids) {
    e.cards[id] = {
      ...newCard(id),
      introducedAt: now - 20 * DAY,
      repetitions,
      streak: repetitions,
      interval: 3,
      dueAt: now - DAY,
      lastReviewDay: dayKey(now - 4 * DAY),
    }
  }
  return e
}

const isPlace = (s: DailyStep): s is LessonStep => s.kind !== 'extra'
const taught = (steps: DailyStep[]) => steps.filter(isPlace).filter((s) => s.kind === 'teach').map((s) => s.fact)

/** Plays a whole daily lesson, answering as `right` says. */
function play(
  start: Explorer,
  steps: DailyStep[],
  now: number,
  right: (id: string) => boolean = () => true,
): { explorer: Explorer; coins: LessonCoins } {
  let e = start
  let coins = NO_COINS
  const queue = [...steps]
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i]
    const t = now + i * 15_000
    if (s.kind === 'teach') {
      e = markIntroduced(e, s.fact.id, t)
      continue
    }
    const id = s.kind === 'extra' ? s.review.item.id : s.fact.id
    const ok = right(id)
    const r =
      s.kind === 'extra'
        ? answerTrackStep(e, s.review, ok, 'recalled', 8000, t)
        : answerPlaceStep(e, s, ok, 'recalled', 8000, {}, t)
    e = r.explorer
    coins = {
      ...coins,
      remembered: coins.remembered + r.earned.remembered,
      mastered: coins.mastered + r.earned.mastered,
      wonBack: coins.wonBack + r.earned.wonBack,
    }
    if (!ok && s.kind !== 'extra' && !s.retry) queue.push(makeRetry(s.fact, 'name'))
  }
  const paid = payForTrying(recordSessionComplete(e), coins, now)
  return { explorer: { ...paid.explorer }, coins: paid.coins }
}

// ── 1. Mix-ups ───────────────────────────────────────────────────

test('names, flags, shapes, capitals and borders children mix up are recognised', () => {
  for (const [a, b] of [
    ['us-nd', 'us-sd'],
    ['us-ms', 'us-mo'],
    ['us-ia', 'us-oh'],
    ['us-co', 'us-wy'],
    ['us-oh', 'us-sc'], // Columbus and Columbia
    ['as-iran', 'as-iraq'],
    ['eu-slovakia', 'eu-slovenia'],
    ['eu-austria', 'wr-australia'],
    ['af-niger', 'af-nigeria'],
    ['sa-paraguay', 'sa-uruguay'],
    ['eu-norway', 'wr-iceland'], // flags
    ['eu-romania', 'af-chad'],
    ['cont-na', 'cont-sa'],
  ]) assert.equal(level(a, b), 3, `${a} ${b}`)
  assert.equal(level('us-tx', 'us-ok'), 2)
  for (const [a, b] of [
    ['us-me', 'us-hi'],
    ['eu-uk', 'na-usa'],
    ['river-nile', 'river-amazon'],
    ['cont-eu', 'cont-an'],
    ['ocean-pacific', 'ocean-indian'],
  ]) assert.ok(level(a, b) < KEEP_APART, `${a} ${b}`)
  assert.equal(soundsAlike('South Africa', 'South Korea'), false)
})

test('no day of new places ever holds two lookalikes or neighbors, in any unit, at any pace', () => {
  for (const unit of [...STARTER_UNITS, ...UNITS]) {
    const e = { ...createExplorer('Giada', { homeState: 'us-tx' }), currentUnitId: unit.id }
    const all = factsForUnit(unit.id, e)
    for (const pace of [1, 2, 3, 5]) {
      const days = comingDays(e, pace, 99)
      assert.deepEqual(days.flat().map((f) => f.id).sort(), all.map((f) => f.id).sort(), unit.id)
      for (const day of days) {
        assert.ok(day.length >= 1 && day.length <= pace)
        for (const a of day) for (const b of day) if (a !== b) assert.ok(mixupLevel(a, b) < KEEP_APART, `${a.name} ${b.name}`)
      }
    }
  }
})

test('spreading places out adds only a few lessons to the whole trail', () => {
  let days = 0
  let before = 0
  for (const unit of UNITS) {
    const e = { ...createExplorer('Giada'), currentUnitId: unit.id }
    days += comingDays(e, 3, 99).length
    before += Math.ceil(factsForUnit(unit.id).length / 3)
  }
  assert.ok(days <= before * 1.12, `${days} lessons instead of ${before}`)
})

test('the home state is still the first stop at home, and a second lesson the same day stays unlike the first', () => {
  const now = Date.now()
  const luca = { ...createExplorer('Luca', { track: 'starter', homeState: 'us-tx' }), currentUnitId: 'starter-home' }
  assert.equal(taught(buildDailySession(luca, now))[0].id, 'us-tx')

  const giada = createExplorer('Giada')
  const first = taught(buildDailySession(giada, now))
  let after: Explorer = giada
  for (const f of first) after = markIntroduced(after, f.id, now)
  for (const f of taught(buildDailySession(after, now + 1000))) {
    for (const g of first) assert.ok(mixupLevel(f, g) < KEEP_APART, `${f.name} ${g.name}`)
  }
  // When everything left is alike, one place is still taught, so nobody gets stuck.
  assert.equal(pickDay([place('us-sd')], 3, [place('us-nd')]).length, 1)
})

test('on its first day a place is practiced without its lookalikes in the choices', () => {
  const e = { ...createExplorer('Giada'), currentUnitId: 'us-midwest' }
  for (let i = 0; i < 20; i++) {
    for (const s of buildDailySession(e).filter(isPlace)) {
      if (s.kind !== 'name') continue
      for (const c of s.choices!.filter((x) => x !== s.fact.name)) {
        const other = FACTS.find((f) => f.name === c && f.kind === 'state')!
        assert.ok(mixupLevel(s.fact, other) < KEEP_APART, `${s.fact.name}: ${c}`)
      }
    }
  }
})

test('the grown-ups report lists the new places in the order they will be taught', () => {
  const e = createExplorer('Giada')
  const coming = weeklyReport(e).comingUp
  assert.deepEqual(coming.slice(0, 3).map((f) => f.id), taught(buildDailySession(e)).map((f) => f.id))
})

// ── 2. Mixed review ──────────────────────────────────────────────

const extraIds = ['sp-spin', 'wc-weather', 'fl-liberty', 'ms-n', 'vq-layers'].filter((id) => getTrackItem(id))
const anyExtras = [...new Set([...extraIds, ...TRACK_ITEMS.filter((i) => !i.placeId && !i.id.startsWith('fc-')).map((i) => i.id)])]

test('due cards from extra lessons come up in the daily lesson, spread out, and only ones already met', () => {
  const states = factsForUnit('us-northeast').map((f) => f.id)
  const met = anyExtras.slice(0, 12)
  const e = knows(knows(createExplorer('Giada'), states, 2), met, 1)
  const steps = buildDailySession(e)
  const extras = steps.filter((s) => s.kind === 'extra')
  assert.ok(extras.length >= 4 && extras.length <= 6, String(extras.length))
  for (const s of extras) assert.ok(met.includes(s.review.item.id))
  assert.equal(new Set(extras.map((s) => s.review.item.id)).size, extras.length)
  // Not in one lump: something else comes between most of them.
  const touching = steps.filter((s, i) => s.kind === 'extra' && steps[i - 1]?.kind === 'extra').length
  assert.ok(touching <= 1, `${touching} touching`)
  // A child who never opened an extra lesson gets none.
  assert.ok(buildDailySession(knows(createExplorer('Giada'), states, 2)).every(isPlace))
})

test('a child on the starter path is never given a card that path leaves out', () => {
  const latLong = TRACK_ITEMS.filter((i) => i.id.startsWith('ms-ll'))
  assert.ok(latLong.length)
  const luca = knows(createExplorer('Luca', { track: 'starter' }), latLong.map((i) => i.id), 1)
  assert.equal(dueExtras(luca).length, 0)
  const giada = knows(createExplorer('Giada'), latLong.map((i) => i.id), 1)
  assert.equal(dueExtras(giada).length, latLong.length)
})

test('an extra-lesson review in the daily lesson follows the same rules as in its own lesson', () => {
  const now = Date.now()
  const id = anyExtras[0]
  const e = knows(createExplorer('Giada'), [id], 2, now)
  const step = buildDailySession(e, now).find((s) => s.kind === 'extra')!
  assert.ok(step.kind === 'extra')
  const once = answerTrackStep(e, step.review, true, 'recalled', 8000, now)
  assert.equal(once.explorer.cards[id].repetitions, 3)
  assert.equal(once.earned.remembered, 1)
  // No longer due, so neither lesson asks it again today, and a second right answer changes nothing.
  assert.equal(dueExtras(once.explorer, now).length, 0)
  const twice = answerTrackStep(once.explorer, step.review, true, 'recalled', 8000, now + 1000)
  assert.equal(twice.explorer.cards[id].repetitions, 3)
  assert.equal(twice.explorer.trailCoins, once.explorer.trailCoins)
  // It never counts as a place on the trail.
  assert.deepEqual(once.explorer.introduced, [])
})

test('a daily lesson stays inside its shown minutes, however much is due', () => {
  for (const limit of [1, 2, 3, 4, 5]) {
    for (const places of [0, 3, 7, 8, 14, 15, 24, 60]) {
      for (const extras of [0, 3, 40]) {
        const e = { ...createExplorer('Giada'), dailyNewLimit: limit, currentUnitId: 'us-midwest' }
        knows(e, FACTS.filter((f) => f.unitId !== 'us-midwest').slice(0, places).map((f) => f.id), 3)
        knows(e, anyExtras.slice(0, extras), 1)
        const steps = buildDailySession(e)
        const minutes = estimateSeconds(steps) / 60
        assert.ok(minutes <= sessionMeta(e).minutes, `${limit}/${places}/${extras}: ${minutes}`)
        if (places) assert.ok(steps.some((s) => isPlace(s) && s.kind !== 'teach'))
      }
    }
  }
})

// ── 3. Quick recall ──────────────────────────────────────────────

const continents = STARTER_UNITS[0].factIds!

test('quick recall opens at five Strong places on one map and holds only those', () => {
  const luca = createExplorer('Luca', { track: 'starter' })
  assert.equal(quickReady(luca).length, 0)
  knows(luca, continents.slice(0, QUICK_MIN - 1), 3)
  assert.equal(quickReady(luca).length, 0)
  assert.equal(quickSets(luca)[0].facts.length, QUICK_MIN - 1)
  knows(luca, continents, 3)
  luca.cards[continents[0]].repetitions = 1
  const [set] = quickReady(luca)
  assert.equal(set.id, 'world')
  assert.equal(set.facts.length, continents.length - 1)
  assert.ok(!set.facts.some((f) => f.id === continents[0]))
})

test('a child who cannot read or type is only asked for places by name; others get capitals and flags', () => {
  const kinds = (starter: boolean, id: string) =>
    new Set([0, 1, 2, 3, 4, 5].map((t) => quickAsk(place(id), starter, t).kind))
  assert.deepEqual([...kinds(true, 'eu-france')], ['place'])
  assert.deepEqual([...kinds(false, 'eu-france')].sort(), ['capital', 'flag', 'place'])
  assert.deepEqual([...kinds(false, 'us-oh')].sort(), ['capital', 'place'])
  assert.equal(quickPrompt({ fact: place('us-oh'), kind: 'capital' }), 'Which state has the capital Columbus?')
})

test('a missed place comes back after a few others, a right one goes to the back', () => {
  const q = ['us-oh', 'us-in', 'us-mi', 'us-il', 'us-wi'].map(place)
  assert.deepEqual(afterQuick(q, false).map((f) => f.id), ['us-in', 'us-mi', 'us-il', 'us-oh', 'us-wi'])
  assert.equal(afterQuick(q, true).at(-1)!.id, 'us-oh')
  assert.equal(afterQuick([q[0]], false).length, 1)
})

test('no amount of quick recall moves a place toward Mastered; a last miss brings it back', () => {
  const now = Date.now()
  const luca = knows(createExplorer('Luca', { track: 'starter' }), continents, 3, now)
  for (const id of continents) luca.cards[id].dueAt = now + 5 * DAY
  const [set] = quickReady(luca)
  const all = (ok: (f: GeoFact) => boolean): QuickAnswer[] => set.facts.map((fact) => ({ fact, ok: ok(fact) }))
  let e: Explorer = luca
  for (let i = 0; i < 20; i++) e = saveQuick(e, set, all(() => true), now + i).explorer
  assert.deepEqual(e.cards, luca.cards)
  assert.equal(e.stamps ?? undefined, luca.stamps)

  const slip = set.facts[0]
  // Missed, then found: no harm done. Missed at the last try: due now, and no closer to Mastered.
  assert.deepEqual(saveQuick(luca, set, [{ fact: slip, ok: false }, { fact: slip, ok: true }], now).explorer.cards, luca.cards)
  const missed = saveQuick(luca, set, [{ fact: slip, ok: false }], now)
  assert.equal(missed.explorer.cards[slip.id].dueAt, now)
  assert.equal(missed.explorer.cards[slip.id].repetitions, 3)
  assert.equal(missed.explorer.cards[slip.id].mastered, false)
  assert.deepEqual(missed.missed.map((f) => f.id), [slip.id])
})

test('the personal best is kept, and merges between tablets as the higher one', () => {
  const luca = knows(createExplorer('Luca', { track: 'starter' }), continents, 3)
  const [set] = quickReady(luca)
  const n = (count: number): QuickAnswer[] => Array.from({ length: count }, () => ({ fact: set.facts[0], ok: true }))
  const first = saveQuick(luca, set, n(7))
  assert.equal(first.newBest, false)
  const better = saveQuick(first.explorer, set, n(12))
  assert.equal(better.newBest, true)
  assert.equal(saveQuick(better.explorer, set, n(3)).explorer.gameBests![quickKey(set.id)], 12)
  assert.equal(mergeExplorer(first.explorer, better.explorer).gameBests![quickKey(set.id)], 12)
})

// ── 4. Coins ─────────────────────────────────────────────────────

test('coins pay for remembering on a later day, not for guessing or repeating', () => {
  const now = Date.now()
  const known = { ...newCard('us-oh', now - DAY), introducedAt: 1, repetitions: 2, streak: 2, interval: 3 }
  const worth = (card = known, grade: 0 | 1 | 2 | 3 = 2) => payForAnswer(card, answerCard(card, grade, now), grade, now).earned.remembered
  assert.equal(worth(), 1)
  assert.equal(worth(known, 0), 0)
  assert.equal(worth(known, 1), 0, 'picked from the choices after "not sure"')
  assert.equal(worth(answerCard(known, 2, now)), 0, 'again the same day')
  assert.equal(worth({ ...known, dueAt: now + DAY }), 0, 'not due yet')
  assert.equal(worth(newCard('us-oh', now)), 0, 'right after the tour')
  assert.equal(worth(bringForward({ ...known, dueAt: now + DAY }, now)), 0, 'made due by missing it in a game')
  assert.equal(worth({ ...known, paid: 5 }), 0, 'climbing back to where it has been before')
})

test('missing on purpose never pays more than answering honestly', () => {
  const run = (right: (day: number, id: string) => boolean) => {
    const start = Date.now()
    let e = knows(createExplorer('Giada'), factsForUnit('us-northeast').map((f) => f.id), 1, start)
    e.dailyNewLimit = 1
    for (let day = 0; day < 40; day++) {
      const now = start + day * DAY
      e = play(e, buildDailySession(e, now), now, (id) => right(day, id)).explorer
    }
    return e.trailCoins
  }
  const honest = run(() => true)
  const trick = run((day) => day % 2 === 1)
  const rare = run((day) => day % 7 !== 0)
  const daily = 40 * 3 // everyone who finishes a lesson gets these
  assert.ok(honest - daily > (trick - daily) * 1.3, `${honest} honest, ${trick} missing every other day`)
  assert.ok(honest > rare, `${honest} honest, ${rare} missing once a week`)
})

test('a child who tries and misses everything still earns something, once a day', () => {
  const now = Date.now()
  const e = knows(createExplorer('Luca'), factsForUnit('us-northeast').map((f) => f.id), 2, now)
  const first = play(e, buildDailySession(e, now), now, () => false)
  assert.equal(first.explorer.trailCoins, 3)
  assert.equal(lessonCoinTotal(first.coins), 3)
  const again = play(first.explorer, buildDailySession(first.explorer, now + 1000), now + 1000, () => false)
  assert.equal(again.explorer.trailCoins, 3)
  // The next day, winning a place back adds one more.
  const next = play(again.explorer, buildDailySession(again.explorer, now + DAY), now + DAY)
  assert.ok(next.coins.wonBack > 0)
  assert.equal(next.explorer.trailCoins, 3 + 4 + next.coins.remembered)
})

test('replaying a game pays nothing unless the best climbs, and there is a last coin', () => {
  assert.equal(climbCoins(scoreStep(undefined), scoreStep(85)), 4)
  assert.equal(climbCoins(scoreStep(85), scoreStep(85)), 0)
  assert.equal(climbCoins(scoreStep(85), scoreStep(40)), 0)
  assert.equal(climbCoins(scoreStep(85), scoreStep(100)), 1)
  assert.equal(climbCoins(scoreStep(100), scoreStep(100)), 0)
  // Fill the map: shaving one second at a time can't add up to more than the steps.
  let best: number | undefined
  let coins = 0
  for (let s = 600; s >= 10; s--) {
    coins += climbCoins(paceStep(best, 11), paceStep(s, 11))
    best = s
  }
  assert.equal(coins, 5)
  const luca = knows(createExplorer('Luca', { track: 'starter' }), continents, 3)
  const [set] = quickReady(luca)
  const answers = Array.from({ length: 11 }, () => ({ fact: set.facts[0], ok: true }))
  const once = saveQuick(luca, set, answers)
  assert.equal(once.coins, 2)
  assert.equal(saveQuick(once.explorer, set, answers).coins, 0)
})

test('the map placement pays once per stop', () => {
  const once = markPlacementCleared(createExplorer('Giada'), 'us-northeast')
  assert.equal(once.trailCoins, 10)
  assert.equal(markPlacementCleared(once, 'us-northeast').trailCoins, 10)
})

// ── Saved progress ───────────────────────────────────────────────

test('coins, items and progress saved before this change load, play and merge unchanged', () => {
  const old = JSON.parse(
    JSON.stringify({
      explorers: [
        {
          ...knows(createExplorer('Giada'), ['us-me', 'us-nh', 'us-vt', 'us-ma', 'us-ri', 'us-ct'], 3),
          trailCoins: 137,
          ownedItems: ['av-dino'],
          gameBests: { 'find:us-northeast': 90, 'fill:us-northeast': 61 },
        },
      ],
      activeExplorerId: null,
    }),
  )
  const e = normalizeState(old).explorers[0]
  assert.equal(e.trailCoins, 137)
  assert.deepEqual(e.ownedItems, ['av-dino'])
  assert.equal(e.tryCoinDay, undefined)
  const now = Date.now()
  const { explorer: after } = play(e, buildDailySession(e, now), now)
  assert.ok(after.trailCoins > 137)
  assert.deepEqual(after.introduced.slice(0, 6), e.introduced)
  assert.equal(after.gameBests!['find:us-northeast'], 90)

  // The new notes survive a merge with a copy from a tablet that hasn't updated yet.
  const stamped = { ...after, updatedAt: now + 5 }
  const merged = mergeExplorer(stamped, { ...e, updatedAt: now })
  assert.equal(merged.trailCoins, after.trailCoins)
  assert.equal(merged.tryCoinDay, dayKey(now))
  assert.ok(sameExplorer(mergeExplorer(merged, stamped), merged))
  assert.ok(sameExplorer(mergeExplorer(merged, merged), merged))
  const reload = normalizeState(JSON.parse(JSON.stringify({ explorers: [merged] }))).explorers[0]
  assert.ok(sameExplorer(reload, normalizeState({ explorers: [merged] }).explorers[0]))
})

test('a place missed in a game still comes back tomorrow, and its note clears once it is reviewed', () => {
  const now = Date.now()
  const e = knows(createExplorer('Giada'), ['us-oh'], 3, now)
  e.cards['us-oh'].dueAt = now + 5 * DAY
  const after = applyGameResults(e, [{ fact: place('us-oh'), stars: 0 }], 'find')
  assert.equal(after.cards['us-oh'].early, true)
  const reviewed = answerCard(after.cards['us-oh'], 2, now + DAY)
  assert.equal('early' in reviewed, false)
  assert.equal(reviewed.repetitions, 4)
})

test('sixty days of lessons: every place is met, none is stuck, and some are Mastered', () => {
  const start = Date.now()
  let e = createExplorer('Giada')
  for (let day = 0; day < 60; day++) {
    const now = start + day * DAY
    const steps = buildDailySession(e, now)
    const fresh = taught(steps)
    for (const a of fresh) for (const b of fresh) if (a !== b) assert.ok(mixupLevel(a, b) < KEEP_APART)
    e = play(e, steps, now).explorer
    const unit = e.currentUnitId
    if (factsForUnit(unit, e).every((f) => (e.cards[f.id]?.repetitions ?? 0) >= 3)) e = markPlacementCleared(e, unit)
  }
  assert.ok(e.completedUnits.length >= 3, e.completedUnits.join())
  assert.ok(FACTS.filter((f) => e.cards[f.id]?.mastered).length >= 20)
  assert.ok(e.trailCoins > 150 && e.trailCoins < 1200, String(e.trailCoins))
  console.log(`# 60 days: ${e.introduced.length} places, ${e.trailCoins} coins`)
})

test('a question asked with nothing to avoid still has four choices', () => {
  for (const f of FACTS) {
    const q = makeQuestion(f, 'name', '', (o) => mixupLevel(o, f) >= KEEP_APART)
    assert.equal(new Set(q.choices).size, 4, f.name)
  }
})
