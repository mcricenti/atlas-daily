/**
 * Cloud saving: keeps each explorer's progress in the family's cloud copy, so it
 * follows the child to any tablet and survives Safari clearing a website's storage.
 *
 * Tablets are linked by a family code (made on the first tablet, typed on the
 * others in Grown-ups). Every sync pulls the cloud copies, merges them with this
 * tablet's (see lib/merge.ts, nothing learned is dropped), and uploads whatever
 * changed. Progress still lives on the tablet too, so the app works offline.
 */
import { mergeExplorer, sameExplorer } from './merge'
import type { AppState, Explorer } from './storage'

export type CloudItem = { id: string; rev: number; deleted: boolean; data: unknown | null }
type PushItem = { id: string; baseRev: number; data?: Explorer; deleted?: boolean }
type PushResult = { saved: { id: string; rev: number }[]; conflicts: CloudItem[] }

export type CloudErrorKind = 'offline' | 'not_set_up' | 'unknown_family' | 'bad_code' | 'exists' | 'server'

export class CloudError extends Error {
  kind: CloudErrorKind
  constructor(kind: CloudErrorKind, message?: string) {
    super(message ?? kind)
    this.kind = kind
  }
}

/** What a grown-up sees when cloud saving can't reach the family's copy. */
export function cloudErrorText(kind: CloudErrorKind | string | undefined): string {
  switch (kind) {
    case 'offline':
      return 'Couldn’t reach the cloud (no internet?). Progress is safe on this tablet and will sync later.'
    case 'not_set_up':
      return 'Cloud saving isn’t switched on for this website yet (a grown-up step in Cloudflare).'
    case 'unknown_family':
      return 'No family uses that code. Check the code on the first tablet and try again.'
    case 'bad_code':
      return 'That doesn’t look like a family code. It has 16 letters and numbers.'
    case 'exists':
      return 'That code is already taken. Try again.'
    default:
      return 'The cloud had a problem. Progress is safe on this tablet; it will try again later.'
  }
}

// ── Family codes ─────────────────────────────────────────────────

/** Same letters as the server accepts: no 0/O or 1/I/L look-alikes. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function newFamilyCode(): string {
  let code = ''
  const limit = 256 - (256 % ALPHABET.length)
  while (code.length < 16) {
    const bytes = crypto.getRandomValues(new Uint8Array(24))
    for (const b of bytes) {
      if (b < limit && code.length < 16) code += ALPHABET[b % ALPHABET.length]
    }
  }
  return code
}

export function normalizeFamilyCode(raw: string): string | null {
  const code = raw.toUpperCase().replace(/[\s-]/g, '')
  if (code.length !== 16 || [...code].some((ch) => !ALPHABET.includes(ch))) return null
  return code
}

/** ABCD-EFGH-JKMN-PQRS */
export function formatFamilyCode(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? code
}

// ── Talking to the API ───────────────────────────────────────────

export type CloudApi = {
  create(): Promise<void>
  pull(): Promise<CloudItem[]>
  push(items: PushItem[]): Promise<PushResult>
  remove(): Promise<void>
}

export function cloudApi(base: string, code: string, fetchImpl: typeof fetch = fetch): CloudApi {
  async function call(method: string, path: string, body?: unknown) {
    let res: Response
    try {
      res = await fetchImpl(`${base.replace(/\/$/, '')}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${code}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store',
      })
    } catch {
      throw new CloudError('offline')
    }
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null
    if (res.ok && json) return json
    const error = typeof json?.error === 'string' ? json.error : ''
    if (res.status === 503 || error === 'not_set_up') throw new CloudError('not_set_up')
    if (res.status === 404 && error === 'unknown_family') throw new CloudError('unknown_family')
    if (res.status === 401) throw new CloudError('bad_code')
    if (res.status === 409) throw new CloudError('exists')
    // An HTML page or 404 from a site with no API behind it.
    if (!json) throw new CloudError('not_set_up')
    throw new CloudError('server', error || `HTTP ${res.status}`)
  }
  return {
    create: async () => {
      await call('POST', '/family')
    },
    pull: async () => ((await call('GET', '/family')).explorers ?? []) as CloudItem[],
    push: async (items) => (await call('PUT', '/family/explorers', { items })) as unknown as PushResult,
    remove: async () => {
      await call('DELETE', '/family')
    },
  }
}

// ── Syncing ──────────────────────────────────────────────────────

function asExplorer(data: unknown): Explorer | null {
  if (!data || typeof data !== 'object') return null
  const e = data as Explorer
  return typeof e.id === 'string' && typeof e.name === 'string' && e.cards && typeof e.cards === 'object'
    ? e
    : null
}

export type SyncOutcome = {
  explorers: Explorer[]
  deletedIds: string[]
  revs: Record<string, number>
}

/**
 * One sync: pull, merge, push what changed. If another tablet saved in the
 * meantime, its copy comes back as a conflict and is merged in before trying again.
 */
export async function syncFamily(state: AppState, api: CloudApi): Promise<SyncOutcome> {
  const remote = new Map((await api.pull()).map((item) => [item.id, item]))
  const deleted = new Set(state.deletedExplorerIds ?? [])
  const merged = new Map<string, Explorer>(state.explorers.map((e) => [e.id, e]))
  const revs: Record<string, number> = {}

  const fold = (item: CloudItem) => {
    revs[item.id] = item.rev
    if (item.deleted) {
      merged.delete(item.id)
      deleted.add(item.id)
      return
    }
    if (deleted.has(item.id)) return
    const data = asExplorer(item.data)
    if (!data) return
    const local = merged.get(item.id)
    merged.set(item.id, local ? mergeExplorer(local, data) : data)
  }
  for (const item of remote.values()) fold(item)

  for (let round = 0; round < 4; round++) {
    const items: PushItem[] = []
    for (const [id, explorer] of merged) {
      const r = remote.get(id)
      const theirs = r && !r.deleted ? asExplorer(r.data) : null
      if (theirs && sameExplorer(theirs, explorer)) continue
      items.push({ id, baseRev: r?.rev ?? 0, data: explorer })
    }
    for (const id of deleted) {
      const r = remote.get(id)
      if (r && !r.deleted) items.push({ id, baseRev: r.rev, deleted: true })
    }
    if (!items.length) break

    const result = await api.push(items)
    for (const s of result.saved) {
      const sent = items.find((i) => i.id === s.id)
      revs[s.id] = s.rev
      remote.set(s.id, { id: s.id, rev: s.rev, deleted: Boolean(sent?.deleted), data: sent?.data ?? null })
    }
    if (!result.conflicts.length) break
    for (const c of result.conflicts) {
      remote.set(c.id, c)
      fold(c)
    }
  }

  return { explorers: [...merged.values()], deletedIds: [...deleted], revs }
}

/**
 * Puts a sync's result into the app's current progress. Anything that changed on
 * this tablet while the sync ran is kept (merged), and goes up next time.
 */
export function applySync(current: AppState, outcome: SyncOutcome, now = Date.now()): AppState {
  const gone = new Set([...outcome.deletedIds, ...(current.deletedExplorerIds ?? [])])
  const synced = new Map(outcome.explorers.map((e) => [e.id, e]))
  const explorers: Explorer[] = []
  for (const e of current.explorers) {
    if (gone.has(e.id)) continue
    const theirs = synced.get(e.id)
    explorers.push(theirs ? mergeExplorer(e, theirs) : e)
    synced.delete(e.id)
  }
  for (const e of synced.values()) if (!gone.has(e.id)) explorers.push(e)
  const activeExplorerId =
    current.activeExplorerId && explorers.some((e) => e.id === current.activeExplorerId)
      ? current.activeExplorerId
      : (explorers[0]?.id ?? null)
  return {
    ...current,
    explorers,
    activeExplorerId,
    deletedExplorerIds: [...gone],
    cloud: current.cloud
      ? { ...current.cloud, revs: { ...current.cloud.revs, ...outcome.revs }, lastSyncAt: now, lastError: undefined }
      : current.cloud,
  }
}

const nameKey = (name: string) => name.trim().toLowerCase()

/**
 * Before a tablet joins a family: either keep its explorers and combine any whose
 * name matches a family explorer (their progress is merged, nothing is lost), or
 * drop this tablet's explorers and use only the family's.
 */
export function prepareJoin(local: AppState, remote: CloudItem[], mode: 'combine' | 'replace'): AppState {
  if (mode === 'replace') {
    return { ...local, explorers: [], activeExplorerId: null, deletedExplorerIds: [] }
  }
  const family = remote
    .filter((i) => !i.deleted)
    .map((i) => asExplorer(i.data))
    .filter((e): e is Explorer => Boolean(e))
  let activeExplorerId = local.activeExplorerId
  const explorers = local.explorers.map((e) => {
    const twin = family.find((f) => f.id !== e.id && nameKey(f.name) === nameKey(e.name))
    if (!twin) return e
    if (activeExplorerId === e.id) activeExplorerId = twin.id
    return mergeExplorer({ ...e, id: twin.id }, twin)
  })
  return { ...local, explorers, activeExplorerId }
}

/** Names of this tablet's explorers that match one in the family (shown before joining). */
export function matchingNames(local: AppState, remote: CloudItem[]): string[] {
  const names = new Set(
    remote
      .filter((i) => !i.deleted)
      .map((i) => asExplorer(i.data)?.name)
      .filter((n): n is string => Boolean(n))
      .map(nameKey),
  )
  return local.explorers.filter((e) => names.has(nameKey(e.name))).map((e) => e.name)
}
