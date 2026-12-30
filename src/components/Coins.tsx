/** What a lesson earned: a small counter while it runs, and the reasons at the end. */
import { coinReasons, type LessonCoins } from '../lib/coins'

/** Shows only once there is something in it, so nobody watches a zero. */
export function CoinChip({ coins }: { coins: number }) {
  if (!coins) return null
  return (
    <span
      key={coins}
      className="animate-pop rounded-full bg-amber/30 px-2.5 py-1 text-sm font-extrabold text-ocean-950"
      aria-label={`${coins} ${coins === 1 ? 'coin' : 'coins'} earned in this lesson`}
    >
      🪙 {coins}
    </span>
  )
}

export function CoinSummary({ coins, trophy = 0 }: { coins: LessonCoins; trophy?: number }) {
  const reasons = coinReasons(coins)
  if (trophy) reasons.push({ text: 'Your trophy', coins: trophy })
  return (
    <div className="mt-6 rounded-2xl bg-amber/15 px-4 py-3 text-left">
      {reasons.length === 0 ? (
        <p className="text-center text-sm font-bold text-ocean-900">
          🪙 Coins come when places you learned on another day are ready again. See you tomorrow!
        </p>
      ) : (
        <ul className="grid gap-1.5">
          {reasons.map((r) => (
            <li key={r.text} className="flex items-center justify-between gap-3 font-bold text-ocean-950">
              <span>{r.text}</span>
              <span className="shrink-0 font-extrabold">+{r.coins} 🪙</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
