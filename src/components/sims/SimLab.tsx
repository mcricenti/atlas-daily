/** The Play lab: every simulation in one place, to play with any time. Nothing here is scored or saved. */
import { useEffect, useState } from 'react'
import { getTrack } from '../../data/tracks'
import { LAB, SIM_FOR_CARD, type LabEntry } from '../../data/tracks/sims'
import { canSpeak, speakLines, stopSpeech } from '../../lib/narrator'
import { playTap } from '../../lib/sfx'
import { readAloudOn, type Explorer } from '../../lib/storage'
import { SimCard } from './SimCard'

export function SimLab({ explorer, onBack }: { explorer: Explorer; onBack: () => void }) {
  const [open, setOpen] = useState<LabEntry | null>(null)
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
    setOpen(entry)
    window.scrollTo(0, 0)
  }

  if (open) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6">
        <div className="flex justify-between">
          <button type="button" onClick={() => show(null)} className="rounded-xl bg-white/70 px-4 py-2.5 text-base font-bold text-ocean-900">
            ← Play lab
          </button>
          <button
            type="button"
            onClick={() => show(all[(all.findIndex((e) => e.cardId === open.cardId) + 1) % all.length])}
            className="rounded-xl bg-white/70 px-4 py-2.5 text-base font-bold text-ocean-900"
          >
            Next one →
          </button>
        </div>
        <h1 className="mt-3 font-display text-3xl text-ocean-950">{open.icon} {open.title}</h1>
        <SimCard
          key={open.cardId}
          use={SIM_FOR_CARD[open.cardId]}
          explorer={explorer}
          narrate={narrate}
          fallback={<p className="mt-6 text-lg font-bold text-ocean-900">This one isn’t working right now. Try another!</p>}
        />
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
