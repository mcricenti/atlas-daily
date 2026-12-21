import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Explorer } from '../lib/storage'
import { markReportSeen, weeklyReport, weeklyReportText } from '../lib/weeklyReport'

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`)

/** Grown-ups: the last 7 days for one child, what's next, and what keeps slipping. */
export function WeeklyReportCard({ explorer }: { explorer: Explorer }) {
  const [now] = useState(() => Date.now())
  const r = useMemo(() => weeklyReport(explorer, now), [explorer, now])
  const [copied, setCopied] = useState('')

  useEffect(() => {
    markReportSeen(now)
  }, [now])

  const day = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  const trend =
    r.accuracy !== null && r.lastWeekAccuracy !== null
      ? r.accuracy - r.lastWeekAccuracy >= 0.05
        ? ' ↑ up from last week'
        : r.lastWeekAccuracy - r.accuracy >= 0.05
          ? ' ↓ down from last week'
          : ' about the same as last week'
      : ''

  return (
    <section className="weekly-report rounded-3xl bg-white/80 p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl text-ocean-950">{explorer.name}’s week</h2>
        <p className="text-xs font-bold text-ocean-700">
          {day(r.from)} to {day(r.to)}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Days practiced" value={`${r.daysPracticed} of 7`} />
        <Stat label="Answers" value={String(r.answers)} />
        <Stat label="Right" value={pct(r.accuracy)} sub={trend} />
      </div>

      <div className="mt-4 space-y-3 text-sm text-ocean-900">
        <Block title={`Learned this week (${r.learned.length})`}>
          {r.learned.length ? r.learned.map((f) => f.name).join(', ') : 'No new places this week.'}
          {r.weeklyChallenge && (
            <span className="block font-semibold">
              Weekly challenge: {r.weeklyChallenge.correct} of {r.weeklyChallenge.total} right.
            </span>
          )}
        </Block>
        <Block title="Coming up">
          Now on <b>{r.unitTitle}</b> ({r.unitStrong} of {r.unitTotal} strong).{' '}
          {r.comingUp.length
            ? `Next new places: ${r.comingUp.map((f) => f.name).join(', ')}.`
            : 'Every place in this unit has been taught; reviews and the unit map challenge come next.'}{' '}
          {r.reviewsNextWeek} learned places come back for review in the next 7 days.
        </Block>
        {r.tracks.length > 0 && (
          <Block title="Explorer tracks">
            <ul className="mt-1 space-y-0.5">
              {r.tracks.map((t) => (
                <li key={t.title}>
                  <b>{t.title}:</b>{' '}
                  {t.learned.length ? `new this week: ${t.learned.slice(0, 10).join(', ')}${t.learned.length > 10 ? ` and ${t.learned.length - 10} more` : ''}` : 'nothing new this week'}{' '}
                  <span className="text-ocean-700">({t.strong} of {t.met} met are strong)</span>
                </li>
              ))}
            </ul>
          </Block>
        )}
        <Block title="Keeps missing (last 2 weeks)">
          {r.keepMissing.length ? (
            <ul className="mt-1 space-y-0.5">
              {r.keepMissing.map((m) => (
                <li key={m.fact.id} className="flex justify-between font-bold">
                  <span>
                    {m.fact.name}
                    {m.fact.capital && <span className="font-semibold text-ocean-700"> · {m.fact.capital}</span>}
                  </span>
                  <span className="text-coral">
                    missed {m.misses} of {m.tries}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            'Nothing stands out. 🎉'
          )}
        </Block>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 print:hidden">
        <button
          type="button"
          onClick={() =>
            void navigator.clipboard
              ?.writeText(weeklyReportText(explorer.name, r))
              .then(() => setCopied('Copied. Paste it into a note or message.'))
              .catch(() => setCopied('This browser wouldn’t copy; try Print instead.'))
          }
          className="rounded-xl bg-ocean-900 px-4 py-2 text-sm font-extrabold text-sand-100"
        >
          Copy as text
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-xl bg-sand-100 px-4 py-2 text-sm font-extrabold text-ocean-900"
        >
          Print
        </button>
        {copied && <p className="self-center text-xs font-bold text-ocean-700">{copied}</p>}
      </div>
    </section>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-sand-100 px-2 py-3">
      <div className="font-display text-2xl text-ocean-950">{value}</div>
      <div className="text-[11px] font-bold uppercase tracking-wide text-ocean-700">{label}</div>
      {sub && <div className="text-[11px] font-semibold text-ocean-700">{sub}</div>}
    </div>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-xs font-extrabold uppercase tracking-wide text-ocean-700">{title}</p>
      <div className="mt-0.5 font-semibold">{children}</div>
    </div>
  )
}
