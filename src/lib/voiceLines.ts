/**
 * Every line the app can say about a place outside its tour, for recording in a
 * real voice (scripts/make-voice.ts). Only lines that are always worded the same
 * way can be recorded; anything else (a road-trip question naming two random
 * neighbors, say) keeps using the tablet's voice.
 */
import type { GeoFact } from '../data/curriculum'
import { questionText, type QType } from './mapGames'
import { makeQuestion, modesFor, type QuestionKind } from './session'

/** Question kinds whose wording depends only on the place. */
const FIXED: QuestionKind[] = ['name', 'capital', 'reverse', 'map', 'blankmap', 'type', 'flag', 'neighbor', 'bigger', 'pin']
const GAME_QUESTIONS: QType[] = ['find', 'name', 'capital-find', 'capital-name']

export function placeVoiceLines(fact: GeoFact): string[] {
  const lines = new Set<string>()
  const kinds = new Set([...modesFor(fact, 1), ...modesFor(fact, 2), ...modesFor(fact, 3)])
  for (const kind of FIXED) {
    if (!kinds.has(kind)) continue
    lines.add(makeQuestion(fact, kind, '').prompt)
  }
  for (const q of GAME_QUESTIONS) {
    if (q.startsWith('capital') && !fact.capital) continue
    lines.add(questionText(q, fact))
  }
  // Names as answer choices (and the 🔊 button beside each), and "Ohio, Columbus".
  for (const word of [fact.name, fact.capital]) {
    if (!word) continue
    lines.add(word)
    lines.add(`${word}?`)
    lines.add(`or ${word}?`)
  }
  if (fact.capital) lines.add(`${fact.name}, ${fact.capital}`)
  return [...lines]
}
