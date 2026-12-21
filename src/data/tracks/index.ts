export * from './types'
import { FLAG_CAPITAL_ITEMS, FLAG_CAPITAL_UNITS } from './flagsCapitals'
import { MAP_SKILL_ITEMS, MAP_SKILL_UNITS } from './mapSkills'
import { PHYSICAL_ITEMS, PHYSICAL_UNITS } from './physical'
import type { TrackId, TrackInfo, TrackItem, TrackUnit } from './types'

export const TRACKS: TrackInfo[] = [
  {
    id: 'map-skills',
    title: 'Map skills',
    subtitle: 'Compass directions, map keys, latitude and longitude',
    icon: '🧭',
  },
  {
    id: 'physical',
    title: 'Rivers, mountains & biomes',
    subtitle: 'Great rivers, mountain ranges, deserts and biomes',
    icon: '⛰️',
  },
  {
    id: 'flags-capitals',
    title: 'Flags & capitals',
    subtitle: 'Keep the places you know well fresh',
    icon: '🏳️',
  },
]

export const TRACK_UNITS: TrackUnit[] = [...MAP_SKILL_UNITS, ...PHYSICAL_UNITS, ...FLAG_CAPITAL_UNITS]

export const TRACK_ITEMS: TrackItem[] = [...MAP_SKILL_ITEMS, ...PHYSICAL_ITEMS, ...FLAG_CAPITAL_ITEMS]

const BY_ID = new Map(TRACK_ITEMS.map((i) => [i.id, i]))

export function getTrackItem(id: string): TrackItem | undefined {
  return BY_ID.get(id)
}

export function getTrack(id: TrackId): TrackInfo {
  return TRACKS.find((t) => t.id === id)!
}

export function isTrackCardId(id: string): boolean {
  return BY_ID.has(id)
}
