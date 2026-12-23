import { motion, useReducedMotion } from 'framer-motion'
import type { PlacePhoto } from '../lib/placePhoto'

/**
 * A photo that fills its (positioned) parent. Tall photos are shown whole over a
 * blurred copy of themselves, so a tower or a statue never loses its top.
 */
export function PhotoPanel({
  photo,
  onError,
  drift = true,
}: {
  photo: PlacePhoto
  onError?: () => void
  /** A very slow zoom while the photo is up */
  drift?: boolean
}) {
  const still = useReducedMotion() || !drift
  return (
    <div className="absolute inset-0 overflow-hidden bg-ocean-950">
      {photo.tall && (
        <img
          src={photo.src}
          alt=""
          aria-hidden
          crossOrigin="anonymous"
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-xl"
        />
      )}
      <motion.img
        src={photo.src}
        alt={photo.caption}
        crossOrigin="anonymous"
        draggable={false}
        onError={onError}
        className={`absolute inset-0 h-full w-full ${photo.tall ? 'object-contain' : 'object-cover'}`}
        initial={{ scale: 1 }}
        animate={{ scale: still || photo.tall ? 1 : 1.07 }}
        transition={{ duration: 9, ease: 'linear' }}
      />
      <PhotoCredit photo={photo} />
    </div>
  )
}

/** Who took it and under which license. Links are in the grown-ups area only. */
export function PhotoCredit({ photo }: { photo: PlacePhoto }) {
  return (
    <span className="absolute bottom-0 right-0 max-w-[80%] truncate rounded-tl-lg bg-black/50 px-2 py-0.5 text-[10px] font-semibold text-white/90">
      Photo: {photo.author}, {photo.license}
    </span>
  )
}
