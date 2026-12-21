/**
 * The weekly grown-ups report: what a child learned in the last 7 days, what's
 * coming up next, and which places they keep missing. Built only from progress
 * already saved on the tablet (or in the cloud), so it works offline.
 */
import { factsForUnit, getFact, getUnit, type GeoFact } from '../data/curriculum'
import { TRACKS, TRACK_ITEMS } from '../data/tracks'
import { isDue } from './srs'
import { todayKey, unitProgress, type Explorer } from './storage'

const DAY = 24 * 60 * 60 * 1000

export type MissedPlace = { fact: GeoFact; misses: number; tries: number }

export type WeeklyReport = {
  from: number
  to: number
  daysPracticed: number
  answers: number
  /** Share of right answers this week (null with no answers) */
  accuracy: number | null
  /** The same for the week before, to compare */
  lastWeekAccuracy: number | null
  learned: GeoFact[]
  weeklyChallenge: { correct: number; total: number } | null
  unitTitle: string
  unitStrong: number
  unitTotal: number
  /** New places the next lessons will teach, in order */
  comingUp: GeoFact[]
  /** Places already learned that come back for review in the next 7 days */
  reviewsNextWeek: number
  keepMissing: MissedPlace[]
  /** Explorer tracks: what was met this week in each, and how many are strong */
  tracks: TrackWeek[]
}

export type TrackWeek = { title: string; learned: string[]; met: number; strong: number }

export function weeklyReport(explorer: Explorer, now = Date.now()): WeeklyReport {
  const from = now - 7 * DAY
  const log = explorer.log ?? []
  const week = log.filter((l) => l.t >= from && l.t < now)
  const before = log.filter((l) => l.t >= from - 7 * DAY && l.t < from)
  const share = (list: typeof log) => (list.length ? list.filter((l) => l.ok).length / list.length : null)

  const learned = explorer.introduced
    .map((id) => ({ fact: getFact(id), at: explorer.cards[id]?.introducedAt ?? 0 }))
    .filter((x): x is { fact: GeoFact; at: number } => Boolean(x.fact) && x.at >= from && x.at < now)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.fact)

  const boss = [...(explorer.bosses ?? [])].reverse().find((b) => b.t >= from && b.t < now)

  const unit = getUnit(explorer.currentUnitId)
  const progress = unitProgress(explorer, explorer.currentUnitId)
  // About a week of lessons' worth of new places.
  const perLesson = explorer.dailyNewLimit ?? 3
  const comingUp = factsForUnit(explorer.currentUnitId, explorer)
    .filter((f) => !explorer.introduced.includes(f.id))
    .slice(0, perLesson * 5)

  const reviewsNextWeek = explorer.introduced.filter((id) => {
    const card = explorer.cards[id]
    return card && isDue(card, now + 7 * DAY)
  }).length

  // Misses in the last two weeks, so one bad day doesn't dominate.
  const tally = new Map<string, { misses: number; tries: number }>()
  for (const l of log) {
    if (l.t < now - 14 * DAY || l.t >= now) continue
    const t = tally.get(l.f) ?? { misses: 0, tries: 0 }
    t.tries += 1
    if (!l.ok) t.misses += 1
    tally.set(l.f, t)
  }
  const keepMissing = [...tally.entries()]
    .filter(([, t]) => t.misses >= 2)
    .map(([id, t]) => ({ fact: getFact(id), ...t }))
    .filter((x): x is MissedPlace => Boolean(x.fact))
    .sort((a, b) => b.misses - a.misses || b.misses / b.tries - a.misses / a.tries)
    .slice(0, 6)

  const tracks: TrackWeek[] = TRACKS.map((t) => {
    const items = TRACK_ITEMS.filter((i) => i.track === t.id && explorer.cards[i.id]?.introducedAt)
    return {
      title: t.title,
      learned: items
        .filter((i) => {
          const at = explorer.cards[i.id].introducedAt ?? 0
          return at >= from && at < now
        })
        .map((i) => i.title),
      met: items.length,
      strong: items.filter((i) => (explorer.cards[i.id].repetitions ?? 0) >= 3).length,
    }
  }).filter((t) => t.met > 0)

  return {
    tracks,
    from,
    to: now,
    daysPracticed: new Set(week.map((l) => todayKey(new Date(l.t)))).size,
    answers: week.length,
    accuracy: share(week),
    lastWeekAccuracy: share(before),
    learned,
    weeklyChallenge: boss ? { correct: boss.correct, total: boss.total } : null,
    unitTitle: unit?.title ?? '',
    unitStrong: progress.strong,
    unitTotal: progress.total,
    comingUp,
    reviewsNextWeek,
    keepMissing,
  }
}

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`)

function names(facts: GeoFact[], max = 12): string {
  if (!facts.length) return 'none'
  const shown = facts.slice(0, max).map((f) => f.name)
  return facts.length > max ? `${shown.join(', ')} and ${facts.length - max} more` : shown.join(', ')
}

/** The report as plain text, for a grown-up to paste wherever they like. */
export function weeklyReportText(name: string, r: WeeklyReport): string {
  const day = (t: number) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const lines = [
    `Atlas Daily: ${name}'s week (${day(r.from)} to ${day(r.to)})`,
    `Practiced on ${r.daysPracticed} of 7 days, ${r.answers} answers, ${pct(r.accuracy)} right` +
      (r.lastWeekAccuracy !== null ? ` (week before: ${pct(r.lastWeekAccuracy)})` : '') +
      '.',
    `Learned this week: ${names(r.learned)}.`,
  ]
  if (r.weeklyChallenge) {
    lines.push(`Weekly challenge: ${r.weeklyChallenge.correct} of ${r.weeklyChallenge.total}.`)
  }
  lines.push(
    `Now on: ${r.unitTitle} (${r.unitStrong} of ${r.unitTotal} strong).`,
    `Coming up: ${names(r.comingUp)}; ${r.reviewsNextWeek} places come back for review.`,
    `Keeps missing: ${
      r.keepMissing.length
        ? r.keepMissing.map((m) => `${m.fact.name} (${m.misses} of ${m.tries})`).join(', ')
        : 'nothing stands out'
    }.`,
  )
  for (const t of r.tracks) {
    lines.push(
      `${t.title}: ${t.learned.length ? `new this week: ${t.learned.slice(0, 10).join(', ')}${t.learned.length > 10 ? ` and ${t.learned.length - 10} more` : ''}` : 'nothing new this week'} (${t.strong} of ${t.met} met are strong).`,
    )
  }
  return lines.join('\n')
}

/** Week number used to show "new weekly report" once a week (weeks start Sunday). */
export function reportWeekKey(now = Date.now()): string {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - d.getDay())
  return todayKey(d)
}

const SEEN_KEY = 'atlas-daily-report-seen'

/** Whether a grown-up has opened this week's report on this tablet. */
export function reportSeenThisWeek(now = Date.now()): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === reportWeekKey(now)
  } catch {
    return true
  }
}

export function markReportSeen(now = Date.now()) {
  try {
    localStorage.setItem(SEEN_KEY, reportWeekKey(now))
  } catch {
    /* private mode: the reminder just shows again */
  }
}
