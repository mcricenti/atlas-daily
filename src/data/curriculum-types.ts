export type FactKind =
  | 'state'
  | 'province'
  | 'country'
  | 'continent'
  | 'ocean'
  | 'river'
  | 'mountain'
  | 'landmark'

/** Kinds with their own outline and borders on a map: states, provinces and countries. */
export function hasBorders(kind: FactKind): kind is 'state' | 'province' | 'country' {
  return kind === 'state' || kind === 'province' || kind === 'country'
}

export type GeoFact = {
  id: string
  kind: FactKind
  name: string
  capital?: string
  /** Approximate total population (people) */
  population?: number
  region: string
  unitId: string
  clue: string
  neighbors?: string[]
  /** Approximate map pin for stylized atlas (0–100 x/y) */
  pin?: { x: number; y: number }
}

export type Unit = {
  id: string
  title: string
  subtitle: string
  order: number
  theme: string
  unlockAfter?: string
  /** Starter-track units borrow places from other units instead of owning them */
  factIds?: string[]
  /** The starter track for younger explorers (ages 4–6) */
  starter?: boolean
}

export const UNITS: Unit[] = [
  {
    id: 'us-northeast',
    title: 'U.S. Northeast',
    subtitle: 'States & capitals near the Atlantic',
    order: 1,
    theme: 'United States',
  },
  {
    id: 'us-southeast',
    title: 'U.S. Southeast',
    subtitle: 'Warm coasts and Appalachian foothills',
    order: 2,
    theme: 'United States',
    unlockAfter: 'us-northeast',
  },
  {
    id: 'us-midwest',
    title: 'U.S. Midwest',
    subtitle: 'Great Lakes and prairie states',
    order: 3,
    theme: 'United States',
    unlockAfter: 'us-southeast',
  },
  {
    id: 'us-southwest',
    title: 'U.S. Southwest',
    subtitle: 'Deserts, canyons, and borderlands',
    order: 4,
    theme: 'United States',
    unlockAfter: 'us-midwest',
  },
  {
    id: 'us-west',
    title: 'U.S. West',
    subtitle: 'Pacific coast and mountain states',
    order: 5,
    theme: 'United States',
    unlockAfter: 'us-southwest',
  },
  {
    id: 'canada-provinces',
    title: 'Canada: Provinces',
    subtitle: 'The ten provinces of Canada & their capitals',
    order: 6,
    theme: 'Canada',
    unlockAfter: 'us-west',
  },
  {
    id: 'world-basics',
    title: 'Continents & Oceans',
    subtitle: 'The seven continents and five oceans',
    order: 7,
    theme: 'World',
    unlockAfter: 'canada-provinces',
  },
  {
    id: 'north-america',
    title: 'North America',
    subtitle: 'Countries & capitals of our continent',
    order: 8,
    theme: 'Continents',
    unlockAfter: 'world-basics',
  },
  {
    id: 'caribbean',
    title: 'Caribbean Islands',
    subtitle: 'Small island nations of the eastern Caribbean',
    order: 9,
    theme: 'Continents',
    unlockAfter: 'north-america',
  },
  {
    id: 'south-america',
    title: 'South America',
    subtitle: 'Andes, Amazon, and Atlantic coasts',
    order: 10,
    theme: 'Continents',
    unlockAfter: 'caribbean',
  },
  {
    id: 'europe',
    title: 'Europe',
    subtitle: 'Countries & capitals across Europe',
    order: 11,
    theme: 'Continents',
    unlockAfter: 'south-america',
  },
  {
    id: 'europe-north-central',
    title: 'Northern & Central Europe',
    subtitle: 'Baltic, Nordic, and tiny Alpine countries',
    order: 12,
    theme: 'Continents',
    unlockAfter: 'europe',
  },
  {
    id: 'europe-south-east',
    title: 'Southeast Europe',
    subtitle: 'The Balkans, the Black Sea, and tiny Italian neighbors',
    order: 13,
    theme: 'Continents',
    unlockAfter: 'europe-north-central',
  },
  {
    id: 'africa',
    title: 'Africa',
    subtitle: 'Countries & capitals across Africa',
    order: 14,
    theme: 'Continents',
    unlockAfter: 'europe-south-east',
  },
  {
    id: 'africa-west',
    title: 'West Africa',
    subtitle: 'Sahara, Sahel, and the Gulf of Guinea',
    order: 15,
    theme: 'Continents',
    unlockAfter: 'africa',
  },
  {
    id: 'africa-central-east',
    title: 'Central & East Africa',
    subtitle: 'Rainforests, the Great Lakes, and the Horn of Africa',
    order: 16,
    theme: 'Continents',
    unlockAfter: 'africa-west',
  },
  {
    id: 'africa-south',
    title: 'Southern Africa',
    subtitle: 'Deserts, deltas, and Indian Ocean islands',
    order: 17,
    theme: 'Continents',
    unlockAfter: 'africa-central-east',
  },
  {
    id: 'asia',
    title: 'Asia',
    subtitle: 'Countries & capitals across Asia',
    order: 18,
    theme: 'Continents',
    unlockAfter: 'africa-south',
  },
  {
    id: 'asia-west-central',
    title: 'Middle East & Central Asia',
    subtitle: 'Arabian Peninsula and the Silk Road',
    order: 19,
    theme: 'Continents',
    unlockAfter: 'asia',
  },
  {
    id: 'asia-south-east',
    title: 'More of Asia',
    subtitle: 'Himalayas, islands, and the Mekong',
    order: 20,
    theme: 'Continents',
    unlockAfter: 'asia-west-central',
  },
  {
    id: 'world-rest',
    title: 'Oceania & Beyond',
    subtitle: 'Australia, Pacific islands, and more capitals',
    order: 21,
    theme: 'World',
    unlockAfter: 'asia-south-east',
  },
  {
    id: 'major-rivers',
    title: 'Rivers, Mountains & Landmarks',
    subtitle: 'Great rivers, peaks, and famous places on Earth',
    order: 22,
    theme: 'World',
    unlockAfter: 'world-rest',
  },
]

/**
 * The starter track for younger explorers: the big shapes of the world first,
 * then home. These units reuse the continent and ocean places from
 * "Continents & Oceans", so anything learned here counts there too.
 * The home unit is built from the home state a grown-up picks (see factsForUnit).
 */
export const STARTER_UNITS: Unit[] = [
  {
    id: 'starter-continents',
    title: 'The Seven Continents',
    subtitle: 'The big pieces of land on Earth',
    order: 0.1,
    theme: 'Starter',
    starter: true,
    factIds: ['cont-na', 'cont-sa', 'cont-eu', 'cont-af', 'cont-as', 'cont-au', 'cont-an'],
  },
  {
    id: 'starter-oceans',
    title: 'The Five Oceans',
    subtitle: 'The great big waters around the land',
    order: 0.2,
    theme: 'Starter',
    starter: true,
    unlockAfter: 'starter-continents',
    factIds: ['ocean-pacific', 'ocean-atlantic', 'ocean-indian', 'ocean-southern', 'ocean-arctic'],
  },
  {
    id: 'starter-home',
    title: 'Our Home State',
    subtitle: 'Where we live, and the states next door',
    order: 0.3,
    theme: 'Starter',
    starter: true,
    unlockAfter: 'starter-oceans',
  },
]

export function formatPopulation(n: number): string {
  if (n >= 1_000_000) {
    const millions = n / 1_000_000
    return `${millions >= 10 ? millions.toFixed(0) : millions.toFixed(1)} million`
  }
  return n.toLocaleString('en-US')
}

export const state = (
  abbr: string,
  name: string,
  capital: string,
  unitId: string,
  clue: string,
  pin: { x: number; y: number },
  neighbors: string[],
  population: number,
): GeoFact => ({
  id: `us-${abbr.toLowerCase()}`,
  kind: 'state',
  name,
  capital,
  population,
  region: 'United States',
  unitId,
  clue,
  pin,
  neighbors,
})
