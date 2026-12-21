/**
 * Cloud saving API (runs as a Cloudflare Pages Function, see functions/api/[[path]].ts).
 *
 * A family is identified only by its family code, which the app makes up on the
 * first tablet. The code is the key: the database stores a SHA-256 hash of it,
 * never the code itself. Each explorer is one row holding the explorer's saved
 * progress as JSON, with a revision number so two tablets can't overwrite each
 * other by accident (a stale write gets the newer copy back to merge).
 *
 *   POST   /api/family            start a family (code in the Authorization header)
 *   GET    /api/family            every explorer's latest copy
 *   PUT    /api/family/explorers  save explorers: { items: [{ id, baseRev, data?, deleted? }] }
 *   DELETE /api/family            delete the family's cloud copy
 *
 * Needs a D1 database bound as DB. Without it every call answers 503.
 */

/** The small part of Cloudflare D1 this file uses (also easy to fake in tests). */
export interface SyncDb {
  prepare(sql: string): SyncStatement
  batch(statements: SyncStatement[]): Promise<unknown>
}
export interface SyncStatement {
  bind(...values: unknown[]): SyncStatement
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
  run(): Promise<{ meta?: { changes?: number } }>
}

export type SyncEnv = { DB?: SyncDb }

export type CloudItem = { id: string; rev: number; deleted: boolean; data: unknown | null }

/** Sites allowed to call the API from another address (the GitHub Pages copy and local dev). */
const ALLOWED_ORIGINS = new Set([
  'https://mcricenti.github.io',
  'http://localhost:3847',
  'http://127.0.0.1:3847',
])

const MAX_BODY_BYTES = 6 * 1024 * 1024
const MAX_EXPLORER_BYTES = 1.5 * 1024 * 1024
const MAX_EXPLORERS = 20

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS families (
    id TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS explorers (
    family_id TEXT NOT NULL,
    explorer_id TEXT NOT NULL,
    rev INTEGER NOT NULL,
    deleted INTEGER NOT NULL DEFAULT 0,
    data TEXT,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (family_id, explorer_id)
  )`,
]

/** Family codes: 16 letters and digits, without look-alikes (0/O, 1/I/L). */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export function normalizeCode(raw: string): string | null {
  const code = raw.toUpperCase().replace(/[\s-]/g, '')
  if (code.length !== 16) return null
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return null
  return code
}

async function familyId(code: string): Promise<string> {
  const bytes = new TextEncoder().encode(`atlas-daily-family:${code}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin')
  const self = new URL(request.url).origin
  const allowed =
    origin &&
    (origin === self || ALLOWED_ORIGINS.has(origin) || /^https:\/\/[a-z0-9-]+\.atlas-daily-1te\.pages\.dev$/.test(origin))
  return allowed
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' }
}

let schemaReady: WeakSet<object> = new WeakSet()

async function ensureSchema(db: SyncDb) {
  if (schemaReady.has(db)) return
  await db.batch(SCHEMA.map((sql) => db.prepare(sql)))
  schemaReady.add(db)
}

/** For tests: forget which databases already have tables. */
export function resetSchemaCache() {
  schemaReady = new WeakSet()
}

export async function handleSyncRequest(request: Request, env: SyncEnv): Promise<Response> {
  const cors = corsHeaders(request)
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors },
    })

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

  const path = new URL(request.url).pathname.replace(/\/+$/, '')
  if (path === '/api/health') return json({ ok: true, cloud: Boolean(env.DB) })
  if (!path.startsWith('/api/family')) return json({ error: 'not_found' }, 404)

  const db = env.DB
  if (!db) return json({ error: 'not_set_up', message: 'Cloud saving is not set up on this site yet.' }, 503)

  const auth = request.headers.get('Authorization') ?? ''
  const code = normalizeCode(auth.replace(/^Bearer\s+/i, ''))
  if (!code) return json({ error: 'bad_code' }, 401)

  await ensureSchema(db)
  const fid = await familyId(code)
  const family = await db.prepare('SELECT id FROM families WHERE id = ?').bind(fid).first()

  if (path === '/api/family' && request.method === 'POST') {
    if (family) return json({ error: 'exists' }, 409)
    await db.prepare('INSERT INTO families (id, created_at) VALUES (?, ?)').bind(fid, Date.now()).run()
    return json({ ok: true }, 201)
  }

  if (!family) return json({ error: 'unknown_family' }, 404)

  if (path === '/api/family' && request.method === 'GET') {
    return json({ explorers: await readAll(db, fid) })
  }

  if (path === '/api/family' && request.method === 'DELETE') {
    await db.batch([
      db.prepare('DELETE FROM explorers WHERE family_id = ?').bind(fid),
      db.prepare('DELETE FROM families WHERE id = ?').bind(fid),
    ])
    return json({ ok: true })
  }

  if (path === '/api/family/explorers' && request.method === 'PUT') {
    const length = Number(request.headers.get('Content-Length') ?? 0)
    if (length > MAX_BODY_BYTES) return json({ error: 'too_big' }, 413)
    const text = await request.text()
    if (text.length > MAX_BODY_BYTES) return json({ error: 'too_big' }, 413)
    let body: { items?: unknown }
    try {
      body = JSON.parse(text)
    } catch {
      return json({ error: 'bad_json' }, 400)
    }
    const items = Array.isArray(body.items) ? body.items : null
    if (!items || items.length > MAX_EXPLORERS) return json({ error: 'bad_items' }, 400)

    const count = await db
      .prepare('SELECT COUNT(*) AS n FROM explorers WHERE family_id = ?')
      .bind(fid)
      .first<{ n: number }>()
    let rows = Number(count?.n ?? 0)

    const saved: { id: string; rev: number }[] = []
    const conflicts: CloudItem[] = []
    for (const raw of items as Record<string, unknown>[]) {
      const id = typeof raw?.id === 'string' ? raw.id : ''
      const baseRev = Number(raw?.baseRev ?? 0)
      const deleted = raw?.deleted === true
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !Number.isInteger(baseRev) || baseRev < 0) {
        return json({ error: 'bad_item' }, 400)
      }
      const data = deleted ? null : JSON.stringify(raw?.data ?? null)
      if (data && data.length > MAX_EXPLORER_BYTES) return json({ error: 'too_big', id }, 413)
      const now = Date.now()

      let changes = 0
      if (baseRev === 0) {
        if (rows >= MAX_EXPLORERS) return json({ error: 'too_many_explorers' }, 400)
        const res = await db
          .prepare(
            `INSERT INTO explorers (family_id, explorer_id, rev, deleted, data, updated_at)
             VALUES (?, ?, 1, ?, ?, ?) ON CONFLICT (family_id, explorer_id) DO NOTHING`,
          )
          .bind(fid, id, deleted ? 1 : 0, data, now)
          .run()
        changes = res.meta?.changes ?? 0
        if (changes) {
          rows += 1
          saved.push({ id, rev: 1 })
        }
      } else {
        const res = await db
          .prepare(
            `UPDATE explorers SET rev = rev + 1, deleted = ?, data = ?, updated_at = ?
             WHERE family_id = ? AND explorer_id = ? AND rev = ?`,
          )
          .bind(deleted ? 1 : 0, data, now, fid, id, baseRev)
          .run()
        changes = res.meta?.changes ?? 0
        if (changes) saved.push({ id, rev: baseRev + 1 })
      }
      if (!changes) {
        const current = await readOne(db, fid, id)
        if (current) conflicts.push(current)
      }
    }
    return json({ saved, conflicts })
  }

  return json({ error: 'not_found' }, 404)
}

type Row = { explorer_id: string; rev: number; deleted: number; data: string | null }

function toItem(row: Row): CloudItem {
  let data: unknown = null
  try {
    data = row.data ? JSON.parse(row.data) : null
  } catch {
    data = null
  }
  return { id: row.explorer_id, rev: Number(row.rev), deleted: Boolean(row.deleted), data }
}

async function readAll(db: SyncDb, fid: string): Promise<CloudItem[]> {
  const res = await db
    .prepare('SELECT explorer_id, rev, deleted, data FROM explorers WHERE family_id = ? ORDER BY explorer_id')
    .bind(fid)
    .all<Row>()
  return res.results.map(toItem)
}

async function readOne(db: SyncDb, fid: string, id: string): Promise<CloudItem | null> {
  const row = await db
    .prepare('SELECT explorer_id, rev, deleted, data FROM explorers WHERE family_id = ? AND explorer_id = ?')
    .bind(fid, id)
    .first<Row>()
  return row ? toItem(row) : null
}
