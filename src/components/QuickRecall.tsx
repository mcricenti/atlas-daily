/** Quick recall: find as many well-known places as you can in one minute. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { flagUrl } from '../data/flags'
import { describeTap, mapKindFor, tapFinds, theName, type Tap } from '../lib/mapGames'
import { canSpeak, speakLines, stopSpeech } from '../lib/narrator'
import {
  QUICK_MIN,
  ROUND_SECONDS,
  afterQuick,
  quickAsk,
  quickCamera,
  quickPrompt,
  quickQueue,
  quickReady,
  quickSets,
  quickStep,
  saveQuick,
  type QuickAnswer,
  type QuickResult,
  type QuickSet,
} from '../lib/quickRecall'
import { playCorrect, playFanfare, playWrong } from '../lib/sfx'
import { readAloudOn, type Explorer } from '../lib/storage'
import { Confetti } from './Confetti'
import { GameMap, MapLoading } from './games/GameMap'
import { COLORS, useAtlas } from './games/gameKit'

const RIGHT_MS = 450
const MISS_MS = 2600

type Props = { explorer: Explorer; onUpdate: (e: Explorer) => void; onBack: () => void }

export function QuickRecall({ explorer, onUpdate, onBack }: Props) {
  const [round, setRound] = useState<{ set: QuickSet; n: number } | null>(null)
  const [result, setResult] = useState<{ set: QuickSet; r: QuickResult } | null>(null)

  if (result) {
    const { set, r } = result
    const nextCoinAt = (quickStep(r.best) + 1) * 5
    return (
      <div className="mx-auto max-w-lg px-4 py-8">
        {(r.newBest || r.coins > 0) && <Confetti theme={explorer.confettiTheme} />}
        <div className="rounded-3xl bg-white/90 p-6 text-center shadow-lg sm:p-8">
          <p className="text-sm font-extrabold uppercase tracking-[0.2em] text-coral">Quick recall · {set.title}</p>
          <h1 className="mt-2 font-display text-6xl text-ocean-950">⚡ {r.found}</h1>
          <p className="mt-1 text-lg font-bold text-ocean-800">found in one minute</p>
          <p className="mt-3 text-lg font-extrabold text-coral">
            {r.newBest ? 'New personal best!' : r.best > r.found ? `Your best is ${r.best}` : 'That’s your number to beat!'}
          </p>
          {r.coins > 0 ? (
            <p className="mt-1 font-extrabold text-ocean-950">+{r.coins} 🪙 for getting faster</p>
          ) : (
            nextCoinAt <= 30 && <p className="mt-1 text-sm font-bold text-ocean-700">Find {nextCoinAt} to earn the next coin</p>
          )}
          {r.missed.length > 0 && (
            <div className="mt-5 rounded-2xl bg-sand-100 p-4 text-left">
              <p className="text-sm font-extrabold text-ocean-900">These come back in your next lesson:</p>
              <p className="mt-1 font-semibold text-ocean-800">{r.missed.map((f) => f.name).join(', ')}</p>
            </div>
          )}
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                const again = quickReady(explorer).find((s) => s.id === set.id)
                setResult(null)
                if (again) setRound({ set: again, n: Date.now() })
              }}
              className="rounded-2xl bg-coral py-3.5 text-lg font-extrabold text-white"
            >
              Beat my number
            </button>
            <button type="button" onClick={onBack} className="rounded-2xl bg-ocean-900 py-3.5 text-lg font-extrabold text-sand-100">
              Back home
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (round) {
    return (
      <Round
        key={round.n}
        set={round.set}
        starter={explorer.track === 'starter'}
        readAloud={readAloudOn(explorer)}
        onExit={() => setRound(null)}
        onDone={(answers) => {
          const r = saveQuick(explorer, round.set, answers)
          onUpdate(r.explorer)
          setRound(null)
          setResult({ set: round.set, r })
          playFanfare()
        }}
      />
    )
  }

  const sets = quickSets(explorer)
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <button type="button" onClick={onBack} className="rounded-xl bg-white/70 px-3 py-2 text-sm font-bold text-ocean-900">
        ← Home
      </button>
      <header className="mt-6">
        <p className="text-sm font-extrabold uppercase tracking-[0.2em] text-coral">Quick recall</p>
        <h1 className="mt-1 font-display text-3xl text-ocean-950 sm:text-4xl">One minute. How many can you find?</h1>
        <p className="mt-2 font-semibold text-ocean-800">
          Only places you know well. The clock stops while you see an answer.
        </p>
      </header>
      <div className="mt-6 grid gap-3">
        {sets.length === 0 && (
          <p className="rounded-2xl bg-white/80 p-5 font-bold text-ocean-900">
            Places show up here once they are Strong in your daily lessons.
          </p>
        )}
        {sets.map((s) => {
          const ok = s.facts.length >= QUICK_MIN
          return (
            <button
              key={s.id}
              type="button"
              disabled={!ok}
              onClick={() => setRound({ set: s, n: Date.now() })}
              className={`flex items-center gap-4 rounded-2xl px-5 py-4 text-left transition ${
                ok ? 'bg-white/90 shadow-sm hover:bg-white' : 'bg-white/40 opacity-70'
              }`}
            >
              <span className="text-4xl" aria-hidden>
                {s.icon}
              </span>
              <span className="flex-1">
                <span className="block font-display text-xl text-ocean-950">{s.title}</span>
                <span className="text-sm font-bold text-ocean-700">
                  {ok
                    ? `${s.facts.length} places${s.best !== undefined ? ` · best ${s.best}` : ''}`
                    : `Opens at ${QUICK_MIN} Strong places (${s.facts.length}/${QUICK_MIN})`}
                </span>
              </span>
              {ok && <span className="text-lg font-extrabold text-coral">Go ⚡</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

type Shown = { ok: boolean; text: string }

function Round({
  set,
  starter,
  readAloud,
  onExit,
  onDone,
}: {
  set: QuickSet
  starter: boolean
  readAloud: boolean
  onExit: () => void
  onDone: (answers: QuickAnswer[]) => void
}) {
  const [queue, setQueue] = useState(() => quickQueue(set.facts))
  const [answers, setAnswers] = useState<QuickAnswer[]>([])
  const [shown, setShown] = useState<Shown | null>(null)
  const [wrongTap, setWrongTap] = useState<[number, number] | null>(null)
  const [left, setLeft] = useState(ROUND_SECONDS * 1000)
  const atlas = useAtlas(mapKindFor(set.facts[0]), 0)
  const camera = useMemo(() => (atlas ? quickCamera(atlas, set) : null), [atlas, set])
  const doneRef = useRef(onDone)
  useEffect(() => {
    doneRef.current = onDone
  })

  const fact = queue[0]
  // Each time a place comes round, it is asked about in another way.
  const turn = answers.filter((a) => a.fact.id === fact.id).length
  // Six divides evenly by one, two or three kinds of question, so none is favored.
  const [offset] = useState(() => new Map(set.facts.map((f) => [f.id, Math.floor(Math.random() * 6)])))
  const ask = quickAsk(fact, starter, turn + (offset.get(fact.id) ?? 0))
  const prompt = quickPrompt(ask)
  const found = answers.filter((a) => a.ok).length

  // The clock runs only while a question is open and the map is there.
  const running = Boolean(atlas) && !shown && left > 0
  useEffect(() => {
    if (!running) return
    let last = Date.now()
    const t = window.setInterval(() => {
      const now = Date.now()
      // A tablet put to sleep doesn't use up the minute.
      const passed = Math.min(1000, now - last)
      last = now
      setLeft((l) => Math.max(0, l - passed))
    }, 100)
    return () => window.clearInterval(t)
  }, [running])

  const over = left <= 0 && !shown
  useEffect(() => {
    if (over) doneRef.current(answers)
    // Runs once, when the minute is up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])

  const ready = Boolean(atlas)
  useEffect(() => {
    if (!readAloud || !canSpeak() || !ready || shown) return
    return speakLines([prompt])
  }, [prompt, fact, turn, readAloud, ready, shown])
  useEffect(() => () => stopSpeech(), [])

  useEffect(() => {
    if (!shown) return
    const t = window.setTimeout(
      () => {
        setQueue((q) => afterQuick(q, shown.ok))
        setWrongTap(null)
        setShown(null)
      },
      shown.ok ? RIGHT_MS : MISS_MS,
    )
    return () => window.clearTimeout(t)
  }, [shown])

  function settle(ok: boolean, text: string) {
    setAnswers((a) => [...a, { fact, ok }])
    setShown({ ok, text })
    if (ok) playCorrect()
    else playWrong()
  }

  function onTap(tap: Tap) {
    if (!atlas || shown || over) return
    if (tapFinds(atlas, fact, tap)) {
      settle(true, 'Yes!')
      return
    }
    const what = describeTap(atlas, fact, tap)
    setWrongTap(tap.p)
    settle(false, `${what ? `That’s ${what}. ` : ''}Here’s ${theName(fact)}.`)
  }

  const seconds = Math.ceil(left / 1000)
  return (
    <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4">
      <div className="mb-3 flex items-center gap-3">
        <button type="button" onClick={onExit} className="rounded-xl bg-white/70 px-3 py-2 text-sm font-bold text-ocean-900">
          Stop
        </button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-white/70">
          <div
            className={`h-full rounded-full ${seconds <= 10 ? 'bg-coral' : 'bg-sea-300'}`}
            style={{ width: `${(left / (ROUND_SECONDS * 1000)) * 100}%` }}
          />
        </div>
        <span className="w-10 text-right font-display text-xl tabular-nums text-ocean-950">{seconds}</span>
        <span className="rounded-full bg-white/90 px-3 py-1 text-lg font-extrabold text-ocean-950">⚡ {found}</span>
      </div>

      <div
        className="mb-3 flex min-h-24 items-center justify-center gap-4 rounded-3xl bg-white/90 px-5 py-3 text-center shadow-sm"
        aria-live="polite"
      >
        {shown && !shown.ok ? (
          <p className="text-xl font-extrabold text-coral sm:text-2xl">{shown.text}</p>
        ) : (
          <>
            {ask.kind === 'flag' && (
              <img
                src={flagUrl(fact.id) ?? ''}
                alt="A country's flag"
                className="h-16 w-auto rounded border border-ocean-900/15 shadow-sm"
              />
            )}
            <h1 className="font-display text-2xl text-ocean-950 sm:text-4xl">{prompt}</h1>
          </>
        )}
      </div>

      {atlas && camera ? (
        <GameMap
          atlas={atlas}
          camera={camera}
          onTap={shown ? undefined : onTap}
          highlights={shown ? [{ fact, color: shown.ok ? COLORS.right : COLORS.target, pulse: !shown.ok }] : []}
          wrongTap={wrongTap}
        />
      ) : (
        <MapLoading />
      )}
      <button
        type="button"
        disabled={Boolean(shown) || !atlas}
        onClick={() => settle(false, `Here’s ${theName(fact)}.`)}
        className="mt-3 w-full rounded-2xl bg-white/80 py-3 text-lg font-extrabold text-ocean-900 disabled:opacity-50"
      >
        🤔 Show me
      </button>
    </div>
  )
}
