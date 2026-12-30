import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { getFact } from '../data/curriculum'
import type { Visual } from '../data/tracks'
import { FULL_CAMERA, boundsForBox, cameraFor, mapKindFor } from '../lib/geoData'
import { loadGlobe, spotTargetFor, type GlobeData } from '../lib/globe'
import { loadPhoto, type PlacePhoto } from '../lib/placePhoto'
import { Globe } from './Globe'
import { PhotoPanel } from './PhotoPanel'
import { TrackVisual } from './TrackVisual'
import { useAtlas } from './games/gameKit'

/** From the start: the globe turns, then dives; a moment later the photo shows. */
const DIVE_AT = 3300
const PHOTO_AFTER_MAP = 2600
const GLOBE_WAIT_MS = 1500

/**
 * The picture on a landmark's teaching card: a turning globe, then the map, then
 * a photo. The buttons switch between map and photo at any time.
 */
export function LandmarkStage({
  id,
  title,
  visual,
}: {
  id: string
  title: string
  visual: Extract<Visual, { type: 'world' }>
}) {
  const still = Boolean(useReducedMotion())
  const atlas = useAtlas('world', visual.center ?? 0)
  const inside = visual.fills?.[0] ? getFact(visual.fills[0]) : undefined
  const globeKind = inside ? mapKindFor(inside) : 'world'
  const [globe, setGlobe] = useState<GlobeData | 'off' | null>(null)
  const [photo, setPhoto] = useState<PlacePhoto | null>(null)
  const [dive, setDive] = useState(false)
  const [view, setView] = useState<'globe' | 'map' | 'photo'>('globe')
  /** Once a child picks map or photo, the show stops switching by itself */
  const [picked, setPicked] = useState(false)

  useEffect(() => {
    let live = true
    loadGlobe(globeKind)
      .then((g) => live && setGlobe((was) => was ?? g))
      .catch(() => live && setGlobe('off'))
    void loadPhoto(id).then((p) => live && setPhoto(p))
    const t = window.setTimeout(() => setGlobe((was) => was ?? 'off'), GLOBE_WAIT_MS)
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [id, globeKind])

  const target = useMemo(() => {
    if (!atlas || !globe || globe === 'off' || !visual.at) return null
    const bounds = boundsForBox(atlas, visual.box)
    return spotTargetFor(
      { at: visual.at, label: title, inside },
      atlas,
      globe,
      bounds ? cameraFor(bounds, 0.05) : FULL_CAMERA,
    )
  }, [atlas, globe, visual, title, inside])

  // No globe (offline, or slow to load): start on the map.
  const shown = view === 'globe' && atlas && globe === 'off' ? 'map' : view

  useEffect(() => {
    if (!target) return
    const t = window.setTimeout(() => setDive(true), DIVE_AT)
    return () => window.clearTimeout(t)
  }, [target])

  useEffect(() => {
    if (shown !== 'map' || !photo || picked) return
    const t = window.setTimeout(() => setView('photo'), PHOTO_AFTER_MAP)
    return () => window.clearTimeout(t)
  }, [shown, photo, picked])

  function pick(v: 'map' | 'photo') {
    setPicked(true)
    setView(v)
  }

  return (
    <div className="mt-5">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-3xl bg-ocean-900 shadow-md">
        <div className="absolute inset-x-0 -top-5">
          <TrackVisual visual={visual} />
        </div>
        {shown === 'globe' && target && globe && globe !== 'off' && (
          <Globe
            data={globe}
            target={target}
            dive={dive}
            still={still}
            onLanded={() => setView((v) => (v === 'globe' ? 'map' : v))}
          />
        )}
        <AnimatePresence>
          {shown === 'photo' && photo && (
            <motion.div
              key="photo"
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
            >
              <PhotoPanel photo={photo} onError={() => setView('map')} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {photo && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="min-h-[2.5rem] text-sm font-bold leading-snug text-ocean-800 sm:text-base" aria-live="polite">
            {shown === 'photo' ? photo.caption : ''}
          </p>
          <div className="flex shrink-0 gap-1 rounded-2xl bg-ocean-900/10 p-1">
            {(['map', 'photo'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => pick(v)}
                aria-pressed={shown === v}
                className={`rounded-xl px-4 py-2 text-sm font-extrabold ${
                  shown === v ? 'bg-ocean-900 text-sand-100' : 'text-ocean-900'
                }`}
              >
                {v === 'map' ? 'Map' : 'Photo'}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
