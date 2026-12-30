import { FACTS, formatPopulation, hasBorders, type GeoFact } from '../data/curriculum'
import { FUN_FACTS } from '../data/funFacts'
import { neighborShapes, shapeForFact, type Atlas } from './geoData'
import { flagUrl } from '../data/flags'
import { MEMORY_HOOKS } from '../data/memoryHooks'

export type TourCameraName = 'wide' | 'region' | 'close'

export type TourCard = { icon: string; label: string; text: string; image?: string }

export type TourScene = {
  id: 'find' | 'fly' | 'photo' | 'neighbors' | 'capital' | 'trick' | 'facts' | 'recap'
  /** Short chapter name shown on the progress strip */
  title: string
  /** Caption shown under the map */
  caption: string
  /** What the narrator says, when it differs from the caption */
  say?: string
  camera: TourCameraName
  showBeacon?: boolean
  showLabel?: boolean
  showNeighbors?: boolean
  showCapital?: boolean
  /** Fill the frame with the place's photo */
  showPhoto?: boolean
  cards?: TourCard[]
  recap?: { headline: string; sub?: string; prompt: string }
}

const THE_PLACES = new Set([
  'United States',
  'United Kingdom',
  'Netherlands',
  'Philippines',
  'Bahamas',
  'Dominican Republic',
  'Democratic Republic of the Congo',
  'United Arab Emirates',
  'Solomon Islands',
  'Marshall Islands',
  'Federated States of Micronesia',
  'Matterhorn',
  'Grand Canyon',
  'Great Barrier Reef',
  'Sahara Desert',
  'Amazon Rainforest',
  'Great Wall of China',
])

/** "the Netherlands", "the Nile River", "Maine" */
export function withThe(fact: GeoFact): string {
  if (fact.kind === 'river' || fact.kind === 'ocean') return `the ${fact.name}`
  return THE_PLACES.has(fact.name) ? `the ${fact.name}` : fact.name
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function listNames(names: string[], max = 5): string {
  const shown = names.slice(0, max)
  const extra = names.length - shown.length
  if (extra > 0) return `${shown.join(', ')}, and ${extra} more`
  if (shown.length <= 1) return shown.join('')
  if (shown.length === 2) return `${shown[0]} and ${shown[1]}`
  return `${shown.slice(0, -1).join(', ')}, and ${shown[shown.length - 1]}`
}

const US_REGION: Record<string, string> = {
  'us-northeast': 'the Northeast',
  'us-southeast': 'the Southeast',
  'us-midwest': 'the Midwest',
  'us-southwest': 'the Southwest',
  'us-west': 'the West',
}

const CANADA_REGION: Record<string, string> = {
  'ca-bc': 'on the west coast of Canada',
  'ca-ab': 'on the Prairies of Canada',
  'ca-sk': 'on the Prairies of Canada',
  'ca-mb': 'on the Prairies of Canada',
  'ca-on': 'in Central Canada',
  'ca-qc': 'in Central Canada',
  'ca-nb': 'in Atlantic Canada',
  'ca-ns': 'in Atlantic Canada',
  'ca-pe': 'in Atlantic Canada',
  'ca-nl': 'in Atlantic Canada',
}

const FIND_OVERRIDE: Record<string, string> = {
  'wr-greenland': 'It is a giant island in North America that belongs to Denmark.',
}

const COUNT_WORDS = ['', 'One thing', 'Two things', 'Three things', 'Four things']

const byPopulation = (kind: GeoFact['kind']) =>
  FACTS.filter((f) => f.kind === kind && typeof f.population === 'number').sort(
    (a, b) => b.population! - a.population!,
  )
const RANKED: Partial<Record<GeoFact['kind'], GeoFact[]>> = {
  state: byPopulation('state'),
  province: byPopulation('province'),
}

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`
}

function populationCard(fact: GeoFact): TourCard | null {
  if (typeof fact.population !== 'number') return null
  const people = `About ${formatPopulation(fact.population)} people live here.`
  const ranked = RANKED[fact.kind]
  if (!ranked) return { icon: '👪', label: 'People', text: people }
  const rank = ranked.findIndex((f) => f.id === fact.id) + 1
  const total = ranked.length
  const note =
    rank === 1
      ? ` That is more than any other ${fact.kind}!`
      : rank === total
        ? ` That is fewer than any other ${fact.kind}!`
        : rank > 0
          ? ` It has the ${ordinal(rank)} most people of the ${total} ${fact.kind}s.`
          : ''
  return { icon: '👪', label: 'People', text: people + note }
}

export type TourContext = {
  /** Friendly names of places that share a border (from the map itself) */
  neighborNames: string[]
  /** True when the place has its own outline on the map */
  hasShape: boolean
  /** What the photo shows, once it has loaded; without it the tour has no photo part */
  photoCaption?: string
}

/** What the tour needs to know from the map. Shared with the voice-recording script. */
export function tourContextFor(atlas: Atlas, fact: GeoFact): TourContext {
  return {
    neighborNames: neighborShapes(atlas, fact).map((n) => n.label),
    hasShape: Boolean(shapeForFact(atlas, fact)) || fact.kind !== 'country',
  }
}

/** Every line the narrator says on this place's tour, in order. */
export function narrationLines(fact: GeoFact, ctx: TourContext): string[] {
  return buildTour(fact, ctx).map((s) => s.say ?? s.caption)
}

/** The photo comes right after landing. Until then it can still join the tour. */
export const PHOTO_SCENE_AT = 2

function photoScene(caption: string): TourScene {
  return { id: 'photo', title: 'See it', caption, camera: 'region', showPhoto: true }
}

export function buildTour(fact: GeoFact, ctx: TourContext): TourScene[] {
  const fun = FUN_FACTS[fact.id]
  const name = fact.name
  const theName = withThe(fact)
  const TheName = capitalize(theName)
  const scenes: TourScene[] = []

  const funCard: TourCard | null = fun
    ? { icon: '💡', label: 'Fun fact', text: fun.fact }
    : null

  if (hasBorders(fact.kind)) {
    const isState = fact.kind === 'state'
    const isProvince = fact.kind === 'province'
    const where =
      FIND_OVERRIDE[fact.id] ??
      (isState
        ? `It is in ${US_REGION[fact.unitId] ?? 'the United States'} of the United States.`
        : isProvince
          ? `It is a province ${CANADA_REGION[fact.id] ?? 'of Canada'}.`
          : `It is a country in ${fact.region}.`)

    scenes.push({
      id: 'find',
      title: 'Find it',
      caption: `Meet ${theName}! ${where} Can you spot it glowing?`,
      camera: 'wide',
      showBeacon: true,
    })

    scenes.push({
      id: 'fly',
      title: 'Fly in',
      caption: `Let’s fly in closer. ${fact.clue}`,
      camera: 'region',
      showLabel: true,
    })
    if (ctx.photoCaption) scenes.push(photoScene(ctx.photoCaption))

    const n = ctx.neighborNames
    const kindWord = isState ? 'state' : isProvince ? 'part of Canada' : 'country'
    let neighborCaption: string
    if (!ctx.hasShape) {
      neighborCaption = `${TheName} is so small that it is just a dot on our map. The ocean is all around it.`
    } else if (n.length === 0) {
      neighborCaption =
        fact.id === 'us-ak'
          ? 'Alaska does not touch any other state. Its only neighbor is Canada!'
          : fact.id === 'us-hi'
            ? 'Hawaii has no neighbors at all. It is a chain of islands in the Pacific Ocean.'
            : `${TheName} has no neighbors on land. The sea is all around it.`
    } else if (n.length === 1) {
      neighborCaption = `${TheName} touches just one other ${kindWord}: ${n[0]}.`
    } else if (isProvince) {
      neighborCaption = `${TheName} touches ${n.length} other parts of Canada: ${listNames(n)}.`
    } else {
      neighborCaption = `${TheName} has ${n.length} neighbors: ${listNames(n)}.`
    }
    scenes.push({
      id: 'neighbors',
      title: 'Neighbors',
      caption: neighborCaption,
      camera: 'region',
      showLabel: true,
      showNeighbors: true,
    })

    if (fact.capital) {
      const same = fact.capital === fact.name
      scenes.push({
        id: 'capital',
        title: 'Capital',
        caption: same
          ? `Here is a surprise. The capital of ${name} is… ${fact.capital}! The city and the country share a name.`
          : isState || isProvince
            ? `The star marks the capital. The capital of ${name} is ${fact.capital}. That is where the ${fact.kind}’s leaders meet.`
            : `The star marks the capital. The capital of ${theName} is ${fact.capital}.`,
        camera: 'close',
        showCapital: true,
      })
    }

    const hook = MEMORY_HOOKS[fact.id]
    if (hook) {
      scenes.push({
        id: 'trick',
        title: 'Memory trick',
        caption: 'Here’s a silly trick to remember the capital.',
        say: `Here’s a silly trick to remember the capital. ${hook}`,
        camera: 'close',
        showCapital: true,
        cards: [{ icon: '🧠', label: 'Memory trick', text: hook }],
      })
    }

    const cards: TourCard[] = []
    if (fun?.nick) cards.push({ icon: '🏷️', label: 'Nickname', text: fun.nick })
    if (isProvince) {
      cards.push({ icon: '🍁', label: 'Country', text: 'Canada' })
    } else if (!isState) {
      cards.push({ icon: '🌍', label: 'Continent', text: fact.region })
    }
    const flag = flagUrl(fact.id)
    if (flag) {
      cards.push({ icon: '', image: flag, label: 'Flag', text: `This is the flag of ${theName}.` })
    }
    const pop = populationCard(fact)
    if (pop && !flag) cards.push(pop)
    if (funCard) cards.push(funCard)
    if (cards.length) {
      scenes.push({
        id: 'facts',
        title: 'Key facts',
        caption: `${COUNT_WORDS[cards.length] ?? 'Some things'} to remember about ${theName}.`,
        say: `${COUNT_WORDS[cards.length] ?? 'Some things'} to remember about ${theName}. ${cards
          .map((c) => `${c.label}: ${c.text}`)
          .join(' ')}`,
        camera: 'close',
        cards,
      })
    }

    scenes.push({
      id: 'recap',
      title: 'Say it',
      caption: fact.capital
        ? `Now say it with me: ${name}, capital ${fact.capital}!`
        : `Now say it with me: ${name}!`,
      camera: 'region',
      showCapital: Boolean(fact.capital),
      recap: {
        headline: name,
        sub: fact.capital,
        prompt: 'Say it out loud three times!',
      },
    })
    return scenes
  }

  // Continents, oceans, rivers, mountains and landmarks
  const intro: Record<string, string> = {
    continent: `This is ${name}. It is one of the seven continents. Watch it light up.`,
    ocean: `This is ${theName}. It is one of the five oceans. Look for the glowing spot.`,
    river: `Let’s find ${theName}. It is in ${fact.region}.`,
    mountain: `Let’s find ${theName}. It is a mountain in ${fact.region}.`,
    landmark: `Let’s find ${theName}. It is in ${fact.region}.`,
  }
  scenes.push({
    id: 'find',
    title: 'Find it',
    caption: intro[fact.kind] ?? `Let’s find ${theName}.`,
    camera: 'wide',
    showBeacon: true,
  })
  scenes.push({
    id: 'fly',
    title: 'Fly in',
    caption: `Let’s fly in closer. ${fact.clue}`,
    camera: 'region',
    showLabel: true,
  })
  if (ctx.photoCaption) scenes.push(photoScene(ctx.photoCaption))

  const cards: TourCard[] = [
    { icon: '📍', label: 'Where', text: fact.region === 'World' ? fact.clue : fact.region },
  ]
  if (funCard) cards.push(funCard)
  scenes.push({
    id: 'facts',
    title: 'Key facts',
    caption: `Good to know about ${theName}.`,
    say: `Good to know about ${theName}. ${funCard ? funCard.text : fact.clue}`,
    camera: 'region',
    cards,
  })
  scenes.push({
    id: 'recap',
    title: 'Say it',
    caption: `Point to it and say its name: ${name}!`,
    camera: 'region',
    showLabel: false,
    recap: { headline: name, prompt: 'Point to it and say its name!' },
  })
  return scenes
}

/** How long a scene stays up when nobody is reading it aloud (ms). */
export function sceneDuration(scene: TourScene): number {
  const words = (scene.say ?? scene.caption).split(/\s+/).length
  return Math.max(4200, 1800 + words * 340)
}
