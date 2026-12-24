/**
 * Explorer tracks: short side lessons beside the daily trail.
 *
 * - Map skills: compass directions, reading a map key, latitude and longitude.
 * - Physical geography: great rivers, mountain ranges, deserts and biomes,
 *   asked about through the places a child already knows.
 * - Flags & capitals: a fresh review stream for places that are already Strong.
 *
 * Each item is one spaced-review card in `explorer.cards`, under its own id
 * (ms-…, pg-…, fc-…). Track cards are never added to `explorer.introduced`,
 * so the trail, units, My Atlas and the weekly challenge count places only.
 */
import type { Explorer } from '../../lib/storage'

export type TrackId =
  | 'map-skills'
  | 'physical'
  | 'flags-capitals'
  | 'earth-space'
  | 'weather'
  | 'volcanoes'
  | 'people'
  | 'where-from'
  | 'landmarks'

export type Dir = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW'

export type KeySymbol =
  | 'mountain'
  | 'river'
  | 'lake'
  | 'forest'
  | 'city'
  | 'capital'
  | 'road'
  | 'border'

export type BiomeId = 'rainforest' | 'desert' | 'grassland' | 'tundra' | 'taiga' | 'polar'

/** Diagrams for Earth in space, weather, and volcanoes & earthquakes. */
export type EarthScene =
  | 'daynight'
  | 'sunrise'
  | 'orbit'
  | 'moon'
  | 'tilt-june'
  | 'tilt-december'
  | 'layers'
  | 'plates-apart'
  | 'plates-together'
  | 'plates-slide'
  | 'volcano'
  | 'water-cycle'

/** A [longitude, latitude] pair. */
export type LonLat = [number, number]

export type GridMark =
  | 'equator'
  | 'prime'
  | 'latitude'
  | 'longitude'
  | 'north'
  | 'south'
  | 'east'
  | 'west'
  | 'poles'

/** What is drawn above a question or on a teaching card. */
export type Visual =
  | { type: 'compass'; arrow?: Dir; letters: 'none' | 'cardinal' | 'all' }
  | { type: 'symbol'; symbol: KeySymbol }
  | { type: 'keymap'; ring?: KeySymbol; showKey: boolean; compass?: boolean }
  | { type: 'grid'; mark?: GridMark; dot?: LonLat; labels?: boolean }
  | { type: 'flag'; factId: string }
  | { type: 'biome'; biome: BiomeId }
  | { type: 'earth'; scene: EarthScene }
  /** Clock faces side by side, e.g. the U.S. time zones */
  | { type: 'clocks'; clocks: { label: string; hour: number }[] }
  /** A row of big pictures (foods, weather, things), like the biome scenes */
  | { type: 'scene'; items: string[]; sky?: string; ground?: string }
  | {
      type: 'world'
      /** Camera frame [west, north, east, south] */
      box: [number, number, number, number]
      line?: LonLat[]
      area?: LonLat[]
      at?: LonLat
      /** Extra dots, e.g. volcanoes */
      points?: LonLat[]
      /** ring = the Ring of Fire; route = a dashed trip from `line`'s first point to its last */
      style: 'river' | 'range' | 'desert' | 'point' | 'ring' | 'route'
      /** Country fact ids to shade (only on teaching cards, so nothing is given away) */
      fills?: string[]
      center?: number
    }

export type TrackQuestion = {
  prompt: string
  answer: string
  /** Text choices (shuffled), or fact ids when `flagChoices` is set */
  choices?: string[]
  /** Other right answers, when a child answers before the choices show */
  alsoRight?: string[]
  /** Choices are fact ids drawn as flags */
  flagChoices?: boolean
  /** Type the answer instead of picking */
  typed?: boolean
  visual?: Visual
  /** Shown after answering, right or wrong */
  explain?: string
  /** The prompt is always worded the same way, so it can be recorded in a real voice */
  fixed?: boolean
}

export type Tier = 1 | 2 | 3

export type TrackItem = {
  /** Card id in explorer.cards */
  id: string
  track: TrackId
  unitId: string
  /** Short name, e.g. "North" or "The Nile" */
  title: string
  /** Direct teaching before the first question; skipped for flags & capitals */
  teach?: { lines: string[]; visual?: Visual }
  /** Opens only once the child has met this place in daily lessons (people & cultures) */
  placeId?: string
  /** One question at the given difficulty (1 = just learned, 3 = knows it well) */
  ask: (tier: Tier, explorer: Explorer | null) => TrackQuestion
}

export type TrackUnit = {
  id: string
  track: TrackId
  title: string
  subtitle: string
  icon: string
  /** Hidden on the starter path (ages about 4–6) */
  standardOnly?: boolean
  /** Comes first on the starter path (younger explorers start with the big picture) */
  starterFirst?: boolean
}

export type TrackInfo = {
  id: TrackId
  title: string
  subtitle: string
  icon: string
}
