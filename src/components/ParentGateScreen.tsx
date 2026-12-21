import { useEffect, useState } from 'react'
import {
  PIN_MAX,
  PIN_MIN,
  afterRightTry,
  afterWrongTry,
  lockedMsLeft,
  makeGate,
  makePuzzle,
  pinMatches,
  validPin,
} from '../lib/parentGate'
import type { ParentGate } from '../lib/storage'

type Props = {
  gate: ParentGate | undefined
  onGateChange: (gate: ParentGate) => void
  onUnlock: () => void
  onBack: () => void
}

type Mode = 'pin' | 'puzzle' | 'newPin'

/**
 * Grown-ups only. With a PIN set, the PIN opens it. Before a PIN exists (or if it
 * is forgotten), a two-digit × two-digit sum comes first, then a new PIN is chosen.
 * Wrong tries lock the screen for longer and longer.
 */
export function ParentGateScreen({ gate, onGateChange, onUnlock, onBack }: Props) {
  const hasPin = Boolean(gate?.pinHash)
  const [mode, setMode] = useState<Mode>(hasPin ? 'pin' : 'puzzle')
  const [puzzle, setPuzzle] = useState(() => makePuzzle())
  const [entry, setEntry] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const lockedMs = lockedMsLeft(gate, now)
  const locked = lockedMs > 0

  useEffect(() => {
    if (!locked) return
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [locked])

  function wrong(text: string) {
    const next = afterWrongTry(gate)
    onGateChange(next)
    setNow(Date.now())
    setEntry('')
    setMessage(lockedMsLeft(next) > 0 ? '' : text)
  }

  async function submitPin() {
    if (locked || busy || !entry) return
    setBusy(true)
    const ok = await pinMatches(gate, entry)
    setBusy(false)
    if (ok && gate) {
      onGateChange(afterRightTry(gate))
      onUnlock()
    } else {
      wrong('That PIN isn’t right.')
    }
  }

  function submitPuzzle() {
    if (locked || !entry) return
    if (Number(entry) === puzzle.answer) {
      if (gate) onGateChange(afterRightTry(gate))
      setEntry('')
      setMessage('')
      setMode('newPin')
    } else {
      setPuzzle(makePuzzle())
      wrong('Not quite. Here’s a new one.')
    }
  }

  async function saveNewPin() {
    if (!validPin(newPin)) {
      setMessage(`Choose ${PIN_MIN} to ${PIN_MAX} digits.`)
      return
    }
    if (newPin !== confirmPin) {
      setMessage('The two PINs don’t match.')
      return
    }
    setBusy(true)
    onGateChange(await makeGate(newPin))
    setBusy(false)
    onUnlock()
  }

  const inputClass =
    'w-full rounded-2xl border-2 border-ocean-900/10 bg-sand-100 px-4 py-3 text-center text-2xl font-bold tracking-[0.3em] outline-none focus:border-sea-300'

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <button type="button" onClick={onBack} className="rounded-xl bg-white/70 px-3 py-2 text-sm font-bold text-ocean-900">
        ← Home
      </button>
      <div className="mt-6 rounded-3xl bg-white/90 p-6 shadow-lg">
        <h1 className="font-display text-2xl text-ocean-950">Grown-ups only</h1>

        {locked ? (
          <p className="mt-3 font-semibold text-coral">
            Too many wrong tries. Try again in {formatWait(lockedMs)}.
          </p>
        ) : mode === 'pin' ? (
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              void submitPin()
            }}
          >
            <p className="text-ocean-800/80">Enter the grown-ups PIN.</p>
            <input
              value={entry}
              onChange={(e) => setEntry(e.target.value.replace(/\D/g, '').slice(0, PIN_MAX))}
              inputMode="numeric"
              type="password"
              autoComplete="off"
              aria-label="Grown-ups PIN"
              className={inputClass}
              autoFocus
            />
            <button
              type="submit"
              disabled={busy || !entry}
              className="w-full rounded-2xl bg-ocean-900 py-3 font-extrabold text-sand-100 disabled:opacity-40"
            >
              Open
            </button>
            <button
              type="button"
              onClick={() => {
                setEntry('')
                setMessage('')
                setPuzzle(makePuzzle())
                setMode('puzzle')
              }}
              className="w-full text-sm font-bold text-ocean-700 underline"
            >
              Forgot the PIN?
            </button>
          </form>
        ) : mode === 'puzzle' ? (
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              submitPuzzle()
            }}
          >
            <p className="text-ocean-800/80">
              {hasPin
                ? 'To choose a new PIN, solve this first.'
                : 'Solve this, then choose a PIN so only grown-ups can open this page.'}
            </p>
            <p className="text-center font-display text-3xl text-ocean-950">
              {puzzle.a} × {puzzle.b} = ?
            </p>
            <input
              value={entry}
              onChange={(e) => setEntry(e.target.value.replace(/\D/g, '').slice(0, 5))}
              inputMode="numeric"
              autoComplete="off"
              aria-label="Answer"
              className={inputClass}
              autoFocus
            />
            <button
              type="submit"
              disabled={!entry}
              className="w-full rounded-2xl bg-ocean-900 py-3 font-extrabold text-sand-100 disabled:opacity-40"
            >
              Check
            </button>
            {hasPin && (
              <button
                type="button"
                onClick={() => {
                  setEntry('')
                  setMessage('')
                  setMode('pin')
                }}
                className="w-full text-sm font-bold text-ocean-700 underline"
              >
                Back to PIN
              </button>
            )}
          </form>
        ) : (
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              void saveNewPin()
            }}
          >
            <p className="text-ocean-800/80">
              Choose a {PIN_MIN}–{PIN_MAX} digit PIN the kids don’t know. It stays on this tablet only.
            </p>
            <input
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, PIN_MAX))}
              inputMode="numeric"
              type="password"
              autoComplete="new-password"
              placeholder="New PIN"
              aria-label="New PIN"
              className={inputClass}
              autoFocus
            />
            <input
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, PIN_MAX))}
              inputMode="numeric"
              type="password"
              autoComplete="new-password"
              placeholder="Same PIN again"
              aria-label="Confirm new PIN"
              className={inputClass}
            />
            <button
              type="submit"
              disabled={busy || !newPin || !confirmPin}
              className="w-full rounded-2xl bg-ocean-900 py-3 font-extrabold text-sand-100 disabled:opacity-40"
            >
              Save PIN and open
            </button>
          </form>
        )}

        {message && !locked && <p className="mt-3 text-sm font-bold text-coral">{message}</p>}
      </div>
    </div>
  )
}

function formatWait(ms: number) {
  const s = Math.ceil(ms / 1000)
  if (s < 60) return `${s} second${s === 1 ? '' : 's'}`
  const m = Math.ceil(s / 60)
  return `${m} minute${m === 1 ? '' : 's'}`
}
