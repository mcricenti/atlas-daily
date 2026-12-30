import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { jumpToUnit } from '../lib/moves'
import { recordedClipKeys } from '../lib/narrator'
import { CloudSaving } from './CloudSaving'
import { PhotoCredits } from './PhotoCredits'
import { WeeklyReportCard } from './WeeklyReportCard'
import { FACTS, factsForUnit, getUnit, homeStateChoices, isStarterUnit, trailUnits } from '../data/curriculum'
import { ISO2 } from '../data/flags'
import { dueFacts } from '../lib/session'
import { loadSfxPref, saveSfxPref } from '../lib/sfx'
import { masteryLabel } from '../lib/srs'
import { backupDue, daysSince, isInstalledApp, isStoragePersisted, requestPersistentStorage } from '../lib/persist'
import {
  loadStartOfDayCopy,
  readAloudOn,
  setTrack,
  todayKey,
  type AppState,
  type Explorer,
} from '../lib/storage'
import { ParentGateScreen } from './ParentGateScreen'
import { useApp } from '../state/AppContext'

const DAY = 24 * 60 * 60 * 1000
const CACHE_NAME = 'atlas-daily-v2'
const BASE = import.meta.env.BASE_URL

type Props = {
  explorers: Explorer[]
  onBack: () => void
  onPracticeTricky: (explorerId: string) => void
}

/**
 * Chance of remembering a place right now. Intervals are set so that a place
 * comes due at roughly a 90% chance, and memory fades smoothly in between.
 */
function recallChance(explorer: Explorer, factId: string, now: number) {
  const c = explorer.cards[factId]
  if (!c || !c.introducedAt) return null
  const interval = Math.max(c.interval, 0.25) * DAY
  const lastSeen = c.dueAt - interval
  const elapsed = Math.max(0, now - lastSeen)
  return Math.pow(0.9, elapsed / interval)
}

function encodeTransfer(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj))
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

function decodeTransfer(code: string): unknown {
  const binary = atob(code.trim())
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return JSON.parse(new TextDecoder().decode(bytes))
}

export function GrownUps({ explorers, onBack, onPracticeTricky }: Props) {
  const {
    state,
    updateExplorer,
    renameExplorer,
    deleteExplorer,
    resetProgress,
    importState,
    markBackedUp,
    setParentGate,
    saveFailed,
  } = useApp()

  const [unlocked, setUnlocked] = useState(false)
  const [who, setWho] = useState(explorers[0]?.id)

  if (!unlocked) {
    return (
      <ParentGateScreen
        gate={state.parentGate}
        onGateChange={setParentGate}
        onUnlock={() => setUnlocked(true)}
        onBack={onBack}
      />
    )
  }

  const explorer = explorers.find((e) => e.id === who) ?? explorers[0]

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-5">
      <button type="button" onClick={onBack} className="rounded-xl bg-white/70 px-3 py-2 text-sm font-bold text-ocean-900">
        ← Home
      </button>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-extrabold uppercase tracking-[0.2em] text-coral">Grown-ups</p>
          <h1 className="mt-1 font-display text-3xl text-ocean-950">Dashboard &amp; Controls</h1>
        </div>
        {explorers.length > 1 && (
          <div className="flex flex-wrap gap-1 rounded-2xl bg-white/70 p-1">
            {explorers.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => setWho(e.id)}
                className={`rounded-xl px-4 py-2 text-sm font-extrabold ${
                  e.id === explorer?.id ? 'bg-ocean-900 text-sand-100' : 'text-ocean-900'
                }`}
              >
                {e.name}
              </button>
            ))}
          </div>
        )}
      </header>

      {explorer ? (
        <>
          <WeeklyReportCard explorer={explorer} />
          <Report
            explorer={explorer}
            onPracticeTricky={() => onPracticeTricky(explorer.id)}
          />
          <ExplorerControls
            explorer={explorer}
            onUpdate={updateExplorer}
            onSetHomeState={(homeState) => {
              // The home state is the family's, so every explorer gets it.
              for (const e of explorers) updateExplorer(withHomeState(e, homeState))
            }}
            onRename={(name) => renameExplorer(explorer.id, name)}
            onReset={() => resetProgress(explorer.id)}
            onDelete={() => deleteExplorer(explorer.id)}
          />
        </>
      ) : (
        <p className="mt-6">No explorers yet.</p>
      )}

      <AudioControls />
      <CloudSaving />
      <ProgressSafety state={state} saveFailed={saveFailed} />
      <BackupRestore state={state} onImport={importState} onBackedUp={markBackedUp} />
      <ChangePin onReset={() => setParentGate({})} />
      <OfflinePack />
      <InstallHelp />
      <Card title="Photo credits">
        <PhotoCredits />
      </Card>
    </div>
  )
}

function Report({
  explorer,
  onPracticeTricky,
}: {
  explorer: Explorer
  onPracticeTricky: () => void
}) {
  const [now] = useState(() => Date.now())
  const data = useMemo(() => {
    const learned = FACTS.filter((f) => explorer.introduced.includes(f.id))
    const chances = learned
      .map((f) => recallChance(explorer, f.id, now))
      .filter((x): x is number => x !== null)
    const memory = chances.length ? chances.reduce((a, b) => a + b, 0) / chances.length : null
    const mastered = learned.filter((f) => masteryLabel(explorer.cards[f.id]) === 'Mastered').length
    const dueNow = dueFacts(explorer, now).length

    const forecast = Array.from({ length: 14 }, (_, d) => {
      const start = d === 0 ? -Infinity : now + (d - 1) * DAY
      const end = d === 0 ? now : now + d * DAY
      return learned.filter((f) => {
        const due = explorer.cards[f.id]?.dueAt ?? 0
        return due >= start && due < end
      }).length
    })

    const log = explorer.log ?? []
    const recent = log.filter((l) => l.t >= now - 30 * DAY)
    const accuracy = recent.length ? recent.filter((l) => l.ok).length / recent.length : null

    const activity = Array.from({ length: 28 }, (_, i) => {
      const day = new Date(now - (27 - i) * DAY)
      const key = todayKey(day)
      return {
        key,
        label: day.toLocaleDateString(undefined, { weekday: 'narrow' }),
        count: log.filter((l) => todayKey(new Date(l.t)) === key).length,
      }
    })

    const trouble = learned
      .map((f) => ({ f, c: explorer.cards[f.id] }))
      .filter(({ c }) => c && c.lapses >= 2)
      .sort((a, b) => b.c.lapses - a.c.lapses)
      .slice(0, 10)

    const units = trailUnits(explorer).map((u) => {
      const facts = factsForUnit(u.id, explorer)
      const strong = facts.filter((f) => (explorer.cards[f.id]?.repetitions ?? 0) >= 3).length
      const met = facts.filter((f) => explorer.introduced.includes(f.id)).length
      return { u, total: facts.length, strong, met }
    }).filter((x) => x.met > 0)

    return { learned, memory, mastered, dueNow, forecast, accuracy, activity, trouble, units, recentCount: recent.length }
  }, [explorer, now])

  const maxForecast = Math.max(1, ...data.forecast)
  const maxActivity = Math.max(1, ...data.activity.map((a) => a.count))
  const unit = getUnit(explorer.currentUnitId)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Places learned" value={`${data.learned.length}`} sub={`of ${FACTS.length}`} />
        <Tile label="Mastered" value={`${data.mastered}`} sub="long-term" />
        <Tile
          label="Memory today"
          value={data.memory === null ? '—' : `${Math.round(data.memory * 100)}%`}
          sub="estimated recall"
        />
        <Tile
          label="Last 30 days"
          value={data.accuracy === null ? '—' : `${Math.round(data.accuracy * 100)}%`}
          sub={`${data.recentCount} answers`}
        />
      </div>

      <Card title="Coming up for review" note={`${data.dueNow} due now · now working on ${unit?.title ?? '—'}`}>
        <div className="flex h-32 items-end gap-1.5">
          {data.forecast.map((n, i) => (
            <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10px] font-bold text-ocean-700">{n || ''}</span>
              <div
                className="w-full rounded-t-md bg-sea-300"
                style={{ height: `${(n / maxForecast) * 90}px`, minHeight: n ? 4 : 0 }}
              />
              <span className="text-[10px] font-bold text-ocean-700">{i === 0 ? 'Now' : `+${i}`}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs font-semibold text-ocean-700">
          Days from today. Each place comes back just before it would be forgotten, with longer gaps each
          time it’s remembered.
        </p>
      </Card>

      <Card title="Practice over the last 4 weeks" note={`Daily streak: ${explorer.gentleStreak} days`}>
        <div className="flex h-24 items-end gap-1">
          {data.activity.map((a) => (
            <div key={a.key} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${a.key}: ${a.count} answers`}>
              <div
                className={`w-full rounded-t ${a.count ? 'bg-amber' : 'bg-ocean-900/10'}`}
                style={{ height: a.count ? `${(a.count / maxActivity) * 70 + 6}px` : '4px' }}
              />
              <span className="text-[9px] font-bold text-ocean-700">{a.label}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card title="Tricky places" note="Missed two or more times">
          {data.trouble.length === 0 ? (
            <p className="text-sm text-ocean-800/80">Nothing stands out yet. 🎉</p>
          ) : (
            <>
              <ul className="divide-y divide-ocean-900/10 text-sm">
                {data.trouble.map(({ f, c }) => (
                  <li key={f.id} className="flex justify-between py-1.5 font-bold text-ocean-900">
                    <span>
                      {f.name}
                      {f.capital && <span className="font-semibold text-ocean-700"> · {f.capital}</span>}
                    </span>
                    <span className="text-coral">missed {c.lapses}×</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={onPracticeTricky}
                className="mt-4 w-full rounded-2xl bg-coral py-2.5 text-sm font-extrabold text-white shadow-sm"
              >
                Practice tricky places now
              </button>
            </>
          )}
        </Card>
        <Card title="By unit" note="Strong = remembered 3+ times in a row">
          {data.units.length === 0 ? (
            <p className="text-sm text-ocean-800/80">Start a daily lesson to see progress here.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.units.map(({ u, total, strong }) => (
                <li key={u.id}>
                  <div className="flex justify-between font-bold text-ocean-900">
                    <span>{u.title}</span>
                    <span>
                      {strong}/{total}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-ocean-900/10">
                    <div className="h-full rounded-full bg-sea-300" style={{ width: `${(strong / total) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

/**
 * Sets the home state. A starter-track explorer who already finished the other
 * starter stops (and skipped the home stop because no state was picked) goes
 * back to it next.
 */
function withHomeState(explorer: Explorer, homeState: string | undefined): Explorer {
  const next = { ...explorer, homeState }
  const passedHome =
    explorer.track === 'starter' &&
    homeState &&
    !explorer.completedUnits.includes('starter-home') &&
    explorer.completedUnits.includes('starter-oceans') &&
    !isStarterUnit(explorer.currentUnitId)
  if (passedHome) next.currentUnitId = 'starter-home'
  return next
}

function ExplorerControls({
  explorer,
  onUpdate,
  onSetHomeState,
  onRename,
  onReset,
  onDelete,
}: {
  explorer: Explorer
  onUpdate: (e: Explorer) => void
  onSetHomeState: (homeState: string | undefined) => void
  onRename: (name: string) => void
  onReset: () => void
  onDelete: () => void
}) {
  const [nameInput, setNameInput] = useState(explorer.name)
  const [savedNotice, setSavedNotice] = useState('')
  const limit = explorer.dailyNewLimit ?? 3

  function flash(msg: string) {
    setSavedNotice(msg)
    window.setTimeout(() => setSavedNotice(''), 2000)
  }

  return (
    <Card title={`Settings for ${explorer.name}`} note={savedNotice || 'Pace, trail jump & profile'}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-ocean-950">New places per daily lesson</p>
            <p className="text-xs font-semibold text-ocean-700">
              Adjust lesson length (default 3 ≈ 10 minutes).
            </p>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  onUpdate({ ...explorer, dailyNewLimit: n })
                  flash(`Set to ${n} new places/day`)
                }}
                className={`h-9 w-9 rounded-xl text-sm font-extrabold transition ${
                  limit === n
                    ? 'bg-ocean-900 text-sand-100'
                    : 'bg-sand-100 text-ocean-900 hover:bg-sea-200/60'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ocean-900/10 pt-4">
          <div>
            <p className="text-sm font-extrabold text-ocean-950">Read questions and answers aloud</p>
            <p className="text-xs font-semibold text-ocean-700">
              Keep this on for a child who is still learning to read. Each answer also gets a 🔊 button.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !readAloudOn(explorer)
              onUpdate({ ...explorer, readAloud: next })
              flash(next ? 'Read-aloud on' : 'Read-aloud off')
            }}
            className={`rounded-2xl px-4 py-2.5 text-sm font-extrabold transition ${
              readAloudOn(explorer) ? 'bg-ocean-900 text-sand-100' : 'bg-sand-100 text-ocean-800'
            }`}
          >
            {readAloudOn(explorer) ? '🔊 On' : '🔈 Off'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ocean-900/10 pt-4">
          <div>
            <p className="text-sm font-extrabold text-ocean-950">Learning path</p>
            <p className="text-xs font-semibold text-ocean-700">
              Starter is for about ages 4–6: the 7 continents, the 5 oceans and your home state first, then the
              50 states. Nothing learned is lost when you switch.
            </p>
          </div>
          <div className="flex gap-1.5">
            {(['starter', 'standard'] as const).map((track) => (
              <button
                key={track}
                type="button"
                onClick={() => {
                  onUpdate(setTrack(explorer, track))
                  flash(track === 'starter' ? 'Starter path on' : 'Standard path on')
                }}
                className={`rounded-xl px-3 py-2 text-sm font-extrabold transition ${
                  (explorer.track ?? 'standard') === track
                    ? 'bg-ocean-900 text-sand-100'
                    : 'bg-sand-100 text-ocean-900 hover:bg-sea-200/60'
                }`}
              >
                {track === 'starter' ? 'Starter' : 'Standard'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ocean-900/10 pt-4">
          <div>
            <p className="text-sm font-extrabold text-ocean-950">Our home state</p>
            <p className="text-xs font-semibold text-ocean-700">
              Used for the starter path’s “Our Home State” stop (your state and a few next door). Set once for
              every explorer.
            </p>
          </div>
          <select
            value={explorer.homeState ?? ''}
            onChange={(e) => {
              onSetHomeState(e.target.value || undefined)
              flash('Home state saved')
            }}
            className="rounded-xl border border-ocean-900/15 bg-sand-100 px-3 py-2 text-sm font-bold text-ocean-950"
          >
            <option value="">Not picked yet</option>
            {homeStateChoices().map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ocean-900/10 pt-4">
          <div>
            <p className="text-sm font-extrabold text-ocean-950">Current trail unit (jump / unlock)</p>
            <p className="text-xs font-semibold text-ocean-700">
              Match what your child is learning in school this week.
            </p>
          </div>
          <select
            value={explorer.currentUnitId}
            onChange={(e) => {
              onUpdate(jumpToUnit(explorer, e.target.value))
              flash('Current unit updated')
            }}
            className="rounded-xl border border-ocean-900/15 bg-sand-100 px-3 py-2 text-sm font-bold text-ocean-950"
          >
            {trailUnits(explorer).map((u, i) => (
              <option key={u.id} value={u.id}>
                {i + 1}. {u.title}
              </option>
            ))}
          </select>
        </div>

        <form
          className="flex flex-wrap items-center gap-2 border-t border-ocean-900/10 pt-4"
          onSubmit={(e) => {
            e.preventDefault()
            onRename(nameInput)
            flash('Renamed')
          }}
        >
          <input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            className="flex-1 rounded-xl border border-ocean-900/15 bg-sand-100 px-3 py-2 text-sm font-bold text-ocean-950"
          />
          <button
            type="submit"
            className="rounded-xl bg-ocean-900 px-4 py-2 text-sm font-extrabold text-sand-100"
          >
            Rename
          </button>
          <button
            type="button"
            onClick={() => {
              if (typedNameConfirms(explorer.name, 'reset all learning progress for')) {
                onReset()
                flash('Progress reset')
              }
            }}
            className="rounded-xl bg-amber/25 px-3 py-2 text-sm font-bold text-ocean-950"
          >
            Reset progress
          </button>
          <button
            type="button"
            onClick={() => {
              if (typedNameConfirms(explorer.name, 'permanently delete')) {
                onDelete()
              }
            }}
            className="rounded-xl bg-coral/15 px-3 py-2 text-sm font-bold text-coral"
          >
            Delete
          </button>
        </form>
      </div>
    </Card>
  )
}

/** Big changes need the child's name typed, so a stray tap (or a curious child) can't do them. */
function typedNameConfirms(name: string, action: string): boolean {
  const typed = window.prompt(`To ${action} ${name}, type their name below.`)
  if (typed === null) return false
  if (typed.trim().toLowerCase() === name.trim().toLowerCase()) return true
  window.alert('The name didn’t match, so nothing was changed.')
  return false
}

function ProgressSafety({ state, saveFailed }: { state: AppState; saveFailed: boolean }) {
  const { importState } = useApp()
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [now] = useState(() => Date.now())
  const installed = isInstalledApp()
  const hasProgress = state.explorers.some((e) => e.introduced.length > 0)
  const due = backupDue(state.lastBackupAt, hasProgress, now)
  const ago = daysSince(state.lastBackupAt, now)
  const dayCopy = useMemo(() => loadStartOfDayCopy(), [])

  useEffect(() => {
    void isStoragePersisted().then(setPersisted)
  }, [])

  return (
    <Card
      title="Keeping progress safe"
      note={state.cloud ? 'Saved on this tablet and in the cloud' : 'Progress is saved on this tablet only'}
    >
      <ul className="space-y-2 text-sm font-semibold text-ocean-900">
        {saveFailed && (
          <li className="rounded-xl bg-coral/15 px-3 py-2 font-extrabold text-coral">
            This tablet refused the last save (storage may be full). Download a backup now.
          </li>
        )}
        <li>
          {persisted === true ? '✅' : '⚠️'} <b>Protected from automatic clearing:</b>{' '}
          {persisted === true
            ? 'yes, the browser has agreed to keep it.'
            : persisted === false
              ? 'not yet. Opening Atlas Daily from the home screen usually fixes this.'
              : 'this browser can’t say.'}
          {persisted !== true && (
            <button
              type="button"
              onClick={() => void requestPersistentStorage().then((ok) => setPersisted(ok))}
              className="ml-2 rounded-lg bg-sand-100 px-2 py-1 text-xs font-extrabold text-ocean-900"
            >
              Ask again
            </button>
          )}
        </li>
        <li>
          {installed ? '✅' : '⚠️'} <b>Opened from the home screen:</b>{' '}
          {installed
            ? 'yes.'
            : 'no, it’s in a browser tab. Safari can erase a website’s saved progress after 7 days without a visit, so add it to the home screen (steps below).'}
        </li>
        <li>
          {due ? '⚠️' : '✅'} <b>Last backup:</b>{' '}
          {ago === null ? 'never.' : ago === 0 ? 'today.' : `${ago} day${ago === 1 ? '' : 's'} ago.`}{' '}
          {due && 'Download a backup file about once a month and keep it in Files or iCloud.'}
        </li>
      </ul>
      {dayCopy && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ocean-900/10 pt-3">
          <p className="text-xs font-semibold text-ocean-700">
            Made a mistake today? Go back to how progress was when the app opened (
            {new Date(dayCopy.t).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}).
          </p>
          <button
            type="button"
            onClick={() => {
              if (confirm('Replace all explorers on this tablet with the copy from when the app opened?')) {
                importState(dayCopy.state, { undo: true })
              }
            }}
            className="rounded-xl bg-sand-100 px-3 py-2 text-xs font-extrabold text-ocean-900"
          >
            Undo today’s changes
          </button>
        </div>
      )}
    </Card>
  )
}

function ChangePin({ onReset }: { onReset: () => void }) {
  return (
    <Card title="Grown-ups PIN" note="Kept on this tablet only">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ocean-800">
          To change the PIN, clear it here. You’ll choose a new one the next time you open this page.
        </p>
        <button
          type="button"
          onClick={() => {
            if (confirm('Clear the grown-ups PIN? You’ll choose a new one next time.')) onReset()
          }}
          className="rounded-2xl bg-sand-100 px-4 py-2.5 text-sm font-extrabold text-ocean-900"
        >
          Clear PIN
        </button>
      </div>
    </Card>
  )
}

function AudioControls() {
  const [sfx, setSfx] = useState(() => loadSfxPref())

  return (
    <Card title="Sound & reading helpers">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => {
            const next = !sfx
            setSfx(next)
            saveSfxPref(next)
          }}
          className={`rounded-2xl px-4 py-2.5 text-sm font-extrabold transition ${
            sfx ? 'bg-ocean-900 text-sand-100' : 'bg-sand-100 text-ocean-800'
          }`}
        >
          {sfx ? '🔔 Sound effects: ON' : '🔕 Sound effects: OFF'}
        </button>
      </div>
      <p className="mt-2 text-xs font-semibold text-ocean-700">
        Reading questions and answers aloud is set for each child under their settings above.
      </p>
      <p className="mt-1 text-xs font-semibold text-ocean-700">
        {recordedClipKeys().length
          ? `Recorded voice: ${recordedClipKeys().length.toLocaleString()} lines are played in a real voice; anything else uses this tablet’s voice.`
          : 'Voice: this tablet’s built-in voice. A real recorded voice can be added (see “Recorded voice” in the app’s README).'}
      </p>
    </Card>
  )
}

/** What goes into a backup file or transfer code: progress, never the grown-ups PIN. */
function exportable(state: AppState) {
  // Never the PIN, and never the family code (it opens the family's cloud copy).
  const { parentGate: _gate, cloud: _cloud, ...rest } = state
  void _gate
  void _cloud
  return { ...rest, lastBackupAt: Date.now() }
}

function BackupRestore({
  state,
  onImport,
  onBackedUp,
}: {
  state: AppState
  onImport: (raw: unknown) => boolean
  onBackedUp: () => void
}) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [transferCode, setTransferCode] = useState('')
  const [status, setStatus] = useState('')

  function downloadBackup() {
    const blob = new Blob([JSON.stringify(exportable(state), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `atlas-daily-backup-${todayKey()}.json`
    a.click()
    URL.revokeObjectURL(url)
    onBackedUp()
    setStatus('Backup file downloaded! Keep it somewhere safe, like Files or iCloud.')
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    file.text().then((txt) => {
      try {
        const parsed = JSON.parse(txt)
        if (confirm('Replace all explorers on this device with this backup?')) {
          setStatus(onImport(parsed) ? 'Backup restored!' : 'Invalid backup file.')
        }
      } catch {
        setStatus('Could not read that JSON file.')
      }
    })
  }

  function copyCode() {
    try {
      const code = encodeTransfer(exportable(state))
      onBackedUp()
      navigator.clipboard.writeText(code).then(
        () => setStatus('Transfer code copied! Paste it on another tablet.'),
        () => {
          setTransferCode(code)
          setStatus('Copy the code from the box below.')
        },
      )
    } catch {
      setStatus('Could not create transfer code.')
    }
  }

  function restoreFromCode() {
    if (!transferCode.trim()) return
    try {
      const parsed = decodeTransfer(transferCode)
      if (confirm('Replace all explorers on this device with the pasted transfer code?')) {
        if (onImport(parsed)) {
          setTransferCode('')
          setStatus('Progress transferred successfully!')
        } else {
          setStatus('That transfer code is not valid.')
        }
      }
    } catch {
      setStatus('Could not decode that transfer code.')
    }
  }

  return (
    <Card title="Backup & transfer between devices" note={status || 'Keep streaks safe across tablets'}>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={downloadBackup}
          className="rounded-2xl bg-ocean-900 px-4 py-2.5 text-sm font-extrabold text-sand-100"
        >
          ⬇ Download backup (.json)
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="rounded-2xl bg-sand-100 px-4 py-2.5 text-sm font-extrabold text-ocean-900"
        >
          ⬆ Restore from file
        </button>
        <button
          type="button"
          onClick={copyCode}
          className="rounded-2xl bg-amber/30 px-4 py-2.5 text-sm font-extrabold text-ocean-950"
        >
          📋 Copy transfer code
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFile}
          className="hidden"
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={transferCode}
          onChange={(e) => setTransferCode(e.target.value)}
          placeholder="Paste a transfer code from another tablet…"
          className="flex-1 rounded-xl border border-ocean-900/15 bg-sand-100 px-3 py-2 text-xs font-mono text-ocean-950"
        />
        <button
          type="button"
          onClick={restoreFromCode}
          disabled={!transferCode.trim()}
          className="rounded-xl bg-coral px-4 py-2 text-sm font-extrabold text-white disabled:opacity-40"
        >
          Import code
        </button>
      </div>
    </Card>
  )
}

function OfflinePack() {
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')

  async function downloadOfflinePack() {
    if (!('caches' in window)) {
      setProgress('Offline caching is not supported in this browser.')
      return
    }
    setBusy(true)
    setProgress('Preparing offline assets…')
    try {
      const cache = await caches.open(CACHE_NAME)
      const urls = new Set<string>([
        `${BASE}`,
        `${BASE}geo/states-10m.json`,
        `${BASE}geo/canada-provinces.json`,
        `${BASE}geo/countries-50m.json`,
        `${BASE}geo/countries-110m.json`,
        `${BASE}voice/manifest.json`,
      ])
      for (const code of Object.values(ISO2)) {
        urls.add(`${BASE}flags/${code}.svg`)
      }
      try {
        const res = await fetch(`${BASE}voice/manifest.json`)
        if (res.ok) {
          const manifest = (await res.json()) as { clips?: string[] }
          for (const clip of manifest.clips ?? []) {
            urls.add(`${BASE}voice/${clip}.mp3`)
          }
        }
      } catch {
        /* ignore */
      }

      const list = [...urls]
      let done = 0
      const BATCH = 12
      for (let i = 0; i < list.length; i += BATCH) {
        const slice = list.slice(i, i + BATCH)
        await Promise.all(
          slice.map(async (u) => {
            try {
              const r = await fetch(u)
              if (r.ok) await cache.put(u, r)
            } catch {
              /* ignore individual failure */
            } finally {
              done++
            }
          }),
        )
        setProgress(`Cached ${done} of ${list.length} files…`)
      }
      setProgress(`Ready for offline travel! (${done} files cached)`)
    } catch {
      setProgress('Could not finish offline download.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Offline travel pack" note="Great before flights & road trips">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ocean-800">
          Pre-download all maps, flags, and recorded voice clips onto this tablet.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={downloadOfflinePack}
          className="rounded-2xl bg-ocean-900 px-4 py-2.5 text-sm font-extrabold text-sand-100 disabled:opacity-50"
        >
          {busy ? 'Downloading…' : '✈ Download for offline'}
        </button>
      </div>
      {progress && <p className="mt-2 text-xs font-extrabold text-moss">{progress}</p>}
    </Card>
  )
}

function InstallHelp() {
  return (
    <Card title="Put Atlas Daily on a tablet’s home screen" note="Works offline and keeps progress safer">
      <ul className="space-y-1.5 text-sm font-semibold text-ocean-900">
        <li>
          <b>iPad / iPhone (Safari):</b> tap the Share button, then “Add to Home Screen”.
        </li>
        <li>
          <b>Android (Chrome):</b> tap the ⋮ menu, then “Install app” or “Add to Home screen”.
        </li>
        <li>
          <b>Computer (Chrome or Edge):</b> click the install icon at the right end of the address bar.
        </li>
      </ul>
      <p className="mt-2 text-xs font-semibold text-ocean-700">
        Use Backup &amp; Transfer above anytime you want to move progress to another device.
      </p>
    </Card>
  )
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl bg-ocean-900 px-3 py-4 text-center text-sand-100">
      <div className="font-display text-3xl">{value}</div>
      <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-sea-200/90">{label}</div>
      <div className="text-[11px] font-semibold text-sand-200/70">{sub}</div>
    </div>
  )
}

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white/80 p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl text-ocean-950">{title}</h2>
        {note && <span className="text-xs font-bold text-ocean-700">{note}</span>}
      </div>
      {children}
    </section>
  )
}
