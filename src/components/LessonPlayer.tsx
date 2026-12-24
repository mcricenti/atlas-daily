import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { getUnit, type GeoFact } from '../data/curriculum'
import { isUsFact } from '../lib/geoData'
import { applyGameResults, shuffle, type Deck } from '../lib/mapGames'
import { QuizRound } from './games/QuizRound'
import {
  ensureCard,
  logAnswer,
  readAloudOn,
  recordSessionComplete,
  trophyFor,
  unitReadyForPlacement,
  type Explorer,
} from '../lib/storage'
import {
  buildBossSession,
  buildDailySession,
  buildTrickySession,
  buildUnitDrillSession,
  makeRetry,
  sessionMeta,
  tierFor,
  type LessonStep,
  type QuestionKind,
} from '../lib/session'
import { answerFirstMode, type HowAnswered } from '../lib/answerFirst'
import { noteAsked } from '../lib/fresh'
import { stopSpeech } from '../lib/narrator'
import { loadGlobe } from '../lib/globe'
import { loadPhoto, photoFor, preloadPhotos } from '../lib/placePhoto'
import { playFanfare } from '../lib/sfx'
import { answerCard, type Grade } from '../lib/srs'
import { Confetti } from './Confetti'
import { PhotoPanel } from './PhotoPanel'
import { PlaceTour } from './PlaceTour'
import { QuestionView } from './QuestionView'
import { TrophyIcon } from './Trophy'

const MAX_RETRIES = 5
const BONUS_SIZE = 3

function bonusFacts(steps: LessonStep[], explorer: Explorer): GeoFact[] {
  const seen = new Map<string, GeoFact>()
  for (const s of steps) {
    if (explorer.introduced.includes(s.fact.id)) seen.set(s.fact.id, s.fact)
  }
  return shuffle([...seen.values()]).slice(0, BONUS_SIZE)
}

export type LessonMode = 'daily' | 'boss' | 'tricky' | 'unit'

type Props = {
  explorer: Explorer
  onUpdate: (explorer: Explorer) => void
  onExit: () => void
  onStartPlacement?: (unitId: string) => void
  mode?: LessonMode
  drillUnitId?: string
}

/** Copy enough of an explorer that changing it won't touch the saved one. */
function cloneExplorer(e: Explorer): Explorer {
  return { ...e, cards: { ...e.cards }, introduced: [...e.introduced] }
}

export function LessonPlayer({
  explorer,
  onUpdate,
  onExit,
  onStartPlacement,
  mode = 'daily',
  drillUnitId,
}: Props) {
  const boss = mode === 'boss'
  const isDrill = mode === 'tricky' || mode === 'unit'
  const [steps, setSteps] = useState<LessonStep[]>(() => {
    if (mode === 'boss') return buildBossSession(explorer)
    if (mode === 'tricky') return buildTrickySession(explorer)
    if (mode === 'unit' && drillUnitId) return buildUnitDrillSession(explorer, drillUnitId)
    return buildDailySession(explorer)
  })
  const meta = sessionMeta(explorer)
  const [index, setIndex] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [answered, setAnswered] = useState(0)
  const [earlier, setEarlier] = useState(0)
  const [retried] = useState(() => new Set<string>())
  const [done, setDone] = useState(false)
  const [working, setWorking] = useState(explorer)
  const [tourDone, setTourDone] = useState(false)
  const [bonus, setBonus] = useState<{
    deck: Deck
    next: Explorer
    correct: number
    total: number
  } | null>(null)
  const stepStartRef = useRef<number>(0)

  // Read-aloud is a per-child setting, saved with the explorer.
  const readAloud = readAloudOn(working)
  const step = steps[index]
  const progress = steps.length ? ((index + (done ? 1 : 0)) / steps.length) * 100 : 0

  useEffect(() => {
    stepStartRef.current = Date.now()
  }, [index])

  // Get the globe and the photos for today's new places while the first questions are up.
  useEffect(() => {
    const fresh = steps.filter((s) => s.kind === 'teach').map((s) => s.fact)
    if (fresh.length) loadGlobe(isUsFact(fresh[0])).catch(() => undefined)
    void preloadPhotos(fresh.map((f) => f.id))
    // Only for the lesson as it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    return () => stopSpeech()
  }, [])

  function markIntroduced(next: Explorer, factId: string) {
    if (!next.introduced.includes(factId)) {
      next.introduced = [...next.introduced, factId]
      const card = ensureCard(next, factId)
      card.introducedAt = Date.now()
    }
  }

  function finish(next: Explorer, correct: number, total: number) {
    let finished: Explorer
    if (isDrill) {
      finished = { ...next, trailCoins: next.trailCoins + 3 }
    } else {
      finished = recordSessionComplete(next)
      if (boss) {
        const trophy = trophyFor(correct, total)
        finished = {
          ...finished,
          bosses: [...(finished.bosses ?? []), { t: Date.now(), correct, total }],
          trailCoins:
            finished.trailCoins +
            (trophy === 'gold' ? 20 : trophy === 'silver' ? 12 : trophy === 'bronze' ? 6 : 0),
        }
      }
    }
    setWorking(finished)
    onUpdate(finished)
    setDone(true)
    playFanfare()
  }

  function advance(next: Explorer, correct = correctCount, total = answered) {
    if (index + 1 < steps.length) {
      setIndex((i) => i + 1)
      return
    }
    // Daily lessons end with a quick 3-question "Find it!" map bonus.
    const facts = mode === 'daily' ? bonusFacts(steps, next) : []
    if (facts.length > 0) {
      setBonus({
        deck: { id: 'bonus', title: 'Map bonus', facts, total: facts.length, unlocked: true },
        next,
        correct,
        total,
      })
      return
    }
    finish(next, correct, total)
  }

  function onAnswer(correct: boolean, how: HowAnswered) {
    const next = cloneExplorer(working)
    // Drills can show places that haven't had their tour yet; those answers are
    // only logged, so a drill never counts as learning a new place.
    const toured = next.introduced.includes(step.fact.id)
    if (!isDrill || toured) {
      markIntroduced(next, step.fact.id)
      const card = ensureCard(next, step.fact.id)
      const elapsed = stepStartRef.current ? Date.now() - stepStartRef.current : 99999
      const fastEasy =
        correct && !step.retry && !boss && tierFor(card) >= 2 && elapsed < 5000
      // Picked from the choices after "I'm not sure": right, but not remembered yet.
      const grade: Grade = !correct ? 0 : step.retry || how === 'unsure' ? 1 : fastEasy ? 3 : 2
      // Only a due place's first answer of the day moves its schedule; extra
      // practice is logged but can't farm "Mastered". Misses always count.
      next.cards[step.fact.id] = noteAsked(answerCard({ ...card }, grade), step.kind)
    }
    next.totalAnswered += 1
    if (correct) next.totalCorrect += 1
    next.log = logAnswer(next, {
      t: Date.now(),
      f: step.fact.id,
      ok: correct,
      q: step.kind,
    })
    setWorking(next)
    onUpdate(next)
    setAnswered((n) => n + 1)
    if (correct) setCorrectCount((n) => n + 1)
    if (step.fromEarlierUnit) setEarlier((n) => n + 1)

    // A missed place comes back a few questions later, in an easier form.
    if (!correct && !boss && !step.retry && !retried.has(step.fact.id) && retried.size < MAX_RETRIES) {
      retried.add(step.fact.id)
      const retry = makeRetry(step.fact, step.kind as QuestionKind)
      setSteps((s) => {
        const at = Math.min(index + 4, s.length)
        return [...s.slice(0, at), retry, ...s.slice(at)]
      })
    }
  }

  function onNext() {
    advance(working, correctCount, answered)
  }

  function onTeachContinue() {
    const next = cloneExplorer(working)
    markIntroduced(next, step.fact.id)
    setWorking(next)
    onUpdate(next)
    setTourDone(false)
    advance(next)
  }

  if (bonus && !done) {
    return (
      <QuizRound
        mode="find"
        deck={bonus.deck}
        facts={bonus.deck.facts}
        player="🗺️ Map bonus"
        exitLabel="Skip"
        onExit={() => finish(bonus.next, bonus.correct, bonus.total)}
        onFinish={(results) =>
          finish(applyGameResults(bonus.next, results, 'bonus'), bonus.correct, bonus.total)
        }
      />
    )
  }

  if (!step && !done) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl bg-white/80 p-8 text-center shadow-sm">
        <h2 className="font-display text-2xl text-ocean-900">All caught up!</h2>
        <p className="mt-2 text-ocean-800/80">
          {mode === 'tricky'
            ? 'No tricky places left right now — awesome memory!'
            : 'Nothing is due right now. Come back tomorrow for fresh practice.'}
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-6 rounded-2xl bg-ocean-900 px-5 py-3 font-bold text-sand-100"
        >
          Back home
        </button>
      </div>
    )
  }

  if (done) {
    const accuracy = answered ? Math.round((correctCount / answered) * 100) : 100
    const needsPlacement = mode === 'daily' && unitReadyForPlacement(working)
    const trophy = boss ? trophyFor(correctCount, answered) : null
    const drillUnit = drillUnitId ? getUnit(drillUnitId) : null
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-lg rounded-3xl bg-white/90 p-8 text-center shadow-lg"
      >
        {(!boss || trophy) && <Confetti theme={working.confettiTheme} />}
        <motion.div
          className="mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-amber/25"
          initial={{ scale: 0, rotate: -40 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 200, damping: 10, delay: 0.15 }}
          aria-hidden
        >
          {boss ? (
            <TrophyIcon kind={trophy} size={60} />
          ) : (
            <svg width="50" height="50" viewBox="0 0 24 24">
              <path
                d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7-6.3-3.4-6.3 3.4 1.3-7L1.8 9.2l7.1-.9z"
                fill="#ffd23f"
                stroke="#06262f"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </motion.div>
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-coral">
          {boss
            ? 'Weekly challenge complete'
            : mode === 'tricky'
              ? 'Tricky places drill complete'
              : mode === 'unit'
                ? `${drillUnit?.title ?? 'Unit'} drill complete`
                : 'Trail complete'}
        </p>
        <h2 className="mt-2 font-display text-3xl text-ocean-900">
          {boss
            ? trophy
              ? `${trophy[0].toUpperCase()}${trophy.slice(1)} trophy, ${explorer.name}!`
              : `Good effort, ${explorer.name}!`
            : `Great exploring, ${explorer.name}!`}
        </h2>
        <p className="mt-3 text-ocean-800/80">
          {boss
            ? trophy
              ? 'Your trophy is in your Atlas. The next challenge opens in a week.'
              : 'Keep doing your daily lessons and try again next week.'
            : isDrill
              ? 'Nice focused practice! You earned +3 Trail Coins.'
              : `That’s today’s ~${meta.minutes} minutes done. Come back tomorrow to keep these places in your memory.`}
        </p>
        <div className="mt-6 grid grid-cols-3 gap-3">
          <Stat label="Answered" value={String(answered)} />
          <Stat label="Correct" value={`${accuracy}%`} />
          {boss || isDrill ? (
            <Stat label="Score" value={`${correctCount}/${answered}`} />
          ) : (
            <Stat label="Old favorites" value={String(earlier)} />
          )}
        </div>
        {!boss && <Postcards facts={[...steps].sort((a, b) => Number(b.kind === 'teach') - Number(a.kind === 'teach')).map((s) => s.fact)} />}
        {needsPlacement && onStartPlacement ? (
          <>
            <p className="mt-6 text-sm font-semibold text-ocean-800">
              This section is ready — place each spot on the map to unlock the next trail stop!
            </p>
            <button
              type="button"
              onClick={() => onStartPlacement(working.currentUnitId)}
              className="mt-4 w-full rounded-2xl bg-coral px-5 py-3.5 text-lg font-extrabold text-white shadow-md transition hover:brightness-105"
            >
              Place on the map
            </button>
            <button
              type="button"
              onClick={onExit}
              className="mt-3 w-full rounded-2xl bg-ocean-900/10 px-5 py-3 text-sm font-bold text-ocean-900"
            >
              Later
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onExit}
            className="mt-8 w-full rounded-2xl bg-coral px-5 py-3.5 text-lg font-extrabold text-white shadow-md transition hover:brightness-105"
          >
            Back home
          </button>
        )}
      </motion.div>
    )
  }

  const wide =
    step.kind === 'teach' ||
    step.kind === 'map' ||
    step.kind === 'blankmap' ||
    step.kind === 'pin'

  return (
    <div className={`mx-auto ${wide ? 'max-w-5xl' : 'max-w-2xl'}`}>
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onExit}
          className="rounded-xl bg-white/70 px-3 py-2 text-sm font-bold text-ocean-900"
        >
          Exit
        </button>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-ocean-900/10">
          <motion.div
            className={`h-full rounded-full bg-gradient-to-r ${
              boss ? 'from-amber to-coral' : 'from-sea-300 to-amber'
            }`}
            animate={{ width: `${progress}%` }}
          />
        </div>
        {step.kind !== 'teach' && (
          <button
            type="button"
            onClick={() => {
              const next = { ...working, readAloud: !readAloud }
              setWorking(next)
              onUpdate(next)
              if (readAloud) stopSpeech()
            }}
            title={
              readAloud
                ? `Reading questions and answers aloud for ${working.name}`
                : `Read-aloud is off for ${working.name}`
            }
            className={`rounded-xl px-2.5 py-1.5 text-xs font-extrabold transition ${
              readAloud
                ? 'bg-ocean-900 text-sand-100'
                : 'bg-white/70 text-ocean-800'
            }`}
          >
            {readAloud ? '🔊 Auto' : '🔈 Read'}
          </button>
        )}
        <span className="text-sm font-bold text-ocean-900">
          {index + 1}/{steps.length}
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step.id}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.25 }}
          className="rounded-3xl border border-ocean-900/8 bg-white/85 p-5 shadow-lg backdrop-blur sm:p-8"
        >
          {step.kind === 'teach' ? (
            <>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-ocean-700">
                {step.phaseLabel}
              </p>
              <h2 className="mt-2 font-display text-2xl text-ocean-950 sm:text-3xl">
                {step.fact.name}
              </h2>
              <div className="mt-4 space-y-4">
                <PlaceTour
                  key={step.id}
                  fact={step.fact}
                  onFinished={() => setTourDone(true)}
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    onTeachContinue()
                  }}
                  className={`w-full rounded-2xl py-3.5 font-extrabold transition ${
                    tourDone
                      ? 'animate-pop bg-[#0b3d4a] text-lg text-[#f3efe6] shadow-md'
                      : 'bg-[#0b3d4a]/10 text-base text-[#0b3d4a]'
                  }`}
                  style={{ touchAction: 'manipulation' }}
                >
                  {tourDone ? 'Got it — let’s practice!' : 'Skip the tour'}
                </button>
              </div>
            </>
          ) : (
            <QuestionView
              key={step.id}
              step={step}
              onAnswer={onAnswer}
              onNext={onNext}
              cheerIndex={index}
              readAloud={readAloud}
              mapThemeId={working.mapTheme}
              answerFirst={answerFirstMode(working.track)}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

const POSTCARDS = 4

/** Photos of a few places from this lesson, for the end screen. */
function Postcards({ facts }: { facts: GeoFact[] }) {
  const [ready, setReady] = useState<GeoFact[]>([])
  useEffect(() => {
    let live = true
    const places = [...new Map(facts.map((f) => [f.id, f])).values()]
    void (async () => {
      // New places come first: their photos are already on the tablet.
      const found: GeoFact[] = []
      for (const f of places) {
        if (found.length >= POSTCARDS || !live) break
        if (await loadPhoto(f.id)) found.push(f)
        if (live) setReady([...found])
      }
    })()
    return () => {
      live = false
    }
    // The end screen shows one finished lesson; its places don't change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!ready.length) return null
  return (
    <div className="mt-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-ocean-700">Postcards from today</p>
      <div className={`mt-3 grid gap-3 ${ready.length === 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
        {ready.map((f) => (
          <figure key={f.id} className="overflow-hidden rounded-2xl bg-white shadow-md">
            <div className="relative aspect-[4/3]">
              <PhotoPanel photo={photoFor(f.id)!} drift={false} />
            </div>
            <figcaption className="px-2 py-1.5 text-sm font-extrabold text-ocean-950">{f.name}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-sand-100 px-3 py-4">
      <div className="font-display text-2xl text-ocean-900">{value}</div>
      <div className="mt-1 text-xs font-bold uppercase tracking-wide text-ocean-700">
        {label}
      </div>
    </div>
  )
}
