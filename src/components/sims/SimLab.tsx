/** The Play lab: every simulation in one place, to play with any time. Nothing here is scored or saved. */
import { useEffect, useState } from 'react'
import { getTrack, getTrackItem } from '../../data/tracks'
import { LAB, SIM_FOR_CARD, type LabEntry } from '../../data/tracks/sims'
import { answerFirstMode } from '../../lib/answerFirst'
import { canSpeak, speakLines, stopSpeech } from '../../lib/narrator'
import { playTap } from '../../lib/sfx'
import { readAloudOn, type Explorer } from '../../lib/storage'
import { simQuestion, type TrackStep } from '../../lib/tracks'
import { TrackQuestionView } from '../TrackPlayer'
import { SimCard } from './SimCard'

export function SimLab({ explorer, onBack }: { explorer: Explorer; onBack: () => void }) {
  const [open, setOpen] = useState<LabEntry | null>(null)
  const [won, setWon] = useState(false)
  /** The one question from memory that ends a simulation; the simulation is put away while it's asked */
  const [question, setQuestion] = useState<TrackStep | null>(null)
  const [asked, setAsked] = useState(false)
  const [got, setGot] = useState(false)
  const narrate = readAloudOn(explorer)
  const starter = explorer.track === 'starter'
  useEffect(() => {
    if (!open || !narrate || !canSpeak()) return
    return speakLines([SIM_FOR_CARD[open.cardId].goal])
  }, [open, narrate])
  useEffect(() => () => stopSpeech(), [])

  const all = LAB.flatMap((s) => s.entries).filter((e) => !(starter && e.standardOnly))

  function show(entry: LabEntry | null) {
    playTap()
    stopSpeech()
    setOpen(entry)
    setWon(false)
    setQuestion(null)
    setAsked(false)
    window.scrollTo(0, 0)
  }

  function askFromMemory() {
    const item = open && getTrackItem(open.cardId)
    if (!item) return
    playTap()
    stopSpeech()
    setQuestion(simQuestion(item, explorer))
    window.scrollTo(0, 0)
  }

  if (open) {
    const next = all[(all.findIndex((e) => e.cardId === open.cardId) + 1) % all.length]
    return (
      <div className="mx-auto max-w-2xl px-4 py-6">
        <div className="flex justify-between">
          <button type="button" onClick={() => show(null)} className="rounded-xl bg-white/70 px-4 py-2.5 text-base font-bold text-ocean-900">
            ← Play lab
          </button>
          <button
            type="button"
            onClick={() => show(next)}
            className="rounded-xl bg-white/70 px-4 py-2.5 text-base font-bold text-ocean-900"
          >
            Next one →
          </button>
        </div>
        <h1 className="mt-3 font-display text-3xl text-ocean-950">{open.icon} {open.title}</h1>
        {asked ? (
          <div className="mt-5 rounded-3xl border-4 border-sea-200 bg-white p-6 text-center">
            <p className="text-6xl" aria-hidden>{got ? '🧠⭐' : '🧠'}</p>
            <p className="mt-2 font-display text-3xl text-ocean-950">{got ? 'You remembered it!' : 'Now you know it!'}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => show(open)} className="rounded-2xl bg-sand-100 px-5 py-4 text-lg font-extrabold text-ocean-900">
                Play it again
              </button>
              <button type="button" onClick={() => show(next)} className="rounded-2xl bg-coral px-5 py-4 text-lg font-extrabold text-white shadow-md">
                {next.icon} {next.title} →
              </button>
            </div>
          </div>
        ) : question ? (
          <div className="mt-5 rounded-3xl border-4 border-sea-200 bg-white p-4 sm:p-6">
            <TrackQuestionView
              key={question.id}
              step={question}
              cheer="You remembered!"
              readAloud={narrate}
              answerFirst={answerFirstMode(explorer.track)}
              onAnswer={setGot}
              onNext={() => setAsked(true)}
            />
          </div>
        ) : (
        <SimCard
          key={open.cardId}
          use={SIM_FOR_CARD[open.cardId]}
          explorer={explorer}
          narrate={narrate}
          onWon={() => setWon(true)}
          fallback={<p className="mt-6 text-lg font-bold text-ocean-900">This one isn’t working right now. Try another!</p>}
        />
        )}
        {won && !question && (
          <button
            type="button"
            onClick={askFromMemory}
            className="animate-pop mt-4 w-full rounded-2xl bg-coral px-5 py-4 text-xl font-extrabold text-white shadow-md"
            style={{ touchAction: 'manipulation' }}
          >
            🧠 One question from memory →
          </button>
        )}
      </div>
    )
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <button type="button" onClick={onBack} className="rounded-xl bg-white/70 px-4 py-2.5 text-base font-bold text-ocean-900">
        ← Home
      </button>
      <h1 className="mt-4 font-display text-4xl text-ocean-950">🧪 Play lab</h1>
      <p className="mt-1 text-lg font-semibold text-ocean-800">Pick something to try. Move it, change it and see what happens!</p>
      {LAB.map(({ track, entries }) => (
        <section key={track} className="mt-7">
          <h2 className="mb-3 font-display text-2xl text-ocean-950">{getTrack(track).title}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {entries
              .filter((e) => !(starter && e.standardOnly))
              .map((e) => (
                <button
                  key={e.cardId}
                  type="button"
                  onClick={() => show(e)}
                  className="flex flex-col items-center gap-1.5 rounded-2xl border border-ocean-900/10 bg-white/80 px-3 py-4 text-center transition hover:-translate-y-0.5 hover:bg-white"
                >
                  <span className="text-5xl" aria-hidden>{e.icon}</span>
                  <span className="font-extrabold leading-tight text-ocean-950">{e.title}</span>
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  )
}
