/**
 * Physical geography: great rivers, mountain ranges, deserts and biomes.
 * Questions are asked through the places a child already knows ("The Andes
 * are in which of these countries?"), falling back to continents early on.
 * Facts here are written for children and rounded on purpose.
 */
import { FACTS, getFact, type GeoFact } from '../curriculum'
import { WORLD_PLACES } from '../geo/worldCoords'
import type { Explorer } from '../../lib/storage'
import { capitalize, fixedQuestion, knownPlaces, pick, placeName, withChoices, type FixedQ } from './helpers'
import type { BiomeId, LonLat, Tier, TrackItem, TrackQuestion, TrackUnit, Visual } from './types'

export const PHYSICAL_UNITS: TrackUnit[] = [
  {
    id: 'pg-rivers',
    track: 'physical',
    title: 'Great rivers',
    subtitle: 'Which countries the big rivers flow through',
    icon: '🌊',
  },
  {
    id: 'pg-ranges',
    track: 'physical',
    title: 'Mountain ranges',
    subtitle: 'The Rockies, the Andes, the Himalayas and more',
    icon: '⛰️',
  },
  {
    id: 'pg-deserts',
    track: 'physical',
    title: 'Deserts',
    subtitle: 'The driest places on Earth',
    icon: '🏜️',
  },
  {
    id: 'pg-biomes',
    track: 'physical',
    title: 'Biomes',
    subtitle: 'Rainforest, desert, grassland, tundra and more',
    icon: '🌴',
    starterFirst: true,
  },
]

export type Feature = {
  key: string
  name: string
  kind: 'river' | 'range' | 'desert'
  /** Countries it is in, as fact ids */
  countries: string[]
  /** U.S. states it is in, as fact ids */
  states?: string[]
  continent: string
  box: [number, number, number, number]
  line?: LonLat[]
  area?: LonLat[]
  teach: string[]
}

/** River courses come from the tours' map data, so both draw the same line. */
function riverCourse(id: string) {
  const p = WORLD_PLACES[id]
  return { line: p?.line ?? [], box: p?.box ?? [-180, 85, 180, -60] as [number, number, number, number] }
}

const RIVERS: Feature[] = [
  {
    key: 'nile',
    name: 'Nile River',
    kind: 'river',
    countries: ['af-egypt', 'af-sudan', 'af-south-sudan', 'af-uganda'],
    continent: 'cont-af',
    ...riverCourse('river-nile'),
    teach: [
      'The Nile is one of the longest rivers in the world.',
      'It flows north through Uganda, South Sudan, Sudan and Egypt, into the Mediterranean Sea.',
      'Long ago, the people of ancient Egypt farmed along its banks.',
    ],
  },
  {
    key: 'amazon',
    name: 'Amazon River',
    kind: 'river',
    countries: ['sa-peru', 'sa-colombia', 'sa-brazil'],
    continent: 'cont-sa',
    ...riverCourse('river-amazon'),
    teach: [
      'The Amazon carries more water than any other river on Earth.',
      'It starts high in the mountains of Peru and flows east across Brazil to the Atlantic Ocean.',
    ],
  },
  {
    key: 'mississippi',
    name: 'Mississippi River',
    kind: 'river',
    countries: ['na-usa'],
    states: ['us-mn', 'us-wi', 'us-ia', 'us-il', 'us-mo', 'us-ky', 'us-tn', 'us-ar', 'us-ms', 'us-la'],
    continent: 'cont-na',
    ...riverCourse('river-mississippi'),
    teach: [
      'The Mississippi is the biggest river in the United States.',
      'It starts in Minnesota and flows south past ten states to the Gulf of Mexico.',
    ],
  },
  {
    key: 'yangtze',
    name: 'Yangtze River',
    kind: 'river',
    countries: ['as-china'],
    continent: 'cont-as',
    ...riverCourse('river-yangtze'),
    teach: [
      'The Yangtze is the longest river in Asia.',
      'It flows all the way across China, from the high mountains to the sea.',
    ],
  },
  {
    key: 'ganges',
    name: 'Ganges River',
    kind: 'river',
    countries: ['as-india', 'as-bangladesh'],
    continent: 'cont-as',
    ...riverCourse('river-ganges'),
    teach: [
      'The Ganges starts in the Himalaya mountains.',
      'It flows across northern India and Bangladesh to the Bay of Bengal.',
    ],
  },
  {
    key: 'danube',
    name: 'Danube River',
    kind: 'river',
    countries: [
      'eu-germany', 'eu-austria', 'eu-slovakia', 'eu-hungary', 'eu-croatia',
      'eu-serbia', 'eu-romania', 'eu-bulgaria', 'eu-moldova', 'eu-ukraine',
    ],
    continent: 'cont-eu',
    ...riverCourse('river-danube'),
    teach: [
      'The Danube flows through more countries than any other river: ten of them!',
      'It starts in Germany and flows east through Austria and Hungary to the Black Sea.',
      'Four capital cities sit on its banks, including Vienna and Budapest.',
    ],
  },
  {
    key: 'congo',
    name: 'Congo River',
    kind: 'river',
    countries: ['af-dr-congo', 'af-congo', 'af-angola'],
    continent: 'cont-af',
    ...riverCourse('river-congo'),
    teach: [
      'The Congo is the deepest river in the world.',
      'It curves through the rainforest of central Africa and crosses the equator twice.',
    ],
  },
  {
    key: 'volga',
    name: 'Volga River',
    kind: 'river',
    countries: ['eu-russia'],
    continent: 'cont-eu',
    ...riverCourse('river-volga'),
    teach: [
      'The Volga is the longest river in Europe.',
      'It flows through Russia, south to the Caspian Sea.',
    ],
  },
]

const RANGES: Feature[] = [
  {
    key: 'rockies',
    name: 'Rocky Mountains',
    kind: 'range',
    countries: ['na-usa', 'na-canada'],
    states: ['us-mt', 'us-wy', 'us-co', 'us-id', 'us-ut', 'us-nm'],
    continent: 'cont-na',
    box: [-138, 63, -94, 30],
    line: [[-128, 59], [-122, 55], [-117, 51.5], [-114, 48.5], [-111, 45.5], [-108, 42.5], [-106, 39], [-105.7, 35.5]],
    teach: [
      'The Rocky Mountains run down the western side of North America.',
      'They stretch from Canada through states like Montana, Wyoming and Colorado.',
    ],
  },
  {
    key: 'appalachians',
    name: 'Appalachian Mountains',
    kind: 'range',
    countries: ['na-usa', 'na-canada'],
    states: ['us-ga', 'us-tn', 'us-nc', 'us-va', 'us-wv', 'us-ky', 'us-pa', 'us-ny', 'us-vt', 'us-nh', 'us-me'],
    continent: 'cont-na',
    box: [-94, 50, -60, 30],
    line: [[-85, 34], [-83, 35.6], [-81, 37], [-79.5, 38.5], [-77.5, 40.5], [-75, 42], [-72.8, 44], [-70.5, 45.5], [-67, 47.5]],
    teach: [
      'The Appalachian Mountains run along the eastern side of the United States.',
      'They are very old, so wind and rain have worn them down into gentle, rounded hills.',
    ],
  },
  {
    key: 'andes',
    name: 'Andes Mountains',
    kind: 'range',
    countries: ['sa-venezuela', 'sa-colombia', 'sa-ecuador', 'sa-peru', 'sa-bolivia', 'sa-chile', 'sa-argentina'],
    continent: 'cont-sa',
    box: [-100, 14, -46, -56],
    line: [[-72, 9], [-75.5, 4], [-78.5, -1], [-77, -9], [-72, -15], [-68.5, -21], [-68.8, -27], [-70, -33], [-71.5, -41], [-73, -49]],
    teach: [
      'The Andes are the longest mountain range on land.',
      'They run all the way down the western side of South America, through seven countries.',
    ],
  },
  {
    key: 'alps',
    name: 'Alps',
    kind: 'range',
    countries: ['eu-france', 'eu-switzerland', 'eu-italy', 'eu-austria', 'eu-germany', 'eu-slovenia', 'eu-liechtenstein'],
    continent: 'cont-eu',
    box: [-4, 53, 24, 39],
    line: [[6, 44.2], [7, 45.8], [8.5, 46.3], [10.5, 46.6], [12.5, 47], [14.5, 47.2], [16, 47.6]],
    teach: [
      'The Alps are the biggest mountains in Europe.',
      'They curve across Switzerland, Austria, France and Italy. People come from all over to ski there.',
    ],
  },
  {
    key: 'himalayas',
    name: 'Himalayas',
    kind: 'range',
    countries: ['as-nepal', 'as-india', 'as-china', 'as-bhutan', 'as-pakistan'],
    continent: 'cont-as',
    box: [60, 42, 104, 16],
    line: [[73, 35.5], [76.5, 33], [79.5, 31], [82.5, 29.5], [85.5, 28], [88.5, 27.7], [91.5, 27.8], [95, 29]],
    teach: [
      'The Himalayas are the highest mountains on Earth.',
      'Mount Everest, the tallest mountain of all, is here, on the border of Nepal and China.',
    ],
  },
  {
    key: 'urals',
    name: 'Ural Mountains',
    kind: 'range',
    countries: ['eu-russia', 'as-kazakhstan'],
    continent: 'cont-eu',
    box: [38, 72, 82, 44],
    line: [[65, 68], [60, 64], [59, 60], [59, 56.5], [58.5, 53], [58.5, 50]],
    teach: [
      'The Ural Mountains run from north to south across Russia.',
      'Many maps use them as the line between Europe and Asia.',
    ],
  },
  {
    key: 'atlas',
    name: 'Atlas Mountains',
    kind: 'range',
    countries: ['af-morocco', 'af-algeria', 'af-tunisia'],
    continent: 'cont-af',
    box: [-16, 41, 18, 25],
    line: [[-9.5, 30.5], [-7, 31.5], [-4.5, 32.8], [-1.5, 34], [2, 35], [5.5, 35.5], [9, 36.2]],
    teach: [
      'The Atlas Mountains are in northwest Africa, in Morocco, Algeria and Tunisia.',
      'They stand between the Mediterranean Sea and the Sahara Desert.',
    ],
  },
]

const DESERTS: Feature[] = [
  {
    key: 'sahara',
    name: 'Sahara Desert',
    kind: 'desert',
    countries: ['af-egypt', 'af-libya', 'af-algeria', 'af-morocco', 'af-mali', 'af-niger', 'af-chad', 'af-sudan', 'af-mauritania', 'af-tunisia'],
    continent: 'cont-af',
    box: [-22, 40, 42, 6],
    area: [[-16, 27], [-9, 31], [0, 32], [10, 31.5], [20, 30.5], [30, 29.5], [33, 25], [33, 18], [24, 16], [14, 16], [4, 17], [-6, 17], [-14, 18], [-16, 22]],
    teach: [
      'The Sahara is the biggest hot desert in the world. It covers most of northern Africa.',
      'It stretches across Egypt, Libya, Algeria and seven more countries. Some of its sand dunes are as tall as skyscrapers.',
    ],
  },
  {
    key: 'arabian',
    name: 'Arabian Desert',
    kind: 'desert',
    countries: ['as-saudi', 'as-yemen', 'as-oman', 'as-uae'],
    continent: 'cont-as',
    box: [28, 36, 64, 10],
    area: [[37, 29], [42, 29.5], [48, 28], [52, 24], [56, 22], [56, 18], [50, 17], [44, 17], [41, 20], [38, 25]],
    teach: [
      'The Arabian Desert covers most of the Arabian Peninsula in Asia.',
      'Most of it is in Saudi Arabia. Camels can walk for days there without a drink.',
    ],
  },
  {
    key: 'gobi',
    name: 'Gobi Desert',
    kind: 'desert',
    countries: ['as-mongolia', 'as-china'],
    continent: 'cont-as',
    box: [82, 52, 124, 34],
    area: [[94, 44], [99, 45.5], [105, 45], [111, 44.5], [114, 43], [111, 41], [105, 40.5], [99, 41], [95, 42]],
    teach: [
      'The Gobi Desert is in Mongolia and China.',
      'It is a cold desert: it can snow there in winter. Scientists have found dinosaur eggs in it.',
    ],
  },
  {
    key: 'kalahari',
    name: 'Kalahari Desert',
    kind: 'desert',
    countries: ['af-botswana', 'af-namibia', 'af-south-africa'],
    continent: 'cont-af',
    box: [6, -10, 36, -34],
    area: [[19.5, -18.5], [24.5, -19], [26.5, -22], [25.5, -25.5], [22, -27.5], [19, -26.5], [18.5, -22]],
    teach: [
      'The Kalahari Desert is in southern Africa.',
      'Most of it is in Botswana and Namibia. Meerkats and lions live there.',
    ],
  },
  {
    key: 'atacama',
    name: 'Atacama Desert',
    kind: 'desert',
    countries: ['sa-chile'],
    continent: 'cont-sa',
    box: [-84, -10, -56, -34],
    area: [[-70.4, -18.5], [-69.3, -19.5], [-68.8, -23], [-69.2, -26.5], [-70.3, -28.5], [-71, -26], [-70.6, -22]],
    teach: [
      'The Atacama Desert is in Chile, between the Andes and the Pacific Ocean.',
      'It is the driest place on Earth that is not frozen. Some spots have never had rain that anyone measured.',
    ],
  },
  {
    key: 'mojave',
    name: 'Mojave Desert',
    kind: 'desert',
    countries: ['na-usa'],
    states: ['us-ca', 'us-nv', 'us-az'],
    continent: 'cont-na',
    box: [-126, 42, -106, 30],
    area: [[-118.5, 35.2], [-117, 36.3], [-115.5, 36.8], [-114, 36.3], [-114.2, 35], [-115.5, 34], [-117.5, 34.3]],
    teach: [
      'The Mojave Desert is in the southwestern United States, mostly in California and Nevada.',
      'Death Valley is there. It is the hottest place ever measured on Earth.',
    ],
  },
]

const FEATURE_WORD: Record<Feature['kind'], { what: string; verb: string; title: string }> = {
  river: { what: 'river', verb: 'flows through', title: 'Which river is this?' },
  range: { what: 'mountain range', verb: 'are in', title: 'Which mountain range is this?' },
  desert: { what: 'desert', verb: 'is in', title: 'Which desert is this?' },
}

function featureVisual(f: Feature, withFills: boolean): Visual {
  return {
    type: 'world',
    box: f.box,
    line: f.line,
    area: f.area,
    style: f.kind,
    fills: withFills ? f.countries : undefined,
  }
}

/** "the Alps", "the Nile River" */
function theFeature(f: Feature): string {
  return `the ${f.name}`
}

/**
 * The places this feature is in that the child knows, and other known places
 * of the same kind to use as wrong choices. States come first for U.S. features.
 */
function tieIn(f: Feature, explorer: Explorer | null) {
  const known = knownPlaces(explorer, ['state', 'country'])
  const knownIds = new Set(known.map((k) => k.id))
  for (const ids of [f.states ?? [], f.countries]) {
    const inside = ids.filter((id) => knownIds.has(id)).map((id) => getFact(id)!)
    if (!inside.length) continue
    const kind = inside[0].kind
    const others = known.filter((k) => k.kind === kind && !ids.includes(k.id))
    // Not enough known wrong choices yet: borrow nearby places of the same kind.
    const borrowed = FACTS.filter(
      (k) => k.kind === kind && !ids.includes(k.id) && k.region === inside[0].region && !knownIds.has(k.id),
    )
    return { inside, others: others.length >= 3 ? others : [...others, ...borrowed], kind }
  }
  return null
}

function featureItem(f: Feature, all: Feature[], unitId: string): TrackItem {
  const words = FEATURE_WORD[f.kind]
  const sameKind = all.filter((o) => o.kind === f.kind && o.key !== f.key)
  return {
    id: `pg-${f.key}`,
    track: 'physical',
    unitId,
    title: f.name,
    teach: { lines: f.teach, visual: featureVisual(f, true) },
    ask(tier: Tier, explorer: Explorer | null): TrackQuestion {
      if (tier >= 2) {
        const tie = tieIn(f, explorer)
        if (tie && tier === 2) {
          const answer = pick(tie.inside)
          const what = tie.kind === 'state' ? 'states' : 'countries'
          return {
            prompt: `${capitalize(theFeature(f))} ${words.verb} which of these ${what}?`,
            answer: answer.name,
            alsoRight: (tie.kind === 'state' ? (f.states ?? []) : f.countries).map((id) => getFact(id)?.name ?? '').filter(Boolean),
            choices: withChoices(answer.name, tie.others.map((o) => o.name)),
            visual: featureVisual(f, false),
            fixed: true,
            explain: `${capitalize(theFeature(f))} ${words.verb} ${namesList(f, tie.kind)}.`,
          }
        }
        if (tie) {
          const place = pick(tie.inside)
          const wrong = sameKind.filter((o) => !(o.states ?? []).includes(place.id) && !o.countries.includes(place.id))
          return {
            prompt: `Which ${words.what} ${f.kind === 'river' ? 'flows through' : 'is in'} ${placeName(place)}?`,
            answer: f.name,
            choices: withChoices(f.name, wrong.map((o) => o.name)),
            explain: `${capitalize(theFeature(f))} ${words.verb} ${placeName(place)}.`,
          }
        }
        // Early on, before many countries are known: which continent?
        const continent = getFact(f.continent)!
        const continents = FACTS.filter((c) => c.kind === 'continent').map((c) => c.name)
        return {
          prompt: `Which continent ${f.kind === 'range' ? 'are' : 'is'} ${theFeature(f)} in?`,
          answer: continent.name,
          choices: withChoices(continent.name, continents),
          visual: featureVisual(f, false),
          fixed: true,
        }
      }
      return {
        prompt: words.title,
        answer: f.name,
        choices: withChoices(f.name, sameKind.map((o) => o.name)),
        visual: featureVisual(f, false),
        fixed: true,
      }
    },
  }
}

function namesList(f: Feature, kind: GeoFact['kind']): string {
  const ids = kind === 'state' ? (f.states ?? []) : f.countries
  const names = ids.map((id) => getFact(id)).filter(Boolean).map((x) => placeName(x as GeoFact))
  if (names.length > 4) return `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

// ── Biomes ───────────────────────────────────────────────────────

type Biome = {
  id: BiomeId
  name: string
  describe: string
  /** Places with a lot of this biome, as fact ids */
  examples: string[]
  /** What lives or grows there, asked now and then instead of where it is */
  more: FixedQ
  teach: string[]
}

export const BIOMES: Biome[] = [
  {
    id: 'rainforest',
    name: 'Rainforest',
    describe: 'Which biome is hot and very rainy, with tall trees and more animals than anywhere else?',
    examples: ['sa-brazil', 'af-dr-congo', 'as-indonesia', 'sa-peru'],
    more: { prompt: 'What lives in the tall trees of a rainforest?', answer: 'Monkeys, parrots and frogs', wrong: ['Polar bears', 'Camels', 'Caribou'] },
    teach: [
      'A biome is a big area with its own weather, plants and animals.',
      'A rainforest is hot and wet all year. Its tall trees are home to monkeys, parrots and frogs.',
      'The biggest one is the Amazon rainforest in Brazil.',
    ],
  },
  {
    id: 'desert',
    name: 'Desert',
    describe: 'Which biome gets almost no rain, so only tough plants like cactuses grow?',
    examples: ['af-egypt', 'as-saudi', 'af-libya', 'us-nv', 'us-az'],
    more: { prompt: 'How do cactuses live in a dry desert?', answer: 'They store water', wrong: ['They move to the sea', 'They drink snow all year', 'They hide under the ground'] },
    teach: [
      'A desert gets very little rain.',
      'Plants like cactuses store water, and many animals hide from the heat in the day.',
      'Not all deserts are hot. Some are cold!',
    ],
  },
  {
    id: 'grassland',
    name: 'Grassland',
    describe: 'Which biome is wide and flat and covered in grass, with only a few trees?',
    examples: ['af-kenya', 'af-tanzania', 'sa-argentina', 'us-ks', 'us-ne'],
    more: { prompt: 'Which animals live on the African savanna?', answer: 'Zebras, lions and elephants', wrong: ['Penguins', 'Polar bears', 'Moose'] },
    teach: [
      'A grassland is wide, flat land covered in grass, with only a few trees.',
      'In Africa it is called the savanna, where zebras, lions and elephants live.',
      'The Great Plains in the middle of the United States were once a giant grassland.',
    ],
  },
  {
    id: 'tundra',
    name: 'Tundra',
    describe: 'Which biome is cold and treeless, with ground that stays frozen under the surface?',
    examples: ['na-canada', 'us-ak', 'wr-iceland'],
    more: { prompt: 'What is it like under the ground in the tundra?', answer: 'Frozen all year', wrong: ['Hot and sandy', 'Full of tree roots', 'Full of lava'] },
    teach: [
      'The tundra is cold, flat land near the top of the world, where no trees can grow.',
      'Under the ground it stays frozen all year. Caribou and arctic foxes live there.',
    ],
  },
  {
    id: 'taiga',
    name: 'Taiga',
    describe: 'Which biome is a huge snowy forest of pine and spruce trees?',
    examples: ['eu-russia', 'na-canada', 'eu-finland', 'eu-sweden'],
    more: { prompt: 'Which trees grow in the taiga?', answer: 'Pine and spruce trees', wrong: ['Palm trees', 'Banana plants', 'Cactuses'] },
    teach: [
      'The taiga is a giant snowy forest of pine and spruce trees.',
      'It is the biggest biome on land. It stretches across Russia and Canada. Moose and bears live there.',
    ],
  },
  {
    id: 'polar',
    name: 'Polar ice',
    describe: 'Which biome is covered in thick ice and snow all year, near the North and South Poles?',
    examples: ['cont-an', 'wr-greenland'],
    more: { prompt: 'Which continent is almost all ice?', answer: 'Antarctica', wrong: ['Africa', 'Europe', 'Australia'] },
    teach: [
      'Near the North and South Poles, thick ice covers the land all year.',
      'Antarctica is almost all ice. Penguins live there, and polar bears live in the far north.',
    ],
  },
]

function biomeItem(b: Biome): TrackItem {
  const names = BIOMES.map((x) => x.name)
  return {
    id: `pg-biome-${b.id}`,
    track: 'physical',
    unitId: 'pg-biomes',
    title: b.name,
    teach: { lines: b.teach, visual: { type: 'biome', biome: b.id } },
    ask(tier: Tier, explorer: Explorer | null): TrackQuestion {
      if (tier >= 3) {
        if (Math.random() < 0.5) return fixedQuestion(b.more)
        const known = new Set(explorer?.introduced ?? [])
        const place = b.examples.map((id) => getFact(id)).find((x) => x && known.has(x.id))
        // Only ask about places that belong to one biome in these examples.
        if (place && !BIOMES.some((o) => o.id !== b.id && o.examples.includes(place.id))) {
          return {
            prompt: `Which biome covers a lot of ${placeName(place)}?`,
            answer: b.name,
            choices: withChoices(b.name, names),
            explain: `${capitalize(placeName(place))} has a lot of ${b.name.toLowerCase()}.`,
          }
        }
        return fixedQuestion(b.more)
      }
      if (tier >= 2) {
        return { prompt: b.describe, answer: b.name, choices: withChoices(b.name, names), fixed: true }
      }
      return {
        prompt: 'Which biome is this?',
        answer: b.name,
        choices: withChoices(b.name, names),
        visual: { type: 'biome', biome: b.id },
        fixed: true,
      }
    },
  }
}

const ALL_FEATURES = [...RIVERS, ...RANGES, ...DESERTS]

/** The river, range or desert behind a card like `pg-nile`. */
export function featureForCard(cardId: string): Feature | undefined {
  return ALL_FEATURES.find((f) => `pg-${f.key}` === cardId)
}

export const PHYSICAL_ITEMS: TrackItem[] = [
  ...RIVERS.map((f) => featureItem(f, ALL_FEATURES, 'pg-rivers')),
  ...RANGES.map((f) => featureItem(f, ALL_FEATURES, 'pg-ranges')),
  ...DESERTS.map((f) => featureItem(f, ALL_FEATURES, 'pg-deserts')),
  ...BIOMES.map(biomeItem),
]

/** For tests: every place id the features and biomes point at. */
export const PHYSICAL_PLACE_IDS: string[] = [
  ...ALL_FEATURES.flatMap((f) => [...f.countries, ...(f.states ?? []), f.continent]),
  ...BIOMES.flatMap((b) => b.examples),
]
