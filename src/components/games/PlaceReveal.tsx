import { useState } from 'react'
import { motion } from 'framer-motion'
import type { GeoFact } from '../../data/curriculum'
import { flagUrl } from '../../data/flags'
import { FUN_FACTS } from '../../data/funFacts'
import { photoFor } from '../../lib/placePhoto'
import { PhotoPanel } from '../PhotoPanel'

/** After an answer: a photo of the place (when online), the flag, and one fun fact. */
export function PlaceReveal({
  fact,
  tone,
  message,
  onNext,
  nextLabel = 'Next',
}: {
  fact: GeoFact
  tone: 'right' | 'wrong'
  message: string
  onNext: () => void
  nextLabel?: string
}) {
  const photo = photoFor(fact.id)
  const [brokenId, setBrokenId] = useState('')
  const fun = FUN_FACTS[fact.id]
  const flag = flagUrl(fact.id)
  const funText = fun?.fact ?? fact.clue

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`overflow-hidden rounded-3xl shadow-md ${tone === 'right' ? 'bg-[#e3f4ea]' : 'bg-[#fdebe5]'}`}
    >
      <div className="flex flex-col sm:flex-row">
        {photo && brokenId !== fact.id && (
          <figure className="relative h-48 w-full shrink-0 sm:h-auto sm:min-h-52 sm:w-80">
            <PhotoPanel key={fact.id} photo={photo} drift={false} onError={() => setBrokenId(fact.id)} />
          </figure>
        )}
        <div className="flex-1 p-4">
          <p className="flex items-center gap-2 text-lg font-extrabold text-ocean-950">
            {flag && <img src={flag} alt="" className="h-6 w-auto rounded border border-ocean-900/15" />}
            <span>{message}</span>
          </p>
          {fun?.nick && <p className="mt-1 text-sm font-bold text-ocean-700">{fun.nick}</p>}
          {funText && (
            <p className="mt-2 text-base font-semibold text-ocean-900">
              <span aria-hidden>💡 </span>
              {funText}
            </p>
          )}
          <button
            type="button"
            onClick={onNext}
            className="mt-3 w-full rounded-2xl bg-ocean-900 py-3 text-lg font-extrabold text-sand-100"
          >
            {nextLabel}
          </button>
        </div>
      </div>
    </motion.div>
  )
}
