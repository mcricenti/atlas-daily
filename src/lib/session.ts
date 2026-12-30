import { FACTS, factsForUnit, distractorsFor, getFact, unitHasFact, type GeoFact } from '../data/curriculum'
import { ISO2 } from '../data/flags'
import { CAPITAL_COORDS } from '../data/geo/capitalCoords'
import { GEO_FACTS } from '../data/geo/geoFacts'
import { WORLD_PLACES } from '../data/geo/worldCoords'
import { freshest, noteAsked } from './fresh'
import type { HowAnswered } from './answerFirst'
import { NO_COINS, answerCoins, payForAnswer, type LessonCoins } from './coins'
import { leftToGoOver } from './moves'
import { ensureCard, logAnswer, trickyFacts, type Explorer } from './storage'
import { KEEP_APART, mixupLevel, newPlacesForToday } from './mixups'
import { answerCard, isDue, newCard, type CardState, type Grade } from './srs'
import { dailyExtra, dueExtras, placeBehind, type TrackStep } from './tracks'

/**
 * Question types, from easiest to hardest.
 * Which ones a place gets depends on how well it is known (see `tierFor`).
 */
export type QuestionKind =
  | 'name' // clue → pick the place
  | 'capital' // place → pick its capital
  | 'reverse' // capital → pick the place
  | 'map' // tap the place among a few highlighted, unnamed places
  | 'flag' // flag → pick the country
  | 'neighbor' // which of these shares a border with it?
  | 'between' // road trip! which place sits between A and B?
  | 'bigger' // which of two places is bigger?
  | 'type' // type the capital from memory
  | 'blankmap' // tap the place on a map with no names
  | 'pin' // drop a pin near the capital/place and measure distance in miles

export type StepKind = 'teach' | QuestionKind

export type LessonStep = {
  id: string
  kind: StepKind
  fact: GeoFact
  prompt: string
  /** Correct answer text */
  answer: string
  choices?: string[]
  /** How to ask it before the choices show, when `prompt` leans on them ("Which of these…") */
  openPrompt?: string
  /** Other right answers, when a child answers before the choices show */
  alsoRight?: string[]
  /** For map steps: the places that can be tapped */
  mapOptions?: GeoFact[]
  /**
   * Show the options' names on the map. Only for practice on the day a place is
   * first learned; otherwise "Tap Ohio" would just be matching words.
   */
  labelled?: boolean
  phaseLabel: string
  /** Shown after answering, to teach something whether right or wrong */
  explain?: string
  /** A second try at a place missed earlier in the same lesson */
  retry?: boolean
  /** True for places learned in an earlier unit */
  fromEarlierUnit?: boolean
}

/** A due card from an extra lesson (flags, weather, landmarks…), reviewed inside the daily lesson. */
export type ExtraReview = { id: string; kind: 'extra'; review: TrackStep }
export type DailyStep = LessonStep | ExtraReview

const MAX_NEW = 3
const MAX_REVIEWS = 18
const MIN_REVIEWS = 4
/** Most extra-lesson reviews in one daily lesson, and how many are kept room for on heavy days. */
const MAX_EXTRAS = 6
const HELD_EXTRAS = 4
const DAY = 24 * 60 * 60 * 1000

export function sessionMeta(explorer?: Explorer | null) {
  const newPerDay = explorer?.dailyNewLimit ?? MAX_NEW
  const minutes = Math.max(5, Math.round(6 + newPerDay * 1.4))
  return { minutes, newPerDay }
}

/** About how long each kind of step takes, in seconds, to keep a lesson inside its shown minutes. */
const SECONDS = { teach: 55, place: 15, extra: 18, mapBonus: 36 }

export function estimateSeconds(steps: DailyStep[]): number {
  return steps.reduce(
    (sum, s) => sum + (s.kind === 'teach' ? SECONDS.teach : s.kind === 'extra' ? SECONDS.extra : SECONDS.place),
    SECONDS.mapBonus,
  )
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function uid(prefix: string, fact: GeoFact) {
  return `${prefix}-${fact.id}-${Math.random().toString(36).slice(2, 7)}`
}

/** 1 = just learned, 2 = getting there, 3 = knows it well. */
export function tierFor(card: CardState | undefined): 1 | 2 | 3 {
  const reps = card?.repetitions ?? 0
  if (reps <= 1) return 1
  if (reps <= 3) return 2
  return 3
}

const TIER_LABEL = ['', 'Review', 'Review · Level 2', 'Review · Level 3']

function neighborFacts(fact: GeoFact): GeoFact[] {
  return (GEO_FACTS[fact.id]?.neighbors ?? [])
    .map((id) => FACTS.find((f) => f.id === id))
    .filter(Boolean) as GeoFact[]
}

/** Finds two neighbors of `fact` that don't directly touch each other (a clean road-trip pair). */
function betweenPair(fact: GeoFact): [GeoFact, GeoFact] | null {
  const near = neighborFacts(fact)
  if (near.length < 2) return null
  const pairs: [GeoFact, GeoFact][] = []
  for (let i = 0; i < near.length; i++) {
    for (let j = i + 1; j < near.length; j++) {
      const a = near[i]
      const b = near[j]
      const aNeighbors = GEO_FACTS[a.id]?.neighbors ?? []
      if (!aNeighbors.includes(b.id)) {
        pairs.push([a, b])
      }
    }
  }
  return pairs.length ? pick(pairs) : null
}

function hasPinCoords(fact: GeoFact): boolean {
  return Boolean(CAPITAL_COORDS[fact.id] || WORLD_PLACES[fact.id])
}

/** Which question types suit this place at this level. */
export function modesFor(fact: GeoFact, tier: 1 | 2 | 3): QuestionKind[] {
  const hasCapital = Boolean(fact.capital)
  const hasFlag = Boolean(ISO2[fact.id])
  const hasNeighbors = neighborFacts(fact).length > 0
  const hasBetween = Boolean(betweenPair(fact))
  const hasArea = Boolean(GEO_FACTS[fact.id]?.areaSqMi)
  const hasPin = hasPinCoords(fact)
  const modes: QuestionKind[] = []
  if (tier === 1) {
    modes.push('name')
    if (hasCapital) modes.push('capital')
    modes.push('map')
  } else if (tier === 2) {
    modes.push('map')
    if (hasCapital) modes.push('reverse', 'capital')
    if (hasFlag) modes.push('flag')
    if (hasNeighbors) modes.push('neighbor')
    if (hasBetween) modes.push('between')
    if (!hasCapital) modes.push('name')
  } else {
    modes.push('blankmap')
    if (hasCapital) modes.push('type', 'type')
    if (hasPin) modes.push('pin')
    if (hasFlag) modes.push('flag')
    if (hasNeighbors) modes.push('neighbor')
    if (hasBetween) modes.push('between')
    if (hasArea) modes.push('bigger')
  }
  return modes
}

// ── Question builders ────────────────────────────────────────────

function makeTeach(fact: GeoFact, again = false): LessonStep {
  return {
    id: uid('teach', fact),
    kind: 'teach',
    fact,
    prompt: fact.name,
    answer: fact.name,
    phaseLabel: again ? 'Back again — watch the tour' : 'New place — watch the tour',
  }
}

export function makeQuestion(
  fact: GeoFact,
  kind: QuestionKind,
  phaseLabel: string,
  /** Places to keep out of the choices, when there are enough others */
  avoid?: (f: GeoFact) => boolean,
): LessonStep {
  const base = { id: uid(kind, fact), kind, fact, phaseLabel }
  const sizeWord = (f: GeoFact) => (f.kind === 'state' || f.kind === 'province' ? f.kind : 'country')

  switch (kind) {
    case 'name':
      return {
        ...base,
        prompt: fact.clue,
        // A clue with no choices under it needs its question said out loud.
        openPrompt: `Which ${fact.kind} is this? ${fact.clue}`,
        answer: fact.name,
        choices: shuffle([fact.name, ...distractorsFor(fact, 'name', 3, avoid)]),
      }
    case 'capital':
      return {
        ...base,
        prompt: `What is the capital of ${fact.name}?`,
        answer: fact.capital!,
        choices: shuffle([fact.capital!, ...distractorsFor(fact, 'capital', 3, avoid)]),
      }
    case 'reverse':
      return {
        ...base,
        prompt: `${fact.capital} is the capital of which ${sizeWord(fact)}?`,
        answer: fact.name,
        choices: shuffle([fact.name, ...distractorsFor(fact, 'name', 3)]),
      }
    case 'type':
      return {
        ...base,
        prompt: `Type the capital of ${fact.name}`,
        answer: fact.capital!,
      }
    case 'flag':
      return {
        ...base,
        prompt: 'Which country has this flag?',
        answer: fact.name,
        choices: shuffle([fact.name, ...distractorsFor(fact, 'name', 3)]),
      }
    case 'neighbor': {
      const near = neighborFacts(fact)
      const answer = pick(near)
      const nearIds = new Set(near.map((f) => f.id))
      const pool = shuffle(
        FACTS.filter(
          (f) =>
            f.kind === fact.kind &&
            f.id !== fact.id &&
            !nearIds.has(f.id) &&
            (f.region === fact.region || f.unitId === fact.unitId),
        ),
      )
      const names = GEO_FACTS[fact.id]?.borderNames ?? near.map((f) => f.name)
      return {
        ...base,
        prompt: `Which of these shares a border with ${fact.name}?`,
        openPrompt: `Which ${sizeWord(fact)} shares a border with ${fact.name}?`,
        alsoRight: names,
        answer: answer.name,
        choices: shuffle([answer.name, ...pool.slice(0, 3).map((f) => f.name)]),
        explain: `${fact.name} borders ${listNames(names)}.`,
      }
    }
    case 'between': {
      const pair = betweenPair(fact)
      if (!pair) return makeQuestion(fact, 'neighbor', phaseLabel)
      const [a, b] = pair
      const aSet = new Set(GEO_FACTS[a.id]?.neighbors ?? [])
      const bSet = new Set(GEO_FACTS[b.id]?.neighbors ?? [])
      const distractors = shuffle(
        FACTS.filter(
          (f) =>
            f.kind === fact.kind &&
            f.id !== fact.id &&
            f.id !== a.id &&
            f.id !== b.id &&
            !(aSet.has(f.id) && bSet.has(f.id)) &&
            (f.region === fact.region || f.unitId === fact.unitId),
        ),
      ).slice(0, 3)
      return {
        ...base,
        prompt: `Road trip! Which ${sizeWord(fact)} sits between ${a.name} and ${b.name}?`,
        answer: fact.name,
        choices: shuffle([fact.name, ...distractors.map((f) => f.name)]),
        explain: `${fact.name} connects ${a.name} and ${b.name} on the map.`,
      }
    }
    case 'bigger': {
      const mine = GEO_FACTS[fact.id].areaSqMi
      const others = FACTS.filter((f) => {
        const a = GEO_FACTS[f.id]?.areaSqMi
        if (!a || f.id === fact.id || f.kind !== fact.kind) return false
        const ratio = Math.max(a, mine) / Math.min(a, mine)
        return ratio >= 1.5 && ratio <= 12
      })
      const sameRegion = others.filter((f) => f.region === fact.region)
      const other = pick(sameRegion.length ? sameRegion : others) ?? fact
      const theirs = GEO_FACTS[other.id]?.areaSqMi ?? mine
      const [big, small] = mine >= theirs ? [fact, other] : [other, fact]
      const ratio = Math.max(mine, theirs) / Math.min(mine, theirs)
      return {
        ...base,
        prompt: 'Which one is bigger?',
        answer: big.name,
        choices: shuffle([fact.name, other.name]),
        explain: `${big.name} is about ${timesWord(ratio)} as big as ${small.name}.`,
      }
    }
    case 'pin': {
      const own = factsForUnit(fact.unitId).filter((f) => f.id !== fact.id)
      const options = [fact, ...own]
      return {
        ...base,
        prompt: fact.capital
          ? `Drop a pin on ${fact.capital} (${fact.name})!`
          : `Drop a pin on ${fact.name}!`,
        answer: fact.capital ?? fact.name,
        mapOptions: options,
      }
    }
    case 'map':
    case 'blankmap': {
      const own = factsForUnit(fact.unitId).filter((f) => f.id !== fact.id)
      // The no-names map at level 3 also has more places to choose from.
      const options = shuffle([fact, ...shuffle(own).slice(0, kind === 'blankmap' ? 9 : 5)])
      return {
        ...base,
        prompt:
          kind === 'blankmap'
            ? `No names, more places! Tap ${fact.name}`
            : `Tap ${fact.name} on the map`,
        answer: fact.name,
        mapOptions: options,
      }
    }
  }
}

function timesWord(ratio: number) {
  if (ratio < 1.75) return 'one and a half times'
  const n = Math.round(ratio)
  const words = ['', '', 'twice', 'three times', 'four times', 'five times', 'six times']
  return words[n] ?? `${n} times`
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}

/** Starter-path children can't write yet, so they are never asked to type. */
function reviewModes(explorer: Explorer, fact: GeoFact, tier: 1 | 2 | 3): QuestionKind[] {
  const modes = modesFor(fact, tier)
  return explorer.track === 'starter' ? modes.map((m) => (m === 'type' ? 'capital' : m)) : modes
}

/** A question about a place someone has already met, at the right difficulty. */
export function makeReview(explorer: Explorer, fact: GeoFact, minTier: 1 | 2 | 3 = 1): LessonStep {
  const tier = Math.max(minTier, tierFor(explorer.cards[fact.id])) as 1 | 2 | 3
  // A different kind of question from the last few times, so it's the place that is learned, not the question.
  const kind = freshest(shuffle(reviewModes(explorer, fact, tier)), (k) => k, explorer.cards[fact.id]?.asked)
  const step = makeQuestion(fact, kind, TIER_LABEL[tier])
  step.fromEarlierUnit = !unitHasFact(explorer.currentUnitId, fact, explorer)
  return step
}

/** An easy second try at a place missed earlier in the lesson. */
export function makeRetry(fact: GeoFact, missed: QuestionKind): LessonStep {
  const options = modesFor(fact, 1).filter((m) => m !== missed)
  const step = makeQuestion(fact, pick(options.length ? options : modesFor(fact, 1)), 'Try again')
  step.retry = true
  return step
}

/** Notes that a place has been met (its tour, or its first question). */
export function markIntroduced(explorer: Explorer, factId: string, now = Date.now()): Explorer {
  if (explorer.introduced.includes(factId)) return explorer
  const next = { ...explorer, cards: { ...explorer.cards }, introduced: [...explorer.introduced, factId] }
  next.cards[factId] = { ...(next.cards[factId] ?? newCard(factId, now)), introducedAt: now }
  return next
}

/** Saves one answer about a place: its schedule, the log, and a coin if it was remembered. */
export function answerPlaceStep(
  explorer: Explorer,
  step: LessonStep,
  ok: boolean,
  how: HowAnswered,
  elapsedMs: number,
  options: {
    /** Drills can show places that haven't had their tour yet; those answers are only logged */
    drill?: boolean
    /** The weekly challenge doesn't speed a place up for a fast answer */
    boss?: boolean
  } = {},
  now = Date.now(),
): { explorer: Explorer; earned: Omit<LessonCoins, 'tried'> } {
  const id = step.fact.id
  let next: Explorer = { ...explorer, cards: { ...explorer.cards } }
  let earned: Omit<LessonCoins, 'tried'> = NO_COINS
  if (!options.drill || next.introduced.includes(id)) {
    next = markIntroduced(next, id, now)
    const before = ensureCard(next, id)
    const fast = ok && !step.retry && !options.boss && tierFor(before) >= 2 && elapsedMs < 5000
    // Picked from the choices after "I'm not sure": right, but not remembered yet.
    const grade: Grade = !ok ? 0 : step.retry || how === 'unsure' ? 1 : fast ? 3 : 2
    // Only a due place's first answer of the day moves its schedule; extra
    // practice is logged but can't farm "Mastered". Misses always count.
    const paid = payForAnswer(before, answerCard(before, grade, now), grade, now)
    earned = paid.earned
    next.cards[id] = noteAsked(paid.card, step.kind)
    next.trailCoins += answerCoins(earned)
  }
  next.totalAnswered += 1
  if (ok) next.totalCorrect += 1
  next.log = logAnswer(next, { t: now, f: id, ok, q: step.kind })
  return { explorer: next, earned }
}

// ── Sessions ─────────────────────────────────────────────────────

/** Most overdue first, compared to how long the gap was meant to be. */
function overdueScore(card: CardState, now: number) {
  return (now - card.dueAt) / (Math.max(card.interval, 0.25) * DAY)
}

export function dueFacts(explorer: Explorer, now = Date.now()): GeoFact[] {
  // Shuffle first so places that are equally overdue come up in a mixed order.
  return shuffle(FACTS.filter((f) => explorer.introduced.includes(f.id)))
    .filter((f) => isDue(ensureCard(explorer, f.id), now))
    .sort(
      (a, b) =>
        overdueScore(explorer.cards[b.id], now) - overdueScore(explorer.cards[a.id], now),
    )
}

/** Spreads the extra-lesson reviews evenly among the places, so the subject keeps changing. */
function weave(places: LessonStep[], extras: ExtraReview[]): DailyStep[] {
  const total = places.length + extras.length
  const out: DailyStep[] = []
  let p = 0
  let x = 0
  for (let i = 0; i < total; i++) {
    const wantExtra = (x + 0.5) * total <= (i + 0.5) * extras.length
    if ((wantExtra && x < extras.length) || p >= places.length) out.push(extras[x++])
    else out.push(places[p++])
  }
  return out
}

/** The place a step is about, if any. */
function placeOf(step: DailyStep): GeoFact | undefined {
  if (step.kind !== 'extra') return step.fact
  const id = placeBehind(step.review.item)
  return id ? getFact(id) : undefined
}

/** Takes the next `count` reviews that aren't easy to mix up with these new places (or the least alike). */
function takeUnlike(pool: DailyStep[], count: number, near: GeoFact[]): DailyStep[] {
  const alike = (s: DailyStep) => {
    const place = placeOf(s)
    return place ? Math.max(0, ...near.map((f) => mixupLevel(f, place))) : 0
  }
  const chosen = pool
    .map((step, i) => ({ step, i, level: alike(step) }))
    .sort((a, b) => Number(a.level >= KEEP_APART) - Number(b.level >= KEEP_APART) || a.i - b.i)
    .slice(0, count)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.step)
  for (const step of chosen) pool.splice(pool.indexOf(step), 1)
  return chosen
}

/** How many of the due reviews go in today: places first, with some room for extra lessons. */
function reviewMix(places: number, extras: number, max: number): { places: number; extras: number } {
  const x = Math.min(extras, MAX_EXTRAS, Math.max(HELD_EXTRAS, max - places), max)
  return { places: Math.min(places, max - x), extras: x }
}

export function buildDailySession(explorer: Explorer, now = Date.now()): DailyStep[] {
  // Places here to go over again get their lesson before they are asked about.
  const again = new Set(leftToGoOver(explorer, explorer.currentUnitId))
  const due = dueFacts(explorer, now).filter((f) => !again.has(f.id))
  const dueExtra = dueExtras(explorer, now)
  const limit = Math.max(1, Math.min(5, explorer.dailyNewLimit ?? MAX_NEW))

  // Fewer new places on days with lots to review, so lessons stay ~10 minutes.
  const newCount =
    due.length >= 25
      ? Math.min(1, again.size)
      : due.length >= 15
        ? Math.min(1, limit)
        : due.length >= 8
          ? Math.min(2, limit)
          : limit
  // Lookalikes and neighbors are kept for different days.
  const newFacts = newPlacesForToday(explorer, newCount, now)

  const blocks = newFacts.map((fact) => {
    // On its first day a place is practiced beside unlike ones; lookalikes join in later reviews.
    const avoid = (f: GeoFact) => mixupLevel(f, fact) >= KEEP_APART
    return [
      makeTeach(fact, again.has(fact.id)),
      {
        ...makeQuestion(fact, 'name', 'Practice', avoid),
        explain: fact.capital ? `Its capital is ${fact.capital}.` : undefined,
      },
      fact.capital
        ? makeQuestion(fact, 'capital', 'Practice', avoid)
        : { ...makeQuestion(fact, 'map', 'Practice'), labelled: true },
    ]
  })

  // As many reviews as fit in the minutes shown on Home.
  const seconds = sessionMeta(explorer).minutes * 60
  let max = MAX_REVIEWS
  let mix = reviewMix(due.length, dueExtra.length, max)
  const fits = () =>
    estimateSeconds(blocks.flat()) + mix.places * SECONDS.place + mix.extras * SECONDS.extra <= seconds
  while (max > MIN_REVIEWS && !fits()) mix = reviewMix(due.length, dueExtra.length, --max)

  let reviewFacts = due.slice(0, mix.places)
  const extras = dueExtra
    .slice(0, mix.extras)
    .map((item): ExtraReview => {
      const review = dailyExtra(item, explorer)
      return { id: review.id, kind: 'extra', review }
    })
  const short = MIN_REVIEWS - reviewFacts.length - extras.length
  if (short > 0) {
    const more = shuffle(
      FACTS.filter(
        (f) =>
          explorer.introduced.includes(f.id) &&
          !again.has(f.id) &&
          !reviewFacts.some((r) => r.id === f.id) &&
          (again.size > 0 || unitHasFact(explorer.currentUnitId, f, explorer)),
      ),
    )
    reviewFacts = [...reviewFacts, ...more.slice(0, short)]
  }

  const reviews = weave(shuffle(reviewFacts).map((f) => makeReview(explorer, f)), extras)

  // Warm up with a couple of reviews, then mix new places in between reviews.
  const steps: DailyStep[] = takeUnlike(reviews, 2, newFacts.slice(0, 1))
  blocks.forEach((block, i) => {
    steps.push(...block, ...takeUnlike(reviews, 3, newFacts.slice(i, i + 2)))
  })
  steps.push(...reviews)
  return steps
}

/** Weekly challenge: a mixed, harder quiz across everything learned so far. */
export function buildBossSession(explorer: Explorer, count = 15): LessonStep[] {
  const learned = FACTS.filter((f) => explorer.introduced.includes(f.id))
  // Favour places that have been missed before or are less practised.
  const weighted = learned
    .map((f) => {
      const c = explorer.cards[f.id]
      const weight = (1 + (c?.lapses ?? 0)) / (1 + Math.min(c?.repetitions ?? 0, 6) * 0.4)
      return { f, key: Math.random() ** (1 / weight) }
    })
    .sort((a, b) => b.key - a.key)
    .slice(0, count)
    .map((x) => x.f)
  return shuffle(weighted).map((f) => {
    const step = makeReview(explorer, f, 2)
    step.phaseLabel = 'Weekly challenge'
    return step
  })
}

/** Focused 5-minute drill targeting places the explorer has missed or struggled with. */
export function buildTrickySession(explorer: Explorer, count = 8): LessonStep[] {
  const tricky = trickyFacts(explorer)
  const pool =
    tricky.length > 0
      ? tricky.slice(0, count)
      : shuffle(FACTS.filter((f) => explorer.introduced.includes(f.id))).slice(0, count)
  return shuffle(pool).map((f) => {
    const step = makeReview(explorer, f, 1)
    step.phaseLabel = 'Tricky places drill'
    return step
  })
}

/** Quick focused drill for any specific unit (great before a school quiz!). */
export function buildUnitDrillSession(
  explorer: Explorer,
  unitId: string,
  count = 10,
): LessonStep[] {
  const unitFacts = factsForUnit(unitId, explorer)
  const chosen = shuffle(unitFacts).slice(0, Math.min(count, unitFacts.length))
  return chosen.map((f) => {
    const introduced = explorer.introduced.includes(f.id)
    const step = introduced
      ? makeReview(explorer, f, 1)
      : makeQuestion(f, pick(modesFor(f, 1)), 'Unit drill')
    step.phaseLabel = 'Unit quick drill'
    return step
  })
}

/** Questions for head-to-head play (no typing or slow pin-drop, so turns stay quick). */
export function makeDuelQuestion(pool: GeoFact[], used: Set<string>): LessonStep {
  const fresh = pool.filter((f) => !used.has(f.id))
  const fact = pick(fresh.length ? fresh : pool)
  used.add(fact.id)
  const modes = [...modesFor(fact, 1), ...modesFor(fact, 2)].filter(
    (m) => m !== 'type' && m !== 'blankmap' && m !== 'pin',
  )
  return makeQuestion(fact, pick(modes), 'Head-to-head')
}
