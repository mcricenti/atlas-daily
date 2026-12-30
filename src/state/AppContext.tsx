import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  CloudError,
  applySync,
  cloudApi,
  newFamilyCode,
  normalizeFamilyCode,
  prepareJoin,
  syncFamily,
  type CloudErrorKind,
  type CloudItem,
} from '../lib/cloudSync'
import { CLOUD_API } from '../lib/cloudConfig'
import {
  createExplorer,
  loadState,
  normalizeState,
  saveState,
  type AppState,
  type DuelRecord,
  type Explorer,
  type NewExplorerOptions,
  type ParentGate,
} from '../lib/storage'
import { requestPersistentStorage } from '../lib/persist'

type AppContextValue = {
  state: AppState
  active: Explorer | null
  setActiveExplorer: (id: string) => void
  addExplorer: (name: string, options?: NewExplorerOptions) => void
  updateExplorer: (explorer: Explorer) => void
  renameExplorer: (id: string, name: string) => void
  deleteExplorer: (id: string) => void
  resetProgress: (id?: string) => void
  recordDuel: (record: DuelRecord) => void
  importState: (raw: unknown, options?: { undo?: boolean }) => boolean
  /** Record that a grown-up just saved a backup file or transfer code */
  markBackedUp: () => void
  setParentGate: (gate: ParentGate) => void
  /** The last save was refused by the browser (for example, storage is full) */
  saveFailed: boolean
  /** Cloud saving */
  cloud: CloudStatus
  startFamily: () => Promise<void>
  /** Checks a family code and returns the family's explorers, without joining yet */
  lookUpFamily: (code: string) => Promise<CloudItem[]>
  joinFamily: (code: string, mode: 'combine' | 'replace') => Promise<void>
  leaveFamily: () => void
  deleteCloudCopy: () => Promise<void>
  syncNow: () => void
}

export type CloudStatus = {
  phase: 'off' | 'syncing' | 'ok' | 'error'
  error?: CloudErrorKind | string
}

function errorKind(e: unknown): CloudErrorKind {
  return e instanceof CloudError ? e.kind : 'server'
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState())
  const [saveFailed, setSaveFailed] = useState(false)
  const [cloudPhase, setCloudPhase] = useState<CloudStatus>({ phase: 'off' })
  const stateRef = useRef(state)
  stateRef.current = state
  const syncing = useRef(false)
  const again = useRef(false)
  /** Set while a sync result is being applied, so applying it doesn't start another sync. */
  const applying = useRef(false)

  useEffect(() => {
    setSaveFailed(!saveState(state))
  }, [state])

  // Once there is progress to keep, ask the browser not to clear it on its own.
  const hasExplorers = state.explorers.length > 0
  useEffect(() => {
    if (hasExplorers) void requestPersistentStorage()
  }, [hasExplorers])

  const active = useMemo(
    () => state.explorers.find((e) => e.id === state.activeExplorerId) ?? null,
    [state],
  )

  const setActiveExplorer = useCallback((id: string) => {
    setState((s) => ({ ...s, activeExplorerId: id }))
  }, [])

  const addExplorer = useCallback((name: string, options: NewExplorerOptions = {}) => {
    setState((s) => {
      // A new sibling shares the family's home state.
      const homeState = options.homeState ?? s.explorers.find((e) => e.homeState)?.homeState
      const explorer = createExplorer(name, { ...options, homeState })
      return {
        ...s,
        explorers: [...s.explorers, explorer],
        activeExplorerId: explorer.id,
      }
    })
  }, [])

  const updateExplorer = useCallback((explorer: Explorer) => {
    const stamped = { ...explorer, updatedAt: Date.now() }
    setState((s) => ({
      ...s,
      explorers: s.explorers.map((e) => (e.id === explorer.id ? stamped : e)),
    }))
  }, [])

  const renameExplorer = useCallback((id: string, name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    setState((s) => ({
      ...s,
      explorers: s.explorers.map((e) =>
        e.id === id ? { ...e, name: trimmed, updatedAt: Date.now() } : e,
      ),
    }))
  }, [])

  const deleteExplorer = useCallback((id: string) => {
    setState((s) => {
      const remaining = s.explorers.filter((e) => e.id !== id)
      return {
        ...s,
        explorers: remaining,
        // Remembered so the cloud copy is deleted too, not brought back.
        deletedExplorerIds: [...new Set([...(s.deletedExplorerIds ?? []), id])],
        activeExplorerId:
          s.activeExplorerId === id ? remaining[0]?.id ?? null : s.activeExplorerId,
      }
    })
  }, [])

  const resetProgress = useCallback(
    (id?: string) => {
      const targetId = id ?? state.activeExplorerId
      if (!targetId) return
      setState((s) => {
        const existing = s.explorers.find((e) => e.id === targetId)
        const fresh = createExplorer(existing?.name ?? 'Explorer', {
          track: existing?.track,
          homeState: existing?.homeState,
        })
        fresh.id = targetId
        // A reset wins over older copies on other tablets.
        fresh.resetAt = Date.now()
        fresh.avatar = existing?.avatar
        fresh.mapTheme = existing?.mapTheme
        fresh.passportTheme = existing?.passportTheme
        fresh.confettiTheme = existing?.confettiTheme
        fresh.ownedItems = existing?.ownedItems ?? []
        fresh.visited = existing?.visited ?? {}
        return {
          ...s,
          explorers: s.explorers.map((e) => (e.id === targetId ? fresh : e)),
        }
      })
    },
    [state.activeExplorerId],
  )

  const recordDuel = useCallback((record: DuelRecord) => {
    setState((s) => ({
      ...s,
      duelHistory: [...(s.duelHistory ?? []), record].slice(-30),
    }))
  }, [])

  const importState = useCallback((raw: unknown, options: { undo?: boolean } = {}): boolean => {
    if (!raw || typeof raw !== 'object' || !Array.isArray((raw as AppState).explorers)) {
      return false
    }
    const next = normalizeState(raw)
    // Undoing today's changes must win over the cloud copy, which has them.
    const now = Date.now()
    const explorers = options.undo
      ? next.explorers.map((e) => ({ ...e, resetAt: now, updatedAt: now }))
      : next.explorers
    // This tablet keeps its own grown-ups PIN, backup date and cloud link.
    setState((s) => ({
      ...next,
      explorers,
      parentGate: s.parentGate,
      lastBackupAt: s.lastBackupAt,
      cloud: s.cloud,
      deletedExplorerIds: s.deletedExplorerIds,
      movesDone: s.movesDone,
    }))
    return true
  }, [])

  const markBackedUp = useCallback(() => {
    setState((s) => ({ ...s, lastBackupAt: Date.now() }))
  }, [])

  const setParentGate = useCallback((gate: ParentGate) => {
    setState((s) => ({ ...s, parentGate: gate }))
  }, [])

  // ── Cloud saving ──────────────────────────────────────────────

  const runSync = useCallback(async () => {
    const code = stateRef.current.cloud?.code
    if (!code) return
    if (syncing.current) {
      again.current = true
      return
    }
    syncing.current = true
    setCloudPhase({ phase: 'syncing' })
    try {
      do {
        again.current = false
        const outcome = await syncFamily(stateRef.current, cloudApi(CLOUD_API, code))
        if (stateRef.current.cloud?.code !== code) break
        applying.current = true
        setState((s) => (s.cloud?.code === code ? applySync(s, outcome) : s))
      } while (again.current)
      setCloudPhase({ phase: 'ok' })
    } catch (e) {
      const kind = errorKind(e)
      setCloudPhase({ phase: 'error', error: kind })
      setState((s) => (s.cloud ? { ...s, cloud: { ...s.cloud, lastError: kind } } : s))
    } finally {
      syncing.current = false
    }
  }, [])

  const syncNow = useCallback(() => {
    void runSync()
  }, [runSync])

  const startFamily = useCallback(async () => {
    const code = newFamilyCode()
    await cloudApi(CLOUD_API, code).create()
    setState((s) => ({ ...s, cloud: { code, revs: {} } }))
    stateRef.current = { ...stateRef.current, cloud: { code, revs: {} } }
    await runSync()
  }, [runSync])

  const lookUpFamily = useCallback(async (raw: string) => {
    const code = normalizeFamilyCode(raw)
    if (!code) throw new CloudError('bad_code')
    return cloudApi(CLOUD_API, code).pull()
  }, [])

  const joinFamily = useCallback(
    async (raw: string, mode: 'combine' | 'replace') => {
      const code = normalizeFamilyCode(raw)
      if (!code) throw new CloudError('bad_code')
      const remote = await cloudApi(CLOUD_API, code).pull()
      const joined = { ...prepareJoin(stateRef.current, remote, mode), cloud: { code, revs: {} } }
      stateRef.current = joined
      setState(joined)
      await runSync()
    },
    [runSync],
  )

  const leaveFamily = useCallback(() => {
    setState((s) => ({ ...s, cloud: undefined, deletedExplorerIds: [] }))
    setCloudPhase({ phase: 'off' })
  }, [])

  const deleteCloudCopy = useCallback(async () => {
    const code = stateRef.current.cloud?.code
    if (!code) return
    await cloudApi(CLOUD_API, code).remove()
    leaveFamily()
  }, [leaveFamily])

  // Sync when the app opens, comes back to the screen, or gets internet back,
  // and a few seconds after progress changes.
  const linked = Boolean(state.cloud?.code)
  useEffect(() => {
    if (!linked) return
    void runSync()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void runSync()
    }
    const onOnline = () => void runSync()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [linked, runSync])

  const explorersRef = state.explorers
  useEffect(() => {
    if (!linked) return
    if (applying.current) {
      applying.current = false
      return
    }
    const timer = window.setTimeout(() => void runSync(), 8000)
    return () => window.clearTimeout(timer)
  }, [linked, explorersRef, runSync])

  const cloud: CloudStatus = linked ? cloudPhase : { phase: 'off' }

  const value = useMemo(
    () => ({
      state,
      active,
      setActiveExplorer,
      addExplorer,
      updateExplorer,
      renameExplorer,
      deleteExplorer,
      resetProgress,
      recordDuel,
      importState,
      markBackedUp,
      setParentGate,
      saveFailed,
      cloud,
      startFamily,
      lookUpFamily,
      joinFamily,
      leaveFamily,
      deleteCloudCopy,
      syncNow,
    }),
    [
      state,
      active,
      setActiveExplorer,
      addExplorer,
      updateExplorer,
      renameExplorer,
      deleteExplorer,
      resetProgress,
      recordDuel,
      importState,
      markBackedUp,
      setParentGate,
      saveFailed,
      cloud,
      startFamily,
      lookUpFamily,
      joinFamily,
      leaveFamily,
      deleteCloudCopy,
      syncNow,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
