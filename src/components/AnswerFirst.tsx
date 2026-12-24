/**
 * The first half of a question with choices: say or type the answer, then see
 * the choices. Children who can't write yet get one big "I said it!" button and
 * nothing to type. Nothing here is ever marked wrong.
 */
import { useState } from 'react'
import { checkFirstTry, type AnswerFirstMode, type HowAnswered } from '../lib/answerFirst'

export type FirstTry = { how: HowAnswered; typed?: string; at: number }

const DOUBLE_TAP_MS = 450

/** The choices show where the button just was, so a double tap mustn't pick one. */
export function justShown(first: FirstTry | null): boolean {
  return Boolean(first && Date.now() - first.at < DOUBLE_TAP_MS)
}

export function AnswerFirst({
  mode,
  answers,
  wrong = [],
  picture = false,
  onRight,
  onReady,
}: {
  mode: AnswerFirstMode
  /** Every answer that counts as right when typed */
  answers: string[]
  /** The other choices, so a typed one of those is never taken for a spelling slip */
  wrong?: string[]
  /** The choices are pictures (flags): think of what it looks like instead of saying a name */
  picture?: boolean
  /** Typed it right, so the choices aren't needed */
  onRight: (close: boolean) => void
  /** Time to show the choices */
  onReady: (first: FirstTry) => void
}) {
  const [typed, setTyped] = useState('')
  const typing = mode === 'type' && !picture

  function submit() {
    const text = typed.trim()
    if (!text) return
    const result = checkFirstTry(text, answers, wrong)
    if (result === 'wrong') onReady({ how: 'recalled', typed: text, at: Date.now() })
    else onRight(result === 'close')
  }

  return (
    <div className="mt-6 rounded-3xl border-4 border-amber/50 bg-amber/15 p-4 sm:p-5">
      <p className="text-center text-xl font-extrabold leading-snug text-ocean-950 sm:text-2xl">
        <span className="mb-1 block text-5xl leading-none" aria-hidden>
          {picture ? '💭' : '🗣️'}
        </span>
        {picture ? 'Picture it in your head. Say its colors out loud!' : 'Say your answer out loud!'}
      </p>
      {typing && (
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="…or type it here"
            aria-label="Type your answer"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-2xl border-4 border-ocean-900/10 bg-white px-4 py-3 text-lg font-bold text-ocean-950 outline-none focus:border-sea-300"
          />
          {typed.trim() && (
            <button type="submit" className="rounded-2xl bg-ocean-900 px-5 text-lg font-extrabold text-sand-100">
              Check
            </button>
          )}
        </form>
      )}
      {!typed.trim() && (
        <div className="mt-4 grid gap-2">
          <button
            type="button"
            onClick={() => onReady({ how: 'recalled', at: Date.now() })}
            className="rounded-2xl bg-coral px-5 py-4 text-xl font-extrabold text-white shadow-md transition hover:brightness-105"
            style={{ touchAction: 'manipulation' }}
          >
            {picture ? '👍 I can see it! Show the flags' : '👍 I said it! Show the choices'}
          </button>
          <button
            type="button"
            onClick={() => onReady({ how: 'unsure', at: Date.now() })}
            className="rounded-2xl bg-white/80 px-5 py-3 text-lg font-bold text-ocean-900"
            style={{ touchAction: 'manipulation' }}
          >
            🤔 I’m not sure yet
          </button>
        </div>
      )}
    </div>
  )
}

/** One line above the choices that links them to the first try. */
export function FirstTryNote({ first, picture = false }: { first: FirstTry; picture?: boolean }) {
  return (
    <p className="mt-5 text-center text-lg font-extrabold text-ocean-900">
      {first.typed
        ? `You wrote “${first.typed}”. Which one is right?`
        : first.how === 'unsure'
          ? 'That’s OK! Do any of these help you remember?'
          : picture
            ? 'Now find the one you pictured!'
            : 'Now find your answer!'}
    </p>
  )
}
