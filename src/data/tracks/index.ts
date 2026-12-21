export * from './types'
import { EARTH_SPACE_ITEMS, EARTH_SPACE_UNITS } from './earthSpace'
import { FLAG_CAPITAL_ITEMS, FLAG_CAPITAL_UNITS } from './flagsCapitals'
import { LANDMARK_ITEMS, LANDMARK_UNITS } from './landmarks'
import { MAP_SKILL_ITEMS, MAP_SKILL_UNITS } from './mapSkills'
import { PEOPLE_ITEMS, PEOPLE_UNITS } from './people'
import { PHYSICAL_ITEMS, PHYSICAL_UNITS } from './physical'
import { VOLCANO_ITEMS, VOLCANO_UNITS } from './volcanoes'
import { WEATHER_ITEMS, WEATHER_UNITS } from './weather'
import { WHERE_FROM_ITEMS, WHERE_FROM_UNITS } from './whereFrom'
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
  {
    id: 'earth-space',
    title: 'Earth in space',
    subtitle: 'Day and night, seasons and time zones',
    icon: '🌍',
  },
  {
    id: 'weather',
    title: 'Weather & climate',
    subtitle: 'Why places are hot, rainy or snowy',
    icon: '⛅',
  },
  {
    id: 'volcanoes',
    title: 'Volcanoes & earthquakes',
    subtitle: 'Moving plates and the Ring of Fire',
    icon: '🌋',
  },
  {
    id: 'people',
    title: 'People & cultures',
    subtitle: 'Foods, languages and celebrations of the countries you know',
    icon: '🎎',
  },
  {
    id: 'where-from',
    title: 'Where things come from',
    subtitle: 'Chocolate, bananas, phones and more, traced on the map',
    icon: '🍫',
  },
  {
    id: 'landmarks',
    title: 'Famous landmarks',
    subtitle: 'Pyramids, towers and statues on the map',
    icon: '🗽',
  },
]

export const TRACK_UNITS: TrackUnit[] = [
  ...MAP_SKILL_UNITS,
  ...PHYSICAL_UNITS,
  ...FLAG_CAPITAL_UNITS,
  ...EARTH_SPACE_UNITS,
  ...WEATHER_UNITS,
  ...VOLCANO_UNITS,
  ...PEOPLE_UNITS,
  ...WHERE_FROM_UNITS,
  ...LANDMARK_UNITS,
]

export const TRACK_ITEMS: TrackItem[] = [
  ...MAP_SKILL_ITEMS,
  ...PHYSICAL_ITEMS,
  ...FLAG_CAPITAL_ITEMS,
  ...EARTH_SPACE_ITEMS,
  ...WEATHER_ITEMS,
  ...VOLCANO_ITEMS,
  ...PEOPLE_ITEMS,
  ...WHERE_FROM_ITEMS,
  ...LANDMARK_ITEMS,
]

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
