/**
 * The grown-ups lock. A parent chooses a PIN; only a salted hash of it is kept
 * on the tablet. Wrong tries lock the screen for longer and longer, and the
 * count survives closing the app, so guessing takes far too long to be worth it.
 */
import type { ParentGate } from './storage'

export const PIN_MIN = 4
export const PIN_MAX = 6

/** Free tries before the first lockout; each wrong try after that locks for longer. */
const FREE_TRIES = 3
const LOCK_MINUTES = [1, 5, 15, 30, 60]

export function validPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(pin)
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Small fallback hash for browsers without Web Crypto (only http pages lack it). */
function fallbackHash(text: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0
  }
  return `fb-${h1.toString(16)}${h2.toString(16)}`
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const text = `${salt}:${pin}`
  try {
    if (globalThis.crypto?.subtle) {
      return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
    }
  } catch {
    /* fall through */
  }
  return fallbackHash(text)
}

export function newSalt(): string {
  try {
    return toHex(crypto.getRandomValues(new Uint8Array(16)).buffer)
  } catch {
    return Math.random().toString(36).slice(2) + Date.now().toString(36)
  }
}

export async function makeGate(pin: string): Promise<ParentGate> {
  const salt = newSalt()
  return { salt, pinHash: await hashPin(pin, salt), failedTries: 0 }
}

export async function pinMatches(gate: ParentGate | undefined, pin: string): Promise<boolean> {
  if (!gate?.pinHash || !gate.salt) return false
  return (await hashPin(pin, gate.salt)) === gate.pinHash
}

export function lockedMsLeft(gate: ParentGate | undefined, now = Date.now()): number {
  return Math.max(0, (gate?.lockedUntil ?? 0) - now)
}

/** The gate after a wrong try: free tries first, then longer and longer lockouts. */
export function afterWrongTry(gate: ParentGate | undefined, now = Date.now()): ParentGate {
  const failedTries = (gate?.failedTries ?? 0) + 1
  const over = failedTries - FREE_TRIES
  const lockedUntil =
    over >= 0
      ? now + LOCK_MINUTES[Math.min(over, LOCK_MINUTES.length - 1)] * 60 * 1000
      : gate?.lockedUntil
  return { ...gate, failedTries, lockedUntil }
}

export function afterRightTry(gate: ParentGate): ParentGate {
  return { ...gate, failedTries: 0, lockedUntil: undefined }
}

/**
 * A sum a grown-up can do in their head but a young child can't guess:
 * a two-digit number times a two-digit number (e.g. 23 × 17).
 * Used before the first PIN is set and when the PIN is forgotten.
 */
export function makePuzzle(rand = Math.random): { a: number; b: number; answer: number } {
  const a = 12 + Math.floor(rand() * 38)
  const b = 12 + Math.floor(rand() * 18)
  return { a, b, answer: a * b }
}
