/**
 * Cloud saving: the server API on a real SQLite database (the same SQL engine as
 * Cloudflare D1), and two "tablets" syncing through it. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import {
  applySync,
  cloudApi,
  newFamilyCode,
  normalizeFamilyCode,
  prepareJoin,
  syncFamily,
} from '../src/lib/cloudSync'
import { mergeExplorer, sameExplorer } from '../src/lib/merge'
import { answerCard, newCard } from '../src/lib/srs'
import { createExplorer, type AppState, type Explorer } from '../src/lib/storage'
import { handleSyncRequest, type SyncDb, type SyncStatement } from '../src/server/syncApi'

/** A D1-shaped wrapper around node:sqlite. */
function fakeD1(): SyncDb {
  const db = new DatabaseSync(':memory:')
  const statement = (sql: string, values: unknown[] = []): SyncStatement => ({
    bind: (...v: unknown[]) => statement(sql, v),
    first: async <T,>() => (db.prepare(sql).get(...(values as never[])) as T) ?? null,
    all: async <T,>() => ({ results: db.prepare(sql).all(...(values as never[])) as T[] }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(values as never[])).changes) } }),
  })
  return {
    prepare: (sql) => statement(sql),
    batch: async (list) => {
      for (const s of list) await s.run()
      return []
    },
  }
}

function server(db: SyncDb = fakeD1()): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) =>
    handleSyncRequest(new Request(String(input), init), { DB: db })) as typeof fetch
}

const BASE = 'https://atlas-daily-1te.pages.dev/api'
const DAY = 864e5

function tablet(explorers: Explorer[], code: string): AppState {
  return { explorers, activeExplorerId: explorers[0]?.id ?? null, cloud: { code, revs: {} } }
}

function learn(e: Explorer, factId: string, when: number, right = true): Explorer {
  const card = answerCard(e.cards[factId] ?? { ...newCard(factId, when), introducedAt: when }, right ? 2 : 0, when)
  return {
    ...e,
    cards: { ...e.cards, [factId]: card },
    introduced: [...new Set([...e.introduced, factId])],
    log: [...e.log, { t: when, f: factId, ok: right, q: 'name' }],
    totalAnswered: e.totalAnswered + 1,
    totalCorrect: e.totalCorrect + (right ? 1 : 0),
    updatedAt: when,
  }
}

test('family codes are 16 characters with no look-alike letters', () => {
  const code = newFamilyCode()
  assert.match(code, /^[A-HJKMNP-Z2-9]{16}$/)
  assert.equal(normalizeFamilyCode(code.toLowerCase().replace(/(.{4})/g, '$1-')), code)
  assert.equal(normalizeFamilyCode('ABCD-EFGH-IJKL-MNOP'), null) // I and L aren't used
})

test('the API needs a database, a valid code and a known family', async () => {
  const noDb = await handleSyncRequest(new Request(`${BASE}/family`, { headers: { Authorization: 'Bearer x' } }), {})
  assert.equal(noDb.status, 503)
  const fetchImpl = server()
  const bad = await fetchImpl(`${BASE}/family`, { headers: { Authorization: 'Bearer nope' } })
  assert.equal(bad.status, 401)
  const unknown = await fetchImpl(`${BASE}/family`, { headers: { Authorization: `Bearer ${newFamilyCode()}` } })
  assert.equal(unknown.status, 404)
  await assert.rejects(cloudApi(BASE, newFamilyCode(), fetchImpl).pull(), { kind: 'unknown_family' })
})

test('the GitHub Pages copy may call the API; other websites may not', async () => {
  const fetchImpl = server()
  const ok = await fetchImpl(`${BASE}/family`, { method: 'OPTIONS', headers: { Origin: 'https://mcricenti.github.io' } })
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), 'https://mcricenti.github.io')
  const other = await fetchImpl(`${BASE}/family`, { method: 'OPTIONS', headers: { Origin: 'https://example.com' } })
  assert.equal(other.headers.get('Access-Control-Allow-Origin'), null)
})

test('progress made on two tablets ends up on both, with nothing lost', async () => {
  const fetchImpl = server()
  const code = newFamilyCode()
  const api = cloudApi(BASE, code, fetchImpl)
  await api.create()

  const t0 = new Date(2026, 11, 1, 9).getTime()
  let luca = learn(createExplorer('Luca', { track: 'starter' }), 'cont-na', t0)
  let a = tablet([luca], code)
  a = applySync(a, await syncFamily(a, api))

  // Tablet B joins and gets Luca.
  let b: AppState = { explorers: [], activeExplorerId: null, cloud: { code, revs: {} } }
  b = applySync(b, await syncFamily(b, api))
  assert.equal(b.explorers.length, 1)
  assert.equal(b.explorers[0].name, 'Luca')

  // Both tablets are used before syncing again.
  a = { ...a, explorers: [learn(a.explorers[0], 'cont-sa', t0 + DAY)] }
  b = { ...b, explorers: [learn(b.explorers[0], 'cont-eu', t0 + DAY + 60_000)] }
  a = applySync(a, await syncFamily(a, api))
  b = applySync(b, await syncFamily(b, api)) // gets a conflict, merges, saves
  a = applySync(a, await syncFamily(a, api))

  for (const t of [a, b]) {
    luca = t.explorers[0]
    assert.deepEqual([...luca.introduced].sort(), ['cont-eu', 'cont-na', 'cont-sa'])
    assert.equal(luca.log.length, 3)
    assert.equal(luca.totalAnswered, 2) // counters take the larger copy, not a sum
    assert.equal(luca.track, 'starter')
  }
  assert.ok(sameExplorer(a.explorers[0], b.explorers[0]))
})

test('a deleted explorer stays deleted on every tablet', async () => {
  const fetchImpl = server()
  const code = newFamilyCode()
  const api = cloudApi(BASE, code, fetchImpl)
  await api.create()
  const gone = createExplorer('Test kid')
  let a = tablet([gone, createExplorer('Giada')], code)
  a = applySync(a, await syncFamily(a, api))
  let b: AppState = { explorers: [], activeExplorerId: null, cloud: { code, revs: {} } }
  b = applySync(b, await syncFamily(b, api))
  assert.equal(b.explorers.length, 2)

  a = { ...a, explorers: a.explorers.filter((e) => e.id !== gone.id), deletedExplorerIds: [gone.id] }
  a = applySync(a, await syncFamily(a, api))
  b = applySync(b, await syncFamily(b, api))
  assert.deepEqual(b.explorers.map((e) => e.name), ['Giada'])
})

test('joining combines explorers with the same name instead of making twins', async () => {
  const fetchImpl = server()
  const code = newFamilyCode()
  const api = cloudApi(BASE, code, fetchImpl)
  await api.create()
  const t0 = new Date(2026, 11, 1, 9).getTime()
  let a = tablet([learn(createExplorer('Giada'), 'us-me', t0)], code)
  a = applySync(a, await syncFamily(a, api))

  // The other tablet had its own Giada (different id) with other places learned.
  const other: AppState = { explorers: [learn(createExplorer('giada '), 'us-nh', t0)], activeExplorerId: null }
  let b = { ...prepareJoin(other, await api.pull(), 'combine'), cloud: { code, revs: {} } }
  b = applySync(b, await syncFamily(b, api))
  assert.equal(b.explorers.length, 1)
  assert.equal(b.explorers[0].id, a.explorers[0].id)
  assert.deepEqual([...b.explorers[0].introduced].sort(), ['us-me', 'us-nh'])
})

test('a reset wins over older copies, and merging twice changes nothing', () => {
  const t0 = new Date(2026, 11, 1, 9).getTime()
  const old = learn(createExplorer('Luca'), 'us-me', t0)
  const fresh = { ...createExplorer('Luca'), id: old.id, resetAt: t0 + DAY, updatedAt: t0 + DAY }
  assert.deepEqual(mergeExplorer(old, fresh).introduced, [])
  assert.deepEqual(mergeExplorer(fresh, old).introduced, [])

  const other = learn(old, 'us-nh', t0 + 2 * DAY)
  const once = mergeExplorer(old, other)
  assert.ok(sameExplorer(mergeExplorer(once, other), once))
  assert.ok(sameExplorer(mergeExplorer(once, once), once))
})

test('the newer copy of a place wins, and a miss on the same day is kept', () => {
  const t0 = new Date(2026, 11, 1, 9).getTime()
  const base = learn(createExplorer('Luca'), 'us-me', t0)
  const right = learn(base, 'us-me', t0 + 2 * DAY)
  const wrong = learn(base, 'us-me', t0 + 2 * DAY + 1000, false)
  assert.equal(mergeExplorer(base, right).cards['us-me'].repetitions, right.cards['us-me'].repetitions)
  assert.equal(mergeExplorer(right, wrong).cards['us-me'].lapses, 1)
  assert.equal(mergeExplorer(wrong, right).cards['us-me'].lapses, 1)
})
