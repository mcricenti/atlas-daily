/**
 * Famous landmarks, placed on the map. The Great Wall, the Grand Canyon,
 * Niagara Falls, Uluru, the Great Barrier Reef and other landmarks that are
 * already places in the daily lessons are left out here, so they aren't
 * reviewed twice.
 */
import { FACTS, getFact, type GeoFact } from '../curriculum'
import type { Explorer } from '../../lib/storage'
import { fixedQuestion, placeName, shuffle, withChoices } from './helpers'
import type { LonLat, Tier, TrackItem, TrackQuestion, TrackUnit, Visual } from './types'

export const LANDMARK_UNITS: TrackUnit[] = [
  { id: 'fl-americas', track: 'landmarks', title: 'The Americas', subtitle: 'Statue of Liberty, Machu Picchu and more', icon: '🗽' },
  { id: 'fl-europe', track: 'landmarks', title: 'Europe', subtitle: 'Eiffel Tower, Colosseum and more', icon: '🗼' },
  { id: 'fl-world', track: 'landmarks', title: 'Africa, Asia and Oceania', subtitle: 'Pyramids, Taj Mahal and more', icon: '🕌' },
]

type Landmark = {
  key: string
  name: string
  unitId: string
  /** The country, or the U.S. state, it is in */
  place: string
  at: LonLat
  emoji: string[]
  teach: string[]
  /** One more question about the landmark itself */
  extra: { prompt: string; answer: string; wrong: string[] }
}

export const LANDMARKS: Landmark[] = [
  // ── The Americas ───────────────────────────────────────────────
  {
    key: 'statue-of-liberty',
    name: 'Statue of Liberty',
    unitId: 'fl-americas',
    place: 'us-ny',
    at: [-74.04, 40.69],
    emoji: ['🗽', '🌊', '⛴️'],
    teach: [
      'The Statue of Liberty stands on an island in the harbor of New York City.',
      'It was a gift from France to the United States, and her torch has welcomed ships for more than 100 years.',
    ],
    extra: {
      prompt: 'Which country gave the Statue of Liberty to the United States?',
      answer: 'France',
      wrong: ['Mexico', 'Japan', 'Brazil'],
    },
  },
  {
    key: 'mount-rushmore',
    name: 'Mount Rushmore',
    unitId: 'fl-americas',
    place: 'us-sd',
    at: [-103.46, 43.88],
    emoji: ['🗿', '⛰️', '🇺🇸'],
    teach: [
      'Mount Rushmore is in the Black Hills of South Dakota.',
      'The faces of four presidents are carved into the mountain, each about as tall as a six-story building.',
    ],
    extra: {
      prompt: 'How many presidents’ faces are carved into Mount Rushmore?',
      answer: 'Four',
      wrong: ['Two', 'Ten', 'One'],
    },
  },
  {
    key: 'golden-gate',
    name: 'Golden Gate Bridge',
    unitId: 'fl-americas',
    place: 'us-ca',
    at: [-122.48, 37.82],
    emoji: ['🌉', '🌁', '⛵'],
    teach: [
      'The Golden Gate Bridge crosses the water at the mouth of San Francisco Bay, in California.',
      'Even though it is called golden, it is painted a bright orange-red, so ships can see it in the fog.',
    ],
    extra: {
      prompt: 'What color is the Golden Gate Bridge?',
      answer: 'Orange-red',
      wrong: ['Gold', 'Blue', 'Green'],
    },
  },
  {
    key: 'chichen-itza',
    name: 'Chichén Itzá',
    unitId: 'fl-americas',
    place: 'na-mexico',
    at: [-88.57, 20.68],
    emoji: ['🛕', '🌴', '☀️'],
    teach: [
      'Chichén Itzá is an ancient city in Mexico with a giant stepped pyramid.',
      'It was built by the Maya people more than 1,000 years ago.',
    ],
    extra: {
      prompt: 'Which people built the pyramid at Chichén Itzá?',
      answer: 'The Maya',
      wrong: ['The Romans', 'The Vikings', 'The ancient Egyptians'],
    },
  },
  {
    key: 'machu-picchu',
    name: 'Machu Picchu',
    unitId: 'fl-americas',
    place: 'sa-peru',
    at: [-72.55, -13.16],
    emoji: ['🏔️', '🦙', '☁️'],
    teach: [
      'Machu Picchu is a stone city high in the Andes mountains of Peru.',
      'The Inca built it more than 500 years ago, and llamas still wander around it today.',
    ],
    extra: {
      prompt: 'Which people built Machu Picchu?',
      answer: 'The Inca',
      wrong: ['The Maya', 'The Romans', 'The Vikings'],
    },
  },
  {
    key: 'christ-redeemer',
    name: 'Christ the Redeemer',
    unitId: 'fl-americas',
    place: 'sa-brazil',
    at: [-43.21, -22.95],
    emoji: ['✝️', '⛰️', '🏖️'],
    teach: [
      'Christ the Redeemer is a giant statue with open arms, on a mountain top in Brazil.',
      'It looks out over the city of Rio de Janeiro and its beaches.',
    ],
    extra: {
      prompt: 'Which city does the Christ the Redeemer statue look over?',
      answer: 'Rio de Janeiro',
      wrong: ['Lima', 'Mexico City', 'Buenos Aires'],
    },
  },

  // ── Europe ─────────────────────────────────────────────────────
  {
    key: 'eiffel-tower',
    name: 'Eiffel Tower',
    unitId: 'fl-europe',
    place: 'eu-france',
    at: [2.29, 48.86],
    emoji: ['🗼', '🥐', '🌙'],
    teach: [
      'The Eiffel Tower is an iron tower in Paris, France.',
      'When it was built in 1889, it was the tallest building in the world.',
    ],
    extra: {
      prompt: 'Which city is the Eiffel Tower in?',
      answer: 'Paris',
      wrong: ['London', 'Rome', 'Madrid'],
    },
  },
  {
    key: 'colosseum',
    name: 'Colosseum',
    unitId: 'fl-europe',
    place: 'eu-italy',
    at: [12.49, 41.89],
    emoji: ['🏟️', '🛡️', '🦁'],
    teach: [
      'The Colosseum is a giant stone stadium in Rome, Italy.',
      'Almost 2,000 years ago, crowds of Romans came here to watch gladiators fight.',
    ],
    extra: {
      prompt: 'What did people come to watch at the Colosseum long ago?',
      answer: 'Gladiators fighting',
      wrong: ['Movies', 'Car races', 'Fireworks'],
    },
  },
  {
    key: 'leaning-tower',
    name: 'Leaning Tower of Pisa',
    unitId: 'fl-europe',
    place: 'eu-italy',
    at: [10.4, 43.72],
    emoji: ['🗼', '📐', '🍕'],
    teach: [
      'The Leaning Tower of Pisa is a bell tower in Italy that tips to one side.',
      'It started to lean while it was still being built, because the ground under it is soft.',
    ],
    extra: {
      prompt: 'Why does the Tower of Pisa lean?',
      answer: 'The ground under it is soft',
      wrong: ['The wind pushed it', 'It was built that way on purpose', 'An earthquake bent it'],
    },
  },
  {
    key: 'big-ben',
    name: 'Big Ben',
    unitId: 'fl-europe',
    place: 'eu-uk',
    at: [-0.12, 51.5],
    emoji: ['🕰️', '🔔', '☔'],
    teach: [
      'Big Ben is in London, in the United Kingdom.',
      'People call the whole clock tower Big Ben, but the name really belongs to the giant bell inside.',
    ],
    extra: {
      prompt: 'The name Big Ben really belongs to what?',
      answer: 'A giant bell',
      wrong: ['A king', 'A bridge', 'A river'],
    },
  },
  {
    key: 'stonehenge',
    name: 'Stonehenge',
    unitId: 'fl-europe',
    place: 'eu-uk',
    at: [-1.83, 51.18],
    emoji: ['🪨', '🪨', '🌅'],
    teach: [
      'Stonehenge is a giant ring of standing stones in the south of England, in the United Kingdom.',
      'People began building it about 5,000 years ago. Nobody knows for sure what it was for.',
    ],
    extra: {
      prompt: 'About how old is Stonehenge?',
      answer: 'About 5,000 years old',
      wrong: ['About 50 years old', 'About 200 years old', 'About a million years old'],
    },
  },
  {
    key: 'parthenon',
    name: 'Parthenon',
    unitId: 'fl-europe',
    place: 'eu-greece',
    at: [23.73, 37.97],
    emoji: ['🏛️', '🫒', '☀️'],
    teach: [
      'The Parthenon is a temple on a hill above Athens, in Greece.',
      'The ancient Greeks built it from white marble about 2,500 years ago.',
    ],
    extra: {
      prompt: 'Which city is the Parthenon in?',
      answer: 'Athens',
      wrong: ['Rome', 'Paris', 'Cairo'],
    },
  },

  // ── Africa, Asia and Oceania ───────────────────────────────────
  {
    key: 'pyramids',
    name: 'Pyramids of Giza',
    unitId: 'fl-world',
    place: 'af-egypt',
    at: [31.13, 29.98],
    emoji: ['🔺', '🐫', '☀️'],
    teach: [
      'The Pyramids of Giza are in Egypt, near the city of Cairo.',
      'They were built about 4,500 years ago as tombs for Egyptian kings, called pharaohs.',
      'The biggest one was the tallest building in the world for almost 4,000 years.',
    ],
    extra: {
      prompt: 'Who were the Pyramids of Giza built for?',
      answer: 'Egyptian kings called pharaohs',
      wrong: ['Roman soldiers', 'Viking sailors', 'Greek athletes'],
    },
  },
  {
    key: 'taj-mahal',
    name: 'Taj Mahal',
    unitId: 'fl-world',
    place: 'as-india',
    at: [78.04, 27.18],
    emoji: ['🕌', '🌺', '💧'],
    teach: [
      'The Taj Mahal is in the city of Agra, in India.',
      'An emperor built it from shining white marble, in memory of his wife.',
    ],
    extra: {
      prompt: 'What is the Taj Mahal made of?',
      answer: 'White marble',
      wrong: ['Red brick', 'Ice', 'Wood'],
    },
  },
  {
    key: 'petra',
    name: 'Petra',
    unitId: 'fl-world',
    place: 'as-jordan',
    at: [35.44, 30.33],
    emoji: ['🏜️', '🐪', '🪨'],
    teach: [
      'Petra is an ancient city in Jordan, carved right into pink rock cliffs.',
      'It was built more than 2,000 years ago, and its buildings have doors and columns cut from the rock.',
    ],
    extra: {
      prompt: 'What are Petra’s buildings carved into?',
      answer: 'Rock cliffs',
      wrong: ['Ice', 'Giant trees', 'Sand castles'],
    },
  },
  {
    key: 'angkor-wat',
    name: 'Angkor Wat',
    unitId: 'fl-world',
    place: 'as-cambodia',
    at: [103.87, 13.41],
    emoji: ['🛕', '🌴', '🐒'],
    teach: [
      'Angkor Wat is a huge stone temple in Cambodia.',
      'It is the biggest religious building in the world, and it appears on Cambodia’s flag.',
    ],
    extra: {
      prompt: 'Angkor Wat is the biggest what in the world?',
      answer: 'Religious building',
      wrong: ['Bridge', 'Castle', 'Stadium'],
    },
  },
  {
    key: 'burj-khalifa',
    name: 'Burj Khalifa',
    unitId: 'fl-world',
    place: 'as-uae',
    at: [55.27, 25.2],
    emoji: ['🏙️', '🏜️', '✨'],
    teach: [
      'The Burj Khalifa is in Dubai, in the United Arab Emirates.',
      'It is the tallest building in the world, more than half a mile high.',
    ],
    extra: {
      prompt: 'What is special about the Burj Khalifa?',
      answer: 'It is the tallest building in the world',
      wrong: ['It is the oldest building in the world', 'It is made of ice', 'It floats on the sea'],
    },
  },
  {
    key: 'sydney-opera-house',
    name: 'Sydney Opera House',
    unitId: 'fl-world',
    place: 'wr-australia',
    at: [151.22, -33.86],
    emoji: ['🎭', '⛵', '🦘'],
    teach: [
      'The Sydney Opera House sits on the harbor in Sydney, Australia.',
      'Its white roofs look like the sails of a ship.',
    ],
    extra: {
      prompt: 'What does the roof of the Sydney Opera House look like?',
      answer: 'The sails of a ship',
      wrong: ['A crown', 'A big hat', 'An egg'],
    },
  },
]

function box(l: Landmark, state: boolean): [number, number, number, number] {
  const [lon, lat] = l.at
  const w = state ? 14 : 34
  const h = state ? 9 : 22
  return [lon - w / 2, lat + h / 2, lon + w / 2, lat - h / 2]
}

function landmarkVisual(l: Landmark, fills: boolean): Visual {
  const isState = l.place.startsWith('us-')
  return {
    type: 'world',
    box: box(l, isState),
    at: l.at,
    style: 'point',
    fills: fills ? [l.place] : undefined,
    center: l.at[0] > 120 ? 150 : 0,
  }
}

/** Other places of the same kind for wrong choices: known ones first, never one with the same landmark. */
function otherPlaces(place: GeoFact, explorer: Explorer | null): string[] {
  const sameKind = FACTS.filter((f) => f.kind === place.kind && f.id !== place.id)
  const known = new Set(explorer?.introduced ?? [])
  const near = sameKind.filter((f) => f.region === place.region)
  return [
    ...shuffle(sameKind.filter((f) => known.has(f.id))),
    ...shuffle(near),
    ...shuffle(sameKind),
  ]
    .map((f) => f.name)
    .slice(0, 6)
}

function landmarkItem(l: Landmark): TrackItem {
  const place = getFact(l.place)!
  const what = place.kind === 'state' ? 'state' : 'country'
  return {
    id: `fl-${l.key}`,
    track: 'landmarks',
    unitId: l.unitId,
    title: l.name,
    teach: { lines: l.teach, visual: landmarkVisual(l, true) },
    ask(tier: Tier, explorer: Explorer | null): TrackQuestion {
      const the = /^(Statue|Golden|Eiffel|Colosseum|Leaning|Parthenon|Pyramids|Taj|Burj|Sydney)/.test(l.name) ? 'the ' : ''
      if (tier === 2) {
        // Which landmark is in this place? Wrong choices are landmarks somewhere else.
        const others = LANDMARKS.filter((o) => o.place !== l.place).map((o) => o.name)
        return {
          prompt: `Which of these landmarks is in ${placeName(place)}?`,
          answer: l.name,
          choices: withChoices(l.name, others),
          fixed: true,
        }
      }
      if (tier === 3 && Math.random() < 0.5) return fixedQuestion(l.extra)
      const others = otherPlaces(place, explorer)
      return {
        prompt: `Which ${what} is ${the}${l.name} in?`,
        answer: place.name,
        choices: withChoices(place.name, others),
        visual: tier === 1 ? landmarkVisual(l, false) : undefined,
        fixed: true,
        explain: tier === 1 ? undefined : `${the ? 'The ' : ''}${l.name} is in ${placeName(place)}.`,
      }
    },
  }
}

export const LANDMARK_ITEMS: TrackItem[] = LANDMARKS.map(landmarkItem)

/** For tests: every place the landmarks point at. */
export const LANDMARK_PLACE_IDS = LANDMARKS.map((l) => l.place)
