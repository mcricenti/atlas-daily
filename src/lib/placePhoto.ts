/**
 * Real photos of the places, from Wikimedia Commons. Which photo belongs to
 * which place is fixed in `src/data/placePhotos.ts`, so children only ever see
 * pictures that someone has looked at. The pictures themselves come from
 * Wikimedia when the tablet is online, and the service worker keeps the ones
 * already seen. Everything still works without them.
 */
import { PLACE_PHOTOS } from '../data/placePhotos'

export type PlacePhoto = {
  src: string
  /** One short sentence about what the picture shows */
  caption: string
  author: string
  license: string
  /** The photo's own page, with its full license */
  page: string
  /** Taller than the frame, so it is shown whole instead of cropped */
  tall: boolean
}

/** Wikimedia only makes thumbnails in set widths; these are two of them. */
const WIDE_PX = 960
const TALL_PX = 500

const HOST = 'wikimedia.org/wikipedia/commons'

export function photoFor(id: string): PlacePhoto | null {
  const row = PLACE_PHOTOS[id]
  if (!row) return null
  const [file, hash, width, height, author, license, caption] = row
  const tall = width / height < 1.2
  const px = tall ? TALL_PX : WIDE_PX
  const name = encodeURIComponent(file)
  const folder = `${hash[0]}/${hash}/${name}`
  return {
    src:
      width > px
        ? `https://thumb.${HOST}/thumb/${folder}/${px}px-${name}`
        : `https://upload.${HOST}/${folder}`,
    caption,
    author,
    license,
    page: `https://commons.wikimedia.org/wiki/File:${name}`,
    tall,
  }
}

const loading = new Map<string, Promise<PlacePhoto | null>>()

/** Downloads a place's photo. Gives null when there is none or it can't load. */
export function loadPhoto(id: string): Promise<PlacePhoto | null> {
  const started = loading.get(id)
  if (started) return started
  const photo = photoFor(id)
  if (!photo || typeof Image === 'undefined') return Promise.resolve(null)
  const p = new Promise<PlacePhoto | null>((resolve) => {
    const img = new Image()
    // Lets the service worker keep a real copy for offline use.
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(photo)
    img.onerror = () => {
      loading.delete(id) // try again next time
      resolve(null)
    }
    img.src = photo.src
  })
  loading.set(id, p)
  return p
}

/** Starts downloading photos a lesson is about to need, one after another. */
export async function preloadPhotos(ids: string[]) {
  for (const id of ids) await loadPhoto(id)
}
