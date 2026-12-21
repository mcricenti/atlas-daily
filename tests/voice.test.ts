/**
 * Recorded narration: the lines the recording script makes must be exactly the
 * lines the app says. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FACTS } from '../src/data/curriculum'
import { makeQuestion, modesFor } from '../src/lib/session'
import { placeVoiceLines } from '../src/lib/voiceLines'

test('every fixed question a lesson can ask has a line to record', () => {
  for (const fact of FACTS) {
    const lines = new Set(placeVoiceLines(fact))
    for (const tier of [1, 2, 3] as const) {
      for (const kind of modesFor(fact, tier)) {
        if (kind === 'between') continue // names two random neighbors: tablet voice
        assert.ok(lines.has(makeQuestion(fact, kind, '').prompt), `${fact.id} ${kind}`)
      }
    }
  }
})

test('answer choices and the hear buttons are covered', () => {
  const ohio = placeVoiceLines(FACTS.find((f) => f.id === 'us-oh')!)
  for (const line of ['Ohio', 'Ohio?', 'or Ohio?', 'Columbus', 'or Columbus?', 'Ohio, Columbus']) {
    assert.ok(ohio.includes(line), line)
  }
  const pacific = placeVoiceLines(FACTS.find((f) => f.id === 'ocean-pacific')!)
  assert.ok(pacific.includes('or Pacific Ocean?'))
  assert.ok(!pacific.some((l) => l.includes('undefined')))
})
