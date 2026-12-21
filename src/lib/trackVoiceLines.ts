/**
 * Every line the Explorer tracks always say the same way (teaching cards,
 * fixed questions and word choices), for recording in a real voice with
 * scripts/make-voice.ts. Questions that name places picked from what a child
 * knows change every time, so they keep using the tablet's voice.
 */
import { FACTS } from '../data/curriculum'
import { TRACK_ITEMS, type Tier } from '../data/tracks'
import type { Explorer } from './storage'

/** Each item is asked a few times per level, so random variants are covered. */
const TRIES = 8

export function trackVoiceLines(): string[] {
  // Ask as a brand-new child and as one who knows every place, so both kinds of fixed question are found.
  const knowsAll = { introduced: FACTS.map((f) => f.id), cards: {} } as unknown as Explorer
  const lines = new Set<string>()
  const addWord = (word: string) => {
    // Coordinates like "30°N, 60°W" come in too many mixes to record.
    if (/\d/.test(word)) return
    lines.add(word)
    lines.add(`${word}?`)
    lines.add(`or ${word}?`)
  }
  for (const item of TRACK_ITEMS) {
    for (const line of item.teach?.lines ?? []) lines.add(line)
    for (const tier of [1, 2, 3] as Tier[]) {
      for (let i = 0; i < TRIES * 2; i++) {
        const q = item.ask(tier, i % 2 ? knowsAll : null)
        if (!q.fixed) continue
        lines.add(q.prompt)
        if (q.flagChoices) continue
        for (const c of q.choices ?? []) addWord(c)
      }
    }
  }
  return [...lines]
}
