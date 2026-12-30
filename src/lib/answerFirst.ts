/**
 * Answer before choices: a child says or types the answer first, and only then
 * sees the choices. These helpers word that first step and check a typed try.
 */
import { FACTS } from '../data/curriculum'
import { checkTyped, normalize, type TypedResult } from './answers'

/** say = say it out loud (no typing, for children who can't write yet); type = say it or type it. */
export type AnswerFirstMode = 'say' | 'type'

/** How the answer came about, so a guess from the choices doesn't count as much as remembering. */
export type HowAnswered = 'recalled' | 'unsure'

export function answerFirstMode(track: 'starter' | 'standard' | undefined): AnswerFirstMode {
  return track === 'starter' ? 'say' : 'type'
}

const ONE: Record<string, string> = {
  countries: 'country',
  states: 'state',
  provinces: 'province',
  places: 'place',
  landmarks: 'landmark',
}

/** A question that only makes sense with its choices on screen ("Which one is bigger?"). */
export function needsChoices(prompt: string): boolean {
  return /^which one is\b/i.test(prompt)
}

/** "Which of these countries is warm all year?" → "Which country is warm all year?" */
export function openPrompt(prompt: string): string {
  const flag = /^Which one is (the flag of .+)\?$/.exec(prompt)
  if (flag) return `What does ${flag[1]} look like?`
  return prompt.replace(/\b([Ww])hich of these (countries|states|provinces|places|landmarks)\b/, (_m, w: string, many: string) => {
    return `${w}hich ${ONE[many]}`
  })
}

const SMALL_WORDS = /\b(the|a|an|in|on|to|at|of|it|its|is|are|they)\b/g

/** Longer answers ("In the east") count without their little words ("east"). */
function plain(s: string): string {
  return s.toLowerCase().replace(SMALL_WORDS, ' ').replace(/\s+/g, ' ').trim()
}

const digits = (s: string) => s.replace(/\D+/g, ' ').trim()
/** North and south, east and west: one letter's difference can turn an answer around. */
const directions = (s: string) => (s.toLowerCase().match(/north|south|east|west/g) ?? []).join(' ')

let realNames: Set<string> | null = null
/** "Austria" is a real answer to something else, never a misspelt "Australia". */
function isRealName(typed: string): boolean {
  realNames ??= new Set(FACTS.flatMap((f) => [f.name, f.capital ?? '']).filter(Boolean).map(normalize))
  return realNames.has(normalize(typed))
}

/**
 * Checks a typed first try. It is never marked as a miss: anything that isn't
 * clearly right just goes on to the choices.
 */
export function checkFirstTry(typed: string, answers: string[], wrong: string[] = []): TypedResult {
  if (!typed.trim()) return 'wrong'
  let close = false
  for (const answer of answers) {
    if (digits(typed) !== digits(answer) || directions(typed) !== directions(answer)) continue
    if (!normalize(answer)) return 'exact' // a number on its own, and the digits match
    const results = [checkTyped(typed, answer)]
    if (plain(answer)) results.push(checkTyped(plain(typed), plain(answer)))
    if (results.includes('exact')) return 'exact'
    if (results.includes('close')) close = true
  }
  const somethingElse = isRealName(typed) || wrong.some((w) => checkTyped(typed, w) !== 'wrong')
  return close && !somethingElse ? 'close' : 'wrong'
}
