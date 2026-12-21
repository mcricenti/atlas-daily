import { useState } from 'react'
import { useApp } from '../state/AppContext'
import {
  CloudError,
  cloudErrorText,
  formatFamilyCode,
  matchingNames,
  type CloudItem,
} from '../lib/cloudSync'

/** Grown-ups card: link this tablet to the family's cloud copy. */
export function CloudSaving() {
  const { state, cloud, startFamily, lookUpFamily, joinFamily, leaveFamily, deleteCloudCopy, syncNow } = useApp()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [showJoin, setShowJoin] = useState(false)
  const [found, setFound] = useState<{ code: string; items: CloudItem[] } | null>(null)
  const [showCode, setShowCode] = useState(false)
  const link = state.cloud

  async function attempt(work: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try {
      await work()
    } catch (e) {
      setMessage(cloudErrorText(e instanceof CloudError ? e.kind : 'server'))
    } finally {
      setBusy(false)
    }
  }

  const status = !link
    ? null
    : cloud.phase === 'syncing'
      ? '🔄 Saving to the cloud…'
      : cloud.phase === 'error' || link.lastError
        ? `⚠️ ${cloudErrorText(cloud.error ?? link.lastError)}`
        : link.lastSyncAt
          ? `✅ Saved to the cloud ${new Date(link.lastSyncAt).toLocaleString(undefined, {
              weekday: 'short',
              hour: 'numeric',
              minute: '2-digit',
            })}`
          : '🔄 Waiting to save…'

  return (
    <section className="rounded-3xl bg-white/80 p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl text-ocean-950">Cloud saving</h2>
        <p className="text-xs font-bold text-ocean-700">
          {link ? 'On: progress follows each child to any linked tablet' : 'Off: progress is on this tablet only'}
        </p>
      </div>

      {link ? (
        <div className="space-y-3 text-sm font-semibold text-ocean-900">
          <p>{status}</p>
          <div className="rounded-2xl bg-sand-100 p-3">
            <p className="text-xs font-bold text-ocean-700">
              Family code. Type it on another tablet (Grown-ups → Cloud saving → Join) to link it. Anyone with this
              code can see and change your children’s progress, so keep it private.
            </p>
            <p className="mt-2 font-mono text-lg font-extrabold tracking-wider text-ocean-950">
              {showCode ? formatFamilyCode(link.code) : '••••-••••-••••-••••'}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                className="rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-ocean-900"
              >
                {showCode ? 'Hide code' : 'Show code'}
              </button>
              {showCode && (
                <button
                  type="button"
                  onClick={() =>
                    void navigator.clipboard
                      ?.writeText(formatFamilyCode(link.code))
                      .then(() => setMessage('Code copied.'))
                      .catch(() => setMessage('Couldn’t copy; write the code down instead.'))
                  }
                  className="rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-ocean-900"
                >
                  Copy code
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={cloud.phase === 'syncing'}
              onClick={syncNow}
              className="rounded-xl bg-ocean-900 px-4 py-2 text-sm font-extrabold text-sand-100 disabled:opacity-50"
            >
              Save now
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm('Stop cloud saving on this tablet? Progress stays here and in the cloud.')) leaveFamily()
              }}
              className="rounded-xl bg-sand-100 px-3 py-2 text-sm font-bold text-ocean-900"
            >
              Unlink this tablet
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const typed = window.prompt(
                  'This deletes the cloud copy for every tablet in the family (each tablet keeps its own progress). Type DELETE to go ahead.',
                )
                if (typed?.trim().toUpperCase() === 'DELETE') void attempt(deleteCloudCopy)
              }}
              className="rounded-xl bg-coral/15 px-3 py-2 text-sm font-bold text-coral disabled:opacity-50"
            >
              Delete cloud copy
            </button>
          </div>
        </div>
      ) : found ? (
        <JoinChoice
          names={matchingNames(state, found.items)}
          familyNames={found.items.filter((i) => !i.deleted).map((i) => (i.data as { name?: string } | null)?.name ?? '')}
          hasLocal={state.explorers.length > 0}
          busy={busy}
          onCancel={() => setFound(null)}
          onJoin={(mode) =>
            void attempt(async () => {
              await joinFamily(found.code, mode)
              setFound(null)
              setShowJoin(false)
            })
          }
        />
      ) : (
        <div className="space-y-3 text-sm font-semibold text-ocean-900">
          <p>
            Save each child’s progress online, so it follows them to any tablet and can’t be lost if Safari clears
            this website’s storage. Progress is still kept on the tablet, so lessons work offline.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void attempt(startFamily)}
              className="rounded-xl bg-coral px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
            >
              Turn on cloud saving
            </button>
            <button
              type="button"
              onClick={() => setShowJoin((v) => !v)}
              className="rounded-xl bg-sand-100 px-4 py-2 text-sm font-extrabold text-ocean-900"
            >
              Join with a family code
            </button>
          </div>
          {showJoin && (
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void attempt(async () => {
                  const items = await lookUpFamily(joinCode)
                  setFound({ code: joinCode, items })
                })
              }}
            >
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="ABCD-EFGH-JKMN-PQRS"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 rounded-xl border border-ocean-900/15 bg-sand-100 px-3 py-2 font-mono text-sm font-bold uppercase text-ocean-950"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-ocean-900 px-4 py-2 text-sm font-extrabold text-sand-100 disabled:opacity-50"
              >
                Find family
              </button>
            </form>
          )}
        </div>
      )}
      {message && <p className="mt-3 text-sm font-bold text-coral">{message}</p>}
    </section>
  )
}

function JoinChoice({
  names,
  familyNames,
  hasLocal,
  busy,
  onCancel,
  onJoin,
}: {
  names: string[]
  familyNames: string[]
  hasLocal: boolean
  busy: boolean
  onCancel: () => void
  onJoin: (mode: 'combine' | 'replace') => void
}) {
  const family = familyNames.filter(Boolean)
  return (
    <div className="space-y-3 text-sm font-semibold text-ocean-900">
      <p>
        Found your family{family.length ? `: ${family.join(', ')}` : ' (no explorers saved yet)'}.
      </p>
      {hasLocal ? (
        <>
          <p>
            {names.length
              ? `${names.join(' and ')} also ${names.length === 1 ? 'has' : 'have'} progress on this tablet. `
              : ''}
            Choose what happens to this tablet’s explorers:
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={busy}
              onClick={() => onJoin('combine')}
              className="rounded-xl bg-coral px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
            >
              Keep and combine (recommended)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (confirm('Remove this tablet’s explorers and use only the family’s? Download a backup first if unsure.')) {
                  onJoin('replace')
                }
              }}
              className="rounded-xl bg-sand-100 px-4 py-2 text-sm font-extrabold text-ocean-900 disabled:opacity-50"
            >
              Use only the family’s
            </button>
          </div>
          <p className="text-xs text-ocean-700">
            Combine merges explorers with the same name, keeping everything learned on both tablets. Others are
            added to the family.
          </p>
        </>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => onJoin('combine')}
          className="rounded-xl bg-coral px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
        >
          Link this tablet
        </button>
      )}
      <button type="button" onClick={onCancel} className="block text-xs font-bold text-ocean-700 underline">
        Cancel
      </button>
    </div>
  )
}
