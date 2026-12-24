/**
 * Map skills: the compass rose, reading a map key, the in-between directions,
 * and (on the standard path) latitude and longitude.
 * Higher levels use places the child already knows, from the daily lessons.
 */
import { FACTS, type GeoFact } from '../curriculum'
import type { Explorer } from '../../lib/storage'
import {
  BETWEENS,
  CARDINALS,
  DIR_NAMES,
  capitalize,
  clearDirection,
  directionBetween,
  fixedQuestion,
  knownPlaces,
  pick,
  placeCoords,
  placeName,
  shuffle,
  withChoices,
  type FixedQ,
} from './helpers'
import type { Dir, KeySymbol, LonLat, Tier, TrackItem, TrackQuestion, TrackUnit } from './types'

export const MAP_SKILL_UNITS: TrackUnit[] = [
  {
    id: 'ms-compass',
    track: 'map-skills',
    title: 'The compass rose',
    subtitle: 'North, east, south and west',
    icon: '🧭',
  },
  {
    id: 'ms-key',
    track: 'map-skills',
    title: 'Reading a map key',
    subtitle: 'What the little pictures on a map mean',
    icon: '🗝️',
  },
  {
    id: 'ms-between',
    track: 'map-skills',
    title: 'In-between directions',
    subtitle: 'Northeast, southeast, southwest and northwest',
    icon: '✳️',
  },
  {
    id: 'ms-latlong',
    track: 'map-skills',
    title: 'Latitude & longitude',
    subtitle: 'The equator, hemispheres and map coordinates',
    icon: '🌐',
    standardOnly: true,
  },
]

// ── Directions ───────────────────────────────────────────────────

const MAP_SIDE: Record<string, string> = { N: 'up', E: 'right', S: 'down', W: 'left' }
const HALFWAY: Record<string, [Dir, Dir]> = { NE: ['N', 'E'], SE: ['S', 'E'], SW: ['S', 'W'], NW: ['N', 'W'] }

/** Places to make "which way is it from A to B?" questions with: known ones first. */
function directionPool(explorer: Explorer | null): GeoFact[] {
  const known = knownPlaces(explorer, ['state', 'country', 'continent'])
  return known.length >= 6 ? known : FACTS.filter((f) => f.kind === 'state')
}

/** Two places where going from the first to the second is clearly `dir`. */
export function pairInDirection(
  dir: Dir,
  pool: GeoFact[],
  tries = 400,
): { from: GeoFact; to: GeoFact } | null {
  const dirs = CARDINALS.includes(dir) ? CARDINALS : [...CARDINALS, ...BETWEENS]
  const slack = CARDINALS.includes(dir) ? 25 : 15
  for (let i = 0; i < tries; i++) {
    const a = pick(pool)
    const b = pick(pool)
    if (!a || !b || a.id === b.id || a.kind !== b.kind) continue
    const pa = placeCoords(a.id)
    const pb = placeCoords(b.id)
    if (!pa || !pb) continue
    // Not so close that the answer is a guess, not across half the planet.
    const far = Math.hypot(pb[0] - pa[0], pb[1] - pa[1])
    if (far < 3 || far > 90) continue
    if (directionBetween(pa, pb, dirs, slack) === dir) return { from: a, to: b }
  }
  return null
}

function directionItem(dir: Dir, unitId: string, teach: string[]): TrackItem {
  const cardinal = CARDINALS.includes(dir)
  const options = cardinal ? CARDINALS : BETWEENS
  const word = DIR_NAMES[dir]
  const choiceWords = options.map((d) => DIR_NAMES[d])
  return {
    id: `ms-dir-${dir.toLowerCase()}`,
    track: 'map-skills',
    unitId,
    title: capitalize(word),
    teach: { lines: teach, visual: { type: 'compass', arrow: dir, letters: cardinal ? 'cardinal' : 'all' } },
    ask(tier: Tier, explorer: Explorer | null): TrackQuestion {
      if (tier >= 3) {
        const pair = pairInDirection(dir, directionPool(explorer))
        if (pair) {
          return {
            prompt: `Which way do you go from ${placeName(pair.from)} to ${placeName(pair.to)}?`,
            answer: word,
            choices: withChoices(word, choiceWords),
            explain: `${capitalize(placeName(pair.to))} is ${word} of ${placeName(pair.from)}.`,
          }
        }
      }
      if (tier >= 2) {
        if (cardinal) {
          return {
            prompt: `On most maps, which way is ${word}?`,
            answer: MAP_SIDE[dir],
            choices: withChoices(MAP_SIDE[dir], ['up', 'down', 'left', 'right']),
            fixed: true,
            explain: `${capitalize(word)} is ${MAP_SIDE[dir]} on most maps.`,
          }
        }
        const [a, b] = HALFWAY[dir]
        return {
          prompt: `Which direction is halfway between ${DIR_NAMES[a]} and ${DIR_NAMES[b]}?`,
          answer: word,
          choices: withChoices(word, choiceWords),
          fixed: true,
        }
      }
      return {
        prompt: 'Which way is the arrow pointing?',
        answer: word,
        choices: withChoices(word, choiceWords),
        // Just learned: the N, E, S and W letters help. Later: no letters at all.
        visual: { type: 'compass', arrow: dir, letters: tier === 1 ? 'cardinal' : 'none' },
        fixed: true,
      }
    },
  }
}

const COMPASS_ITEMS: TrackItem[] = [
  directionItem('N', 'ms-compass', [
    'This is a compass rose. It shows directions on a map.',
    'North points to the top of most maps, toward the North Pole.',
    'The letter N stands for north.',
  ]),
  directionItem('E', 'ms-compass', [
    'East is to the right on most maps.',
    'The sun comes up in the east every morning.',
    'The letter E stands for east.',
  ]),
  directionItem('S', 'ms-compass', [
    'South points to the bottom of most maps, toward the South Pole.',
    'South is the opposite of north.',
    'The letter S stands for south.',
  ]),
  directionItem('W', 'ms-compass', [
    'West is to the left on most maps.',
    'The sun goes down in the west every evening.',
    'Going around the compass: Never Eat Soggy Waffles. North, east, south, west!',
  ]),
]

const BETWEEN_ITEMS: TrackItem[] = [
  directionItem('NE', 'ms-between', [
    'Halfway between north and east is northeast.',
    'We say the north part first: north, then east.',
  ]),
  directionItem('SE', 'ms-between', [
    'Halfway between south and east is southeast.',
    'It points down and to the right on most maps.',
  ]),
  directionItem('SW', 'ms-between', [
    'Halfway between south and west is southwest.',
    'It points down and to the left on most maps.',
  ]),
  directionItem('NW', 'ms-between', [
    'Halfway between north and west is northwest.',
    'It points up and to the left on most maps.',
  ]),
]

// ── Map key ──────────────────────────────────────────────────────

export const KEY_NAMES: Record<KeySymbol, string> = {
  mountain: 'mountains',
  river: 'a river',
  lake: 'a lake',
  forest: 'a forest',
  city: 'a city',
  capital: 'a capital city',
  road: 'a road',
  border: 'a border',
}

/**
 * Where each thing sits on the practice map (Pine Valley), in map units with y
 * going down. The drawing in TrackVisual uses the same spots.
 */
export const KEYMAP_SPOTS: Record<KeySymbol, [number, number]> = {
  mountain: [45, 32],
  forest: [150, 30],
  river: [62, 82],
  lake: [48, 128],
  capital: [110, 80],
  city: [150, 130],
  road: [131, 106],
  border: [186, 80],
}

/** Things with one clear spot, so "what is north of…?" has one right answer. */
const SPOT_THINGS: KeySymbol[] = ['mountain', 'forest', 'lake', 'capital', 'city']

function keymapDirectionQuestion(symbol: KeySymbol): TrackQuestion | null {
  if (!SPOT_THINGS.includes(symbol)) return null
  const [x0, y0] = KEYMAP_SPOTS[symbol]
  const options = shuffle(SPOT_THINGS.filter((s) => s !== symbol))
  for (const other of options) {
    const [x1, y1] = KEYMAP_SPOTS[other]
    const dir = clearDirection(x1 - x0, y0 - y1, CARDINALS, 25)
    if (!dir) continue
    // The wrong choices must not also be that way from here.
    const wrong = SPOT_THINGS.filter((s) => {
      if (s === symbol || s === other) return false
      const [x2, y2] = KEYMAP_SPOTS[s]
      return clearDirection(x2 - x0, y0 - y2, CARDINALS, 40) !== dir
    }).map((s) => KEY_NAMES[s])
    return {
      prompt: `Use the map key and the compass. What is ${DIR_NAMES[dir]} of ${theThing(symbol)}?`,
      answer: KEY_NAMES[other],
      choices: withChoices(KEY_NAMES[other], wrong, 2),
      visual: { type: 'keymap', showKey: true, compass: true },
      fixed: true,
      explain: `${capitalize(theThing(other))} ${other === 'mountain' ? 'are' : 'is'} ${DIR_NAMES[dir]} of ${theThing(symbol)}.`,
    }
  }
  return null
}

function theThing(symbol: KeySymbol): string {
  return KEY_NAMES[symbol].replace(/^an? /, 'the ').replace(/^mountains$/, 'the mountains')
}

/** What the real thing is, for symbols without a neighbor to ask about on the practice map. */
const KEY_MORE: Partial<Record<KeySymbol, FixedQ>> = {
  river: {
    prompt: 'Which way do rivers flow?',
    answer: 'Downhill, from high land to low land',
    wrong: ['Uphill, from low land to high land', 'Around in a circle', 'Always toward the north'],
  },
  capital: {
    prompt: 'Who works in a capital city?',
    answer: 'The leaders of a state or country',
    wrong: ['Only farmers', 'Only sailors', 'Nobody'],
  },
  road: {
    prompt: 'What do roads connect?',
    answer: 'Towns and cities',
    wrong: ['Clouds', 'Rivers and oceans', 'Mountain tops'],
  },
  border: {
    prompt: 'What is a border?',
    answer: 'Where one state or country ends and the next begins',
    wrong: ['The middle of a country', 'The highest place on a map', 'A road between two cities'],
  },
}

function keyItem(symbol: KeySymbol, teach: string[]): TrackItem {
  const all = Object.values(KEY_NAMES)
  return {
    id: `ms-key-${symbol}`,
    track: 'map-skills',
    unitId: 'ms-key',
    title: capitalize(KEY_NAMES[symbol].replace(/^an? /, '')),
    teach: { lines: teach, visual: { type: 'symbol', symbol } },
    ask(tier: Tier): TrackQuestion {
      if (tier >= 3) {
        const q = keymapDirectionQuestion(symbol)
        if (q) return q
        const more = KEY_MORE[symbol]
        if (more) return fixedQuestion(more)
      }
      if (tier >= 2) {
        return {
          prompt: 'Use the map key. What is inside the circle?',
          answer: KEY_NAMES[symbol],
          choices: withChoices(KEY_NAMES[symbol], all),
          visual: { type: 'keymap', ring: symbol, showKey: true },
          fixed: true,
        }
      }
      return {
        prompt: 'What does this map symbol mean?',
        answer: KEY_NAMES[symbol],
        choices: withChoices(KEY_NAMES[symbol], all),
        visual: { type: 'symbol', symbol },
        fixed: true,
      }
    },
  }
}

const KEY_ITEMS: TrackItem[] = [
  keyItem('mountain', [
    'A map key, also called a legend, tells you what each little picture on a map means.',
    'Brown triangles show mountains.',
  ]),
  keyItem('river', ['A wiggly blue line shows a river.', 'Rivers flow from high land down to lakes and oceans.']),
  keyItem('lake', ['A blue shape with land all around it shows a lake.']),
  keyItem('forest', ['Little green trees show a forest.']),
  keyItem('city', ['A black dot shows a city or a town.']),
  keyItem('capital', [
    'A star shows a capital city.',
    'The capital is where the leaders of a state or country work.',
  ]),
  keyItem('road', ['A red line shows a road. Roads connect towns and cities.']),
  keyItem('border', [
    'A dashed line shows a border.',
    'A border is where one state or country ends and the next one begins.',
  ]),
]

// ── Latitude & longitude ─────────────────────────────────────────

export function latText(lat: number): string {
  const r = Math.round(lat)
  return r === 0 ? '0°' : `${Math.abs(r)}°${r > 0 ? 'N' : 'S'}`
}

export function lonText(lon: number): string {
  const r = Math.round(lon)
  return r === 0 || Math.abs(r) === 180 ? `${Math.abs(r)}°` : `${Math.abs(r)}°${r > 0 ? 'E' : 'W'}`
}

export function coordText([lon, lat]: LonLat): string {
  return `${latText(lat)}, ${lonText(lon)}`
}

/** Wrong-but-tempting coordinates: flipped hemispheres and swapped numbers. */
function coordDistractors([lon, lat]: LonLat): string[] {
  const out = [
    coordText([lon, -lat]),
    coordText([-lon, lat]),
    coordText([-lon, -lat]),
    coordText([lat, lon]),
  ]
  return out.filter((c) => c !== coordText([lon, lat]))
}

function gridDot(step: number): LonLat {
  const lats: number[] = []
  for (let v = -60; v <= 60; v += step) if (v !== 0) lats.push(v)
  const lons: number[] = []
  for (let v = -150; v <= 150; v += step) if (v !== 0) lons.push(v)
  for (;;) {
    const dot: LonLat = [pick(lons), pick(lats)]
    // Swapping the numbers must give a different answer.
    if (Math.abs(dot[0]) !== Math.abs(dot[1])) return dot
  }
}

/** Known places with clear, rounded coordinates (states and countries). */
function coordPlaces(explorer: Explorer | null): { fact: GeoFact; at: LonLat }[] {
  const known = knownPlaces(explorer, ['state', 'country'])
  const pool = known.length >= 8 ? known : FACTS.filter((f) => f.kind === 'country')
  return pool
    .map((fact) => ({ fact, at: placeCoords(fact.id) }))
    .filter((x): x is { fact: GeoFact; at: LonLat } => Boolean(x.at))
}

const HEMI = {
  north: 'the Northern Hemisphere',
  south: 'the Southern Hemisphere',
  east: 'the Eastern Hemisphere',
  west: 'the Western Hemisphere',
}

function hemisphereQuestion(axis: 'ns' | 'ew', tier: Tier, explorer: Explorer | null): TrackQuestion {
  const [a, b] = axis === 'ns' ? [HEMI.north, HEMI.south] : [HEMI.east, HEMI.west]
  const choiceA = capitalize(a.replace('the ', ''))
  const choiceB = capitalize(b.replace('the ', ''))
  const side = (p: LonLat) => (axis === 'ns' ? (p[1] > 0 ? choiceA : choiceB) : p[0] > 0 ? choiceA : choiceB)
  if (tier >= 3) {
    const places = coordPlaces(explorer).filter(({ at }) =>
      axis === 'ns' ? Math.abs(at[1]) >= 6 : Math.abs(at[0]) >= 10 && Math.abs(at[0]) <= 170,
    )
    const p = places.length ? pick(places) : null
    if (p) {
      const word = axis === 'ns' ? 'Northern or Southern' : 'Eastern or Western'
      return {
        prompt: `Is ${placeName(p.fact)} in the ${word} Hemisphere?`,
        answer: side(p.at),
        choices: [choiceA, choiceB],
        explain:
          axis === 'ns'
            ? `${capitalize(placeName(p.fact))} is ${p.at[1] > 0 ? 'north' : 'south'} of the equator.`
            : `${capitalize(placeName(p.fact))} is ${p.at[0] > 0 ? 'east' : 'west'} of the prime meridian.`,
      }
    }
  }
  if (tier >= 2) {
    const dot = gridDot(30)
    return {
      prompt: axis === 'ns' ? 'Is the dot in the Northern or Southern Hemisphere?' : 'Is the dot in the Eastern or Western Hemisphere?',
      answer: side(dot),
      choices: [choiceA, choiceB],
      visual: { type: 'grid', mark: axis === 'ns' ? 'equator' : 'prime', dot },
      fixed: true,
    }
  }
  const halves: (keyof typeof HEMI)[] = axis === 'ns' ? ['north', 'south'] : ['east', 'west']
  const shaded = pick(halves)
  const answer = capitalize(HEMI[shaded].replace('the ', ''))
  return {
    prompt: 'Which hemisphere is shaded?',
    answer,
    choices: [choiceA, choiceB],
    visual: { type: 'grid', mark: shaded },
    fixed: true,
  }
}

const LINE_NAMES = ['the equator', 'the prime meridian', 'a line of latitude', 'a line of longitude']

const LATLONG_ITEMS: TrackItem[] = [
  {
    id: 'ms-ll-equator',
    track: 'map-skills',
    unitId: 'ms-latlong',
    title: 'The equator',
    teach: {
      lines: [
        'The equator is a pretend line around the middle of the Earth.',
        'It is halfway between the North Pole and the South Pole.',
        'Places near the equator are hot all year.',
      ],
      visual: { type: 'grid', mark: 'equator', labels: true },
    },
    ask(tier) {
      if (tier >= 3) {
        return {
          prompt: 'What is the latitude of the equator?',
          answer: '0°',
          choices: withChoices('0°', ['90°N', '45°N', '90°S']),
          fixed: true,
        }
      }
      if (tier === 2) {
        return {
          prompt: 'Which line splits the Earth into a northern half and a southern half?',
          answer: 'the equator',
          choices: withChoices('the equator', ['the prime meridian', 'a line of longitude']),
          fixed: true,
        }
      }
      return {
        prompt: 'What is the line in orange called?',
        answer: 'the equator',
        choices: withChoices('the equator', LINE_NAMES.slice(1, 2)),
        visual: { type: 'grid', mark: 'equator' },
        fixed: true,
      }
    },
  },
  {
    id: 'ms-ll-prime',
    track: 'map-skills',
    unitId: 'ms-latlong',
    title: 'The prime meridian',
    teach: {
      lines: [
        'The prime meridian is a pretend line from the North Pole to the South Pole.',
        'It goes through London, in the United Kingdom.',
        'It splits the Earth into an eastern half and a western half.',
      ],
      visual: { type: 'grid', mark: 'prime', labels: true },
    },
    ask(tier) {
      if (tier >= 3) {
        return {
          prompt: 'What is the longitude of the prime meridian?',
          answer: '0°',
          choices: withChoices('0°', ['90°E', '180°', '90°W']),
          fixed: true,
        }
      }
      if (tier === 2) {
        return {
          prompt: 'Which line splits the Earth into an eastern half and a western half?',
          answer: 'the prime meridian',
          choices: withChoices('the prime meridian', ['the equator', 'a line of latitude']),
          fixed: true,
        }
      }
      return {
        prompt: 'What is the line in orange called?',
        answer: 'the prime meridian',
        choices: withChoices('the prime meridian', ['the equator']),
        visual: { type: 'grid', mark: 'prime' },
        fixed: true,
      }
    },
  },
  {
    id: 'ms-ll-latitude',
    track: 'map-skills',
    unitId: 'ms-latlong',
    title: 'Latitude',
    teach: {
      lines: [
        'Lines of latitude go across the map, from west to east.',
        'They tell you how far north or south of the equator a place is.',
        'A trick: latitude lines lie flat, like the steps of a ladder.',
      ],
      visual: { type: 'grid', mark: 'latitude', labels: true },
    },
    ask(tier) {
      if (tier >= 3) {
        const lat = pick([20, 30, 40, 50, 60])
        const ans = `${lat}°N`
        return {
          prompt: 'Which one is a latitude?',
          answer: ans,
          choices: withChoices(ans, [`${lat}°E`, `${lat}°W`]),
          fixed: true,
          explain: 'A latitude says north or south of the equator.',
        }
      }
      if (tier === 2) {
        return {
          prompt: 'Lines of latitude tell you how far you are from the…',
          answer: 'equator',
          choices: withChoices('equator', ['prime meridian']),
          fixed: true,
        }
      }
      return {
        prompt: 'The orange lines go across the map. What are they called?',
        answer: 'lines of latitude',
        choices: withChoices('lines of latitude', ['lines of longitude']),
        visual: { type: 'grid', mark: 'latitude' },
        fixed: true,
      }
    },
  },
  {
    id: 'ms-ll-longitude',
    track: 'map-skills',
    unitId: 'ms-latlong',
    title: 'Longitude',
    teach: {
      lines: [
        'Lines of longitude go up and down the map, from the North Pole to the South Pole.',
        'They tell you how far east or west of the prime meridian a place is.',
        'A trick: longitude lines are long. They reach from pole to pole.',
      ],
      visual: { type: 'grid', mark: 'longitude', labels: true },
    },
    ask(tier) {
      if (tier >= 3) {
        const lon = pick([20, 40, 70, 100, 120])
        const ans = `${lon}°W`
        return {
          prompt: 'Which one is a longitude?',
          answer: ans,
          choices: withChoices(ans, [`${lon}°N`, `${lon}°S`]),
          fixed: true,
          explain: 'A longitude says east or west of the prime meridian.',
        }
      }
      if (tier === 2) {
        return {
          prompt: 'Lines of longitude tell you how far you are from the…',
          answer: 'prime meridian',
          choices: withChoices('prime meridian', ['equator']),
          fixed: true,
        }
      }
      return {
        prompt: 'The orange lines go from pole to pole. What are they called?',
        answer: 'lines of longitude',
        choices: withChoices('lines of longitude', ['lines of latitude']),
        visual: { type: 'grid', mark: 'longitude' },
        fixed: true,
      }
    },
  },
  {
    id: 'ms-ll-ns',
    track: 'map-skills',
    unitId: 'ms-latlong',
    title: 'Northern & Southern Hemispheres',
    teach: {
      lines: [
        'A hemisphere is half of the Earth.',
        'Everything north of the equator is in the Northern Hemisphere. The United States is there.',
        'Everything south of the equator is in the Southern Hemisphere, like Australia.',
      ],
      visual: { type: 'grid', mark: 'north', labels: true },
    },
    ask: (tier, explorer) => hemisphereQuestion('ns', tier, explorer),
  },
  {
    id: 'ms-ll-ew',
    track: 'map-skills',
    unitId: 'ms-latlong',
    title: 'Eastern & Western Hemispheres',
    teach: {
      lines: [
        'The prime meridian splits the Earth into two more halves.',
        'North and South America are in the Western Hemisphere.',
        'Most of Africa, Asia and Australia are in the Eastern Hemisphere.',
      ],
      visual: { type: 'grid', mark: 'west', labels: true },
    },
    ask: (tier, explorer) => hemisphereQuestion('ew', tier, explorer),
  },
  {
    id: 'ms-ll-poles',
    track: 'map-skills',
    unitId: 'ms-latlong',
    title: 'Degrees and the poles',
    teach: {
      lines: [
        'We measure latitude and longitude in degrees. The little circle means degrees.',
        'The equator is zero degrees.',
        'The North Pole is 90 degrees north, and the South Pole is 90 degrees south.',
      ],
      visual: { type: 'grid', mark: 'poles', labels: true },
    },
    ask(tier) {
      if (tier >= 3) {
        return {
          prompt: 'How many degrees is it from the equator to the North Pole?',
          answer: '90',
          choices: withChoices('90', ['45', '180', '360']),
          fixed: true,
        }
      }
      const north = tier === 1 || Math.random() < 0.5
      return {
        prompt: north ? 'What is the latitude of the North Pole?' : 'What is the latitude of the South Pole?',
        answer: north ? '90°N' : '90°S',
        choices: withChoices(north ? '90°N' : '90°S', ['0°', north ? '90°S' : '90°N', '45°N']),
        visual: { type: 'grid', mark: 'poles' },
        fixed: true,
      }
    },
  },
  {
    id: 'ms-ll-coords',
    track: 'map-skills',
    unitId: 'ms-latlong',
    title: 'Reading coordinates',
    teach: {
      lines: [
        'Latitude and longitude together are called coordinates. They are an address for any spot on Earth.',
        'Say the latitude first, then the longitude.',
        'The dot is at 30 degrees north, 60 degrees west.',
      ],
      visual: { type: 'grid', dot: [-60, 30], labels: true },
    },
    ask(tier, explorer) {
      if (tier >= 3) {
        const places = shuffle(coordPlaces(explorer))
        const target = places[0]
        if (target) {
          const rounded: LonLat = [Math.round(target.at[0] / 10) * 10, Math.round(target.at[1] / 10) * 10]
          // Wrong choices far enough away that the coordinates can tell them apart.
          const others = places
            .slice(1)
            .filter((p) => Math.abs(p.at[0] - target.at[0]) > 25 || Math.abs(p.at[1] - target.at[1]) > 20)
            .slice(0, 3)
            .map((p) => p.fact.name)
          if (others.length >= 2) {
            return {
              prompt: `Which place is near ${coordText(rounded)}?`,
              answer: target.fact.name,
              choices: withChoices(target.fact.name, others),
              visual: { type: 'grid', labels: true },
              explain: `The capital of ${placeName(target.fact)} is near ${coordText(rounded)}.`,
            }
          }
        }
      }
      const dot = gridDot(tier === 1 ? 30 : 15)
      const answer = coordText(dot)
      return {
        prompt: 'Where is the dot? Say the latitude first.',
        answer,
        choices: withChoices(answer, coordDistractors(dot)),
        visual: { type: 'grid', dot, labels: true },
        fixed: true,
      }
    },
  },
]

export const MAP_SKILL_ITEMS: TrackItem[] = [...COMPASS_ITEMS, ...KEY_ITEMS, ...BETWEEN_ITEMS, ...LATLONG_ITEMS]
