/**
 * Plays one short Explorer-track lesson: teaching cards for new items, then
 * questions, with spaced review, retries of misses and read-aloud like the
 * daily lessons.
 */
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { getFact } from '../data/curriculum'
import { flagUrl } from '../data/flags'
import { getTrack, type TrackId } from '../data/tracks'
import { SIM_FOR_CARD } from '../data/tracks/sims'
import { answerFirstMode, needsChoices, openPrompt, type AnswerFirstMode, type HowAnswered } from '../lib/answerFirst'
import { checkTyped } from '../lib/answers'
import { noteAsked } from '../lib/fresh'
import { canSpeak, loadVoicePref, pronounce, speakLines, spokenChoices, stopSpeech } from '../lib/narrator'
import { playCorrect, playFanfare, playWrong } from '../lib/sfx'
import { answerCard, type Grade } from '../lib/srs'
import { ensureCard, logAnswer, readAloudOn, type Explorer } from '../lib/storage'
import { askedKey, buildTrackSession, trackRetry, type TrackStep } from '../lib/tracks'
import { loadPhoto, type PlacePhoto } from '../lib/placePhoto'
import { AnswerFirst, FirstTryNote, justShown, type FirstTry } from './AnswerFirst'
import { Confetti } from './Confetti'
import { LandmarkStage } from './LandmarkStage'
import { PhotoPanel } from './PhotoPanel'
import { HearButton, Mark, Tap } from './QuestionView'
import { TrackVisual } from './TrackVisual'
import { SimCard } from './sims/SimCard'

const MAX_RETRIES = 3
const CHEERS = ['Yes!', 'You got it!', 'Nice work!', 'Exactly right!', 'Great thinking!']

type Props = {
  explorer: Explorer
  track: TrackId
  onUpdate: (explorer: Explorer) => void
  onExit: () => void
}

function cloneExplorer(e: Explorer): Explorer {
  return { ...e, cards: { ...e.cards } }
}

export function TrackPlayer({ explorer, track, onUpdate, onExit }: Props) {
  const info = getTrack(track)
  const [steps, setSteps] = useState<TrackStep[]>(() => buildTrackSession(explorer, track))
  const [index, setIndex] = useState(0)
  const [working, setWorking] = useState(explorer)
  const [correct, setCorrect] = useState(0)
  const [answered, setAnswered] = useState(0)
  const [retried] = useState(() => new Set<string>())
  const [done, setDone] = useState(false)
  const startRef = useRef(0)
  const step = steps[index]
  const readAloud = readAloudOn(working)

  useEffect(() => {
    startRef.current = Date.now()
  }, [index])
  useEffect(() => () => stopSpeech(), [])

  function markMet(next: Explorer, id: string) {
    const card = ensureCard(next, id)
    if (!card.introducedAt) next.cards[id] = { ...card, introducedAt: Date.now() }
  }

  function advance(next: Explorer) {
    if (index + 1 < steps.length) {
      setIndex((i) => i + 1)
      return
    }
    const finished = { ...next, trailCoins: next.trailCoins + 3 }
    setWorking(finished)
    onUpdate(finished)
    setDone(true)
    playFanfare()
  }

  function onTeachDone() {
    const next = cloneExplorer(working)
    // A card is met once all its small steps are done, so leaving halfway teaches it again.
    if (!step.more) markMet(next, step.item.id)
    setWorking(next)
    onUpdate(next)
    advance(next)
  }

  function onAnswer(ok: boolean, how: HowAnswered) {
    const next = cloneExplorer(working)
    if (!step.more) markMet(next, step.item.id)
    const card = ensureCard(next, step.item.id)
    const elapsed = startRef.current ? Date.now() - startRef.current : 99999
    const fast = ok && !step.retry && step.tier >= 2 && elapsed < 5000
    // Picked from the choices after "I'm not sure": right, but not remembered yet.
    const grade: Grade = !ok ? 0 : step.retry || how === 'unsure' ? 1 : fast ? 3 : 2
    // Same rule as places: only a due card's first answer of the day moves it.
    next.cards[step.item.id] = noteAsked(answerCard({ ...card }, grade), askedKey(step.question!))
    next.totalAnswered += 1
    if (ok) next.totalCorrect += 1
    next.log = logAnswer(next, { t: Date.now(), f: step.item.id, ok, q: `track:${track}` })
    setWorking(next)
    onUpdate(next)
    setAnswered((n) => n + 1)
    if (ok) setCorrect((n) => n + 1)

    if (!ok && !step.retry && !retried.has(step.item.id) && retried.size < MAX_RETRIES) {
      retried.add(step.item.id)
      const retry = trackRetry(step.item, next, step)
      setSteps((s) => {
        const at = Math.min(index + 3, s.length)
        return [...s.slice(0, at), retry, ...s.slice(at)]
      })
    }
  }

  if (!steps.length) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl bg-white/80 p-8 text-center shadow-sm">
        <div className="text-5xl">{info.icon}</div>
        <h2 className="mt-2 font-display text-2xl text-ocean-900">All caught up!</h2>
        <p className="mt-2 text-ocean-800/80">
          Nothing new or due in {info.title} right now. Come back tomorrow, or keep going with your daily lesson.
        </p>
        <button type="button" onClick={onExit} className="mt-6 rounded-2xl bg-ocean-900 px-5 py-3 font-bold text-sand-100">
          Back home
        </button>
      </div>
    )
  }

  if (done) {
    const pct = answered ? Math.round((correct / answered) * 100) : 100
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-lg rounded-3xl bg-white/90 p-8 text-center shadow-lg"
      >
        <Confetti theme={working.confettiTheme} />
        <div className="text-6xl" aria-hidden>
          {info.icon}
        </div>
        <p className="mt-3 text-sm font-bold uppercase tracking-[0.2em] text-coral">{info.title} done</p>
        <h2 className="mt-2 font-display text-3xl text-ocean-900">Great exploring, {working.name}!</h2>
        <p className="mt-3 text-ocean-800/80">
          {answered} answered, {pct}% right. You earned +3 Trail Coins. What you learned comes back on later days, so it
          sticks.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-8 w-full rounded-2xl bg-coral px-5 py-3.5 text-lg font-extrabold text-white shadow-md"
        >
          Back home
        </button>
      </motion.div>
    )
  }

  const progress = (index / steps.length) * 100

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center gap-3">
        <button type="button" onClick={onExit} className="rounded-xl bg-white/70 px-3 py-2 text-sm font-bold text-ocean-900">
          Exit
        </button>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-ocean-900/10">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-sea-300 to-amber" animate={{ width: `${progress}%` }} />
        </div>
        <button
          type="button"
          onClick={() => {
            const next = { ...working, readAloud: !readAloud }
            setWorking(next)
            onUpdate(next)
            if (readAloud) stopSpeech()
          }}
          title={readAloud ? `Reading aloud for ${working.name}` : `Read-aloud is off for ${working.name}`}
          className={`rounded-xl px-2.5 py-1.5 text-xs font-extrabold transition ${
            readAloud ? 'bg-ocean-900 text-sand-100' : 'bg-white/70 text-ocean-800'
          }`}
        >
          {readAloud ? '🔊 Auto' : '🔈 Read'}
        </button>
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
            <TeachCard
              step={step}
              trackTitle={info.title}
              explorer={working}
              narrate={readAloud || loadVoicePref()}
              onDone={onTeachDone}
            />
          ) : (
            <TrackQuestionView
              step={step}
              cheer={CHEERS[index % CHEERS.length]}
              readAloud={readAloud}
              answerFirst={answerFirstMode(working.track)}
              onAnswer={onAnswer}
              onNext={() => advance(working)}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function TeachCard({
  step,
  trackTitle,
  explorer,
  narrate,
  onDone,
}: {
  step: TrackStep
  trackTitle: string
  explorer: Explorer
  narrate: boolean
  onDone: () => void
}) {
  const teach = step.item.teach!
  // One small step of the card: the lines for this idea, with the simulation where it fits.
  const lines = teach.lines.slice(step.part?.from ?? 0, step.part?.to)
  const firstPart = !step.part?.from
  const sim = step.part && !step.part.sim ? undefined : SIM_FOR_CARD[step.item.id]
  const [won, setWon] = useState(false)
  // The lesson first, then what to try in the simulation.
  const spoken = sim ? [...lines, sim.goal] : lines
  const key = spoken.join('|')
  useEffect(() => {
    if (!narrate || !canSpeak()) return
    return speakLines(key.split('|'))
  }, [key, narrate])
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-ocean-700">{step.label} · {trackTitle}</p>
          <h2 className="mt-2 font-display text-2xl text-ocean-950 sm:text-3xl">{step.item.title}</h2>
        </div>
        {canSpeak() && (
          <button
            type="button"
            onClick={() => speakLines(spoken)}
            aria-label="Hear it again"
            className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand-100 text-lg text-ocean-900 shadow-sm"
          >
            🔊
          </button>
        )}
      </div>
      {teach.visual?.type === 'world' && step.item.track === 'landmarks' && firstPart ? (
        <LandmarkStage id={step.item.id} title={step.item.title} visual={teach.visual} />
      ) : (
        teach.visual && (!sim || sim.keepPicture) && <TrackVisual visual={teach.visual} />
      )}
      <div className="mt-5 space-y-2">
        {lines.map((line) => (
          <p key={line} className="text-lg font-semibold leading-snug text-ocean-900">
            {line}
          </p>
        ))}
      </div>
      {sim && (
        <SimCard
          use={sim}
          explorer={explorer}
          narrate={narrate}
          onWon={() => setWon(true)}
          fallback={teach.visual && !sim.keepPicture ? <TrackVisual visual={teach.visual} /> : null}
        />
      )}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault()
          onDone()
        }}
        className={`mt-6 w-full rounded-2xl py-3.5 text-lg font-extrabold shadow-md ${
          won ? 'animate-pop bg-coral text-white' : 'bg-[#0b3d4a] text-[#f3efe6]'
        }`}
        style={{ touchAction: 'manipulation' }}
      >
        {won ? 'One question from memory →' : 'Got it — let’s try it!'}
      </button>
    </div>
  )
}

type Feedback = 'correct' | 'close' | 'wrong' | null

export function TrackQuestionView({
  step,
  cheer,
  readAloud,
  answerFirst,
  onAnswer,
  onNext,
}: {
  step: TrackStep
  cheer: string
  readAloud: boolean
  /** Say or type the answer before the choices show */
  answerFirst: AnswerFirstMode
  onAnswer: (ok: boolean, how: HowAnswered) => void
  onNext: () => void
}) {
  const q = step.question!
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [first, setFirst] = useState<FirstTry | null>(null)
  // Landmarks have a photo. It only shows after the answer, so it can't give it away.
  const [photo, setPhoto] = useState<PlacePhoto | null>(null)
  useEffect(() => {
    let live = true
    void loadPhoto(step.item.id).then((p) => live && setPhoto(p))
    return () => {
      live = false
    }
  }, [step.item.id])
  const nextRef = useRef(onNext)
  useEffect(() => {
    nextRef.current = onNext
  })

  // Questions with choices are answered out loud (or typed) first; then the choices show.
  const waiting = Boolean(q.choices?.length) && (q.flagChoices || !needsChoices(q.prompt)) && !first && !feedback
  const prompt = waiting ? openPrompt(q.prompt) : q.prompt
  const wordChoices = q.choices && !q.flagChoices ? q.choices : null
  const spoken = waiting || !wordChoices ? [prompt] : [q.prompt, ...spokenChoices(wordChoices)]
  // After the first try the question has been heard, so only its choices are read.
  const auto =
    first && wordChoices
      ? spokenChoices(wordChoices)
      : first
        ? ['Now find the one you pictured!']
        : waiting && answerFirst === 'say'
          ? [prompt, q.flagChoices ? 'Picture it in your head!' : 'Say your answer out loud!']
          : spoken
  const spokenKey = auto.join('|')
  useEffect(() => {
    if (!readAloud || !canSpeak() || feedback) return
    return speakLines(spokenKey.split('|'))
    // The answer itself starts nothing new to read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id, spokenKey, readAloud])

  useEffect(() => {
    if (feedback !== 'correct' && feedback !== 'close') return
    const t = window.setTimeout(() => nextRef.current(), q.explain || photo || feedback === 'close' ? 2600 : 1300)
    return () => window.clearTimeout(t)
  }, [feedback, q.explain, photo])

  function answer(ok: boolean, close = false) {
    if (feedback) return
    setFeedback(ok ? (close ? 'close' : 'correct') : 'wrong')
    if (ok) playCorrect()
    else playWrong()
    onAnswer(ok, first?.how ?? 'recalled')
  }

  // With a map on screen the photo takes its place, so it's never below the fold.
  const photoOnMap = Boolean(feedback && photo && q.visual?.type === 'world')
  const right = feedback === 'correct' || feedback === 'close'
  const answerText = q.flagChoices ? (getFact(q.answer)?.name ?? q.answer) : q.answer
  const speakable = canSpeak()

  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-ocean-700">{step.label}</p>
          <h2 className="mt-2 font-display text-2xl text-ocean-950 sm:text-3xl">{prompt}</h2>
        </div>
        {speakable && (
          <button
            type="button"
            onClick={() => speakLines(spoken)}
            aria-label="Hear question aloud"
            className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand-100 text-lg text-ocean-900 shadow-sm"
          >
            🔊
          </button>
        )}
      </div>

      {q.visual && (
        <div className="relative flow-root">
          <TrackVisual visual={q.visual} />
          {photoOnMap && photo && (
            <div className="animate-pop absolute inset-x-0 bottom-0 top-5 overflow-hidden rounded-3xl">
              <PhotoPanel photo={photo} drift={false} />
            </div>
          )}
        </div>
      )}

      {waiting && q.choices && (
        <AnswerFirst
          mode={answerFirst}
          answers={[q.answer, ...(q.alsoRight ?? [])]}
          wrong={q.choices.filter((c) => c !== q.answer)}
          picture={q.flagChoices}
          onRight={(close) => answer(true, close && !q.alsoRight)}
          onReady={setFirst}
        />
      )}
      {first && !feedback && <FirstTryNote first={first} picture={q.flagChoices} />}

      {q.choices && q.flagChoices && !waiting && (
        <div className={`mt-4 grid gap-3 ${q.choices.length > 4 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {q.choices.map((id) => {
            const isRight = id === q.answer
            const mine = picked === id
            return (
              <Tap
                key={id}
                disabled={Boolean(feedback)}
                onTap={() => {
                  if (justShown(first)) return
                  setPicked(id)
                  answer(isRight)
                }}
                className={`flex items-center justify-center rounded-2xl border-4 p-3 transition ${
                  feedback && isRight
                    ? 'border-sea-300 bg-sea-200/60'
                    : feedback === 'wrong' && mine
                      ? 'border-coral bg-coral/15'
                      : 'border-ocean-900/10 bg-sand-100 hover:border-ocean-700/40'
                }`}
              >
                <img src={flagUrl(id) ?? ''} alt="A flag" className="h-16 w-auto rounded border border-ocean-900/15 sm:h-20" />
              </Tap>
            )
          })}
        </div>
      )}

      {wordChoices && !waiting && (first || !right) && (
        <div className="mt-4 grid gap-3">
          {wordChoices.map((choice) => {
            const isRight = choice === q.answer
            const mine = picked === choice
            const showRight = feedback && isRight
            const showWrong = feedback === 'wrong' && mine && !isRight
            return (
              <div key={choice} className="flex items-stretch gap-2">
                <Tap
                  disabled={Boolean(feedback)}
                  onTap={() => {
                    if (justShown(first)) return
                    setPicked(choice)
                    answer(isRight)
                  }}
                  className={`flex-1 rounded-2xl border-2 px-4 py-3.5 text-left text-base font-bold transition sm:text-lg ${
                    showRight
                      ? 'border-sea-300 bg-sea-200/60 text-ocean-950'
                      : showWrong
                        ? 'border-coral bg-coral/15 text-ocean-950'
                        : 'border-ocean-900/10 bg-sand-100 hover:border-ocean-700/40'
                  }`}
                >
                  <span className="flex items-center justify-between gap-3">
                    {upperFirst(choice)}
                    {showRight && <Mark ok />}
                    {showWrong && <Mark />}
                  </span>
                </Tap>
                {speakable && readAloud && <HearButton text={choice} />}
              </div>
            )
          })}
        </div>
      )}

      {q.typed && (
        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault()
            if (feedback || !typed.trim()) return
            const result = checkTyped(typed, q.answer)
            answer(result !== 'wrong', result === 'close')
          }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={Boolean(feedback)}
            placeholder="Type the city…"
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            autoFocus
            className={`w-full rounded-2xl border-4 bg-sand-100 px-4 py-3.5 text-xl font-bold text-ocean-950 outline-none ${
              right ? 'border-sea-300' : feedback === 'wrong' ? 'border-coral' : 'border-ocean-900/10 focus:border-sea-300'
            }`}
          />
          {!feedback && (
            <div className="mt-3 flex gap-2">
              <button
                type="submit"
                disabled={!typed.trim()}
                className="flex-1 rounded-2xl bg-ocean-900 py-3.5 text-lg font-extrabold text-sand-100 disabled:opacity-40"
              >
                Check
              </button>
              <button
                type="button"
                onClick={() => answer(false)}
                className="rounded-2xl bg-ocean-900/10 px-4 py-3.5 text-sm font-bold text-ocean-900"
              >
                I don’t know
              </button>
            </div>
          )}
        </form>
      )}

      <div className="mt-4 min-h-[1.75rem]" aria-live="polite">
        {right && (
          <div className="animate-pop text-center">
            <p className="text-lg font-extrabold text-moss">
              {feedback === 'close' ? (q.typed ? `Close enough! It’s spelled ${q.answer}.` : `Yes! The answer is “${upperFirst(q.answer)}.”`) : first || q.typed || q.alsoRight || !wordChoices ? cheer : `${cheer} ${upperFirst(q.answer)}.`}
            </p>
            {q.explain && <p className="mt-1 font-semibold text-ocean-800">{q.explain}</p>}
            {photo && !photoOnMap && <AnswerPhoto photo={photo} />}
          </div>
        )}
        {feedback === 'wrong' && (
          <div className="animate-pop rounded-2xl bg-coral/10 px-4 py-3 text-center">
            <div className="flex items-center justify-center gap-2">
              <p className="text-lg font-extrabold text-coral">Not quite. The answer is {answerText}.</p>
              {speakable && (
                <button
                  type="button"
                  onClick={() => pronounce(answerText)}
                  title="Hear the answer"
                  className="rounded-full bg-white/80 px-2 py-1 text-sm shadow-sm"
                >
                  🔊
                </button>
              )}
            </div>
            {q.explain && <p className="mt-1 font-semibold text-ocean-800">{q.explain}</p>}
            {photo && !photoOnMap && <AnswerPhoto photo={photo} />}
            <button
              type="button"
              onClick={onNext}
              className="mt-3 w-full rounded-2xl bg-ocean-900 py-3 text-lg font-extrabold text-sand-100"
              autoFocus
            >
              Got it
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function AnswerPhoto({ photo }: { photo: PlacePhoto }) {
  return (
    <div className="relative mx-auto mt-3 aspect-[16/10] w-full max-w-sm overflow-hidden rounded-2xl shadow-md">
      <PhotoPanel photo={photo} drift={false} />
    </div>
  )
}

function upperFirst(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s
}
