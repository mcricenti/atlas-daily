export type FactKind =
  | 'state'
  | 'country'
  | 'continent'
  | 'ocean'
  | 'river'
  | 'mountain'
  | 'landmark'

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
    id: 'world-basics',
    title: 'Continents & Oceans',
    subtitle: 'The seven continents and five oceans',
    order: 6,
    theme: 'World',
    unlockAfter: 'us-west',
  },
  {
    id: 'north-america',
    title: 'North America',
    subtitle: 'Countries & capitals of our continent',
    order: 7,
    theme: 'Continents',
    unlockAfter: 'world-basics',
  },
  {
    id: 'caribbean',
    title: 'Caribbean Islands',
    subtitle: 'Small island nations of the eastern Caribbean',
    order: 8,
    theme: 'Continents',
    unlockAfter: 'north-america',
  },
  {
    id: 'south-america',
    title: 'South America',
    subtitle: 'Andes, Amazon, and Atlantic coasts',
    order: 9,
    theme: 'Continents',
    unlockAfter: 'caribbean',
  },
  {
    id: 'europe',
    title: 'Europe',
    subtitle: 'Countries & capitals across Europe',
    order: 10,
    theme: 'Continents',
    unlockAfter: 'south-america',
  },
  {
    id: 'europe-north-central',
    title: 'Northern & Central Europe',
    subtitle: 'Baltic, Nordic, and tiny Alpine countries',
    order: 11,
    theme: 'Continents',
    unlockAfter: 'europe',
  },
  {
    id: 'europe-south-east',
    title: 'Southeast Europe',
    subtitle: 'The Balkans, the Black Sea, and tiny Italian neighbors',
    order: 12,
    theme: 'Continents',
    unlockAfter: 'europe-north-central',
  },
  {
    id: 'africa',
    title: 'Africa',
    subtitle: 'Countries & capitals across Africa',
    order: 13,
    theme: 'Continents',
    unlockAfter: 'europe-south-east',
  },
  {
    id: 'africa-west',
    title: 'West Africa',
    subtitle: 'Sahara, Sahel, and the Gulf of Guinea',
    order: 14,
    theme: 'Continents',
    unlockAfter: 'africa',
  },
  {
    id: 'africa-central-east',
    title: 'Central & East Africa',
    subtitle: 'Rainforests, the Great Lakes, and the Horn of Africa',
    order: 15,
    theme: 'Continents',
    unlockAfter: 'africa-west',
  },
  {
    id: 'africa-south',
    title: 'Southern Africa',
    subtitle: 'Deserts, deltas, and Indian Ocean islands',
    order: 16,
    theme: 'Continents',
    unlockAfter: 'africa-central-east',
  },
  {
    id: 'asia',
    title: 'Asia',
    subtitle: 'Countries & capitals across Asia',
    order: 17,
    theme: 'Continents',
    unlockAfter: 'africa-south',
  },
  {
    id: 'asia-west-central',
    title: 'Middle East & Central Asia',
    subtitle: 'Arabian Peninsula and the Silk Road',
    order: 18,
    theme: 'Continents',
    unlockAfter: 'asia',
  },
  {
    id: 'asia-south-east',
    title: 'More of Asia',
    subtitle: 'Himalayas, islands, and the Mekong',
    order: 19,
    theme: 'Continents',
    unlockAfter: 'asia-west-central',
  },
  {
    id: 'world-rest',
    title: 'Oceania & Beyond',
    subtitle: 'Australia, Pacific islands, and more capitals',
    order: 20,
    theme: 'World',
    unlockAfter: 'asia-south-east',
  },
  {
    id: 'major-rivers',
    title: 'Rivers, Mountains & Landmarks',
    subtitle: 'Great rivers, peaks, and famous places on Earth',
    order: 21,
    theme: 'World',
    unlockAfter: 'world-rest',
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
