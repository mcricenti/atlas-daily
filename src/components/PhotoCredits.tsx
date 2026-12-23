import { useState } from 'react'
import { getFact } from '../data/curriculum'
import { PLACE_PHOTOS } from '../data/placePhotos'
import { getTrackItem } from '../data/tracks'
import { photoFor } from '../lib/placePhoto'

/** Every photo in the app with its author, its license and its page. */
export function PhotoCredits() {
  const [open, setOpen] = useState(false)
  const ids = Object.keys(PLACE_PHOTOS)
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm font-semibold text-ocean-800">
          {ids.length} photos from Wikimedia Commons, shared by the people who took them. Each one was picked by hand
          and is shown cropped or resized to fit.
        </p>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="rounded-xl bg-ocean-900 px-4 py-2 text-sm font-extrabold text-sand-100"
        >
          {open ? 'Hide the list' : 'Show the list'}
        </button>
      </div>
      {open && (
        <ul className="mt-4 max-h-96 space-y-1.5 overflow-y-auto pr-2 text-sm text-ocean-900">
          {ids.map((id) => {
            const p = photoFor(id)!
            return (
              <li key={id}>
                <a href={p.page} target="_blank" rel="noreferrer" className="font-bold underline">
                  {getFact(id)?.name ?? getTrackItem(id)?.title ?? id}
                </a>
                : {p.author}, {p.license}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
