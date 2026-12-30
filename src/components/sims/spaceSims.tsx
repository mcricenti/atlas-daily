/** Earth in space: spin Earth, go around the sun, move the moon, find warm places, change the time. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { geoCircle, geoDistance, geoOrthographic, geoPath } from 'd3-geo'
import { STATE_ZONE } from '../../data/tracks/earthSpace'
import { placeCoords } from '../../data/tracks/helpers'
import type { SimSpec } from '../../data/tracks/sims'
import { getFact } from '../../data/curriculum'
import { FULL_CAMERA, MAP_H, MAP_W } from '../../lib/geoData'
import { loadGlobe, type GlobeData } from '../../lib/globe'
import {
  MONTHS,
  MOON_DAYS,
  TILT,
  YEAR,
  clamp,
  dayFromOrbit,
  dayPart,
  doingAt,
  hourLabel,
  monthOf,
  moonName,
  moonPath,
  orbitAngle,
  seasonOf,
  sunHeight,
  wrap180,
  wrapHour,
  type DayPart,
  type Season,
} from '../../lib/sims'
import { useAtlas } from '../games/gameKit'
import { Btn, CORAL, Grip, INK, LAND, MapUnder, NO_SCROLL, Now, ORANGE, Pic, SEA, SUN, Slide, Stage, SunPic, Txt, useDrag, useFrames, useOnce, type SimProps } from './kit'

type Spec<K extends SimSpec['sim']> = { spec: Extract<SimSpec, { sim: K }> }

// ── Spin Earth: day, night, sunrise, midnight sun ────────────────

const ARCTIC: [number, number] = [15.6, 78.2]
const PART: Record<DayPart, { icon: string; word: string; sky: [string, string] }> = {
  night: { icon: '😴', word: 'Night', sky: ['#050d24', '#1b2b55'] },
  sunrise: { icon: '🌅', word: 'Sunrise', sky: ['#7a86c8', '#ffb27a'] },
  day: { icon: '🏃', word: 'Day', sky: ['#5db7f0', '#d6f0ff'] },
  sunset: { icon: '🌇', word: 'Sunset', sky: ['#5c5a9e', '#ff9068'] },
}

function drawSpin(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: GlobeData | null,
  view: number,
  sunLat: number,
  place: [number, number],
  hint: boolean,
) {
  const R = Math.min(w * 0.38, h * 0.42)
  const cx = w * 0.4
  const cy = h * 0.5
  ctx.fillStyle = '#06121f'
  ctx.fillRect(0, 0, w, h)
  // The sun is far to the right, so the right half of Earth is always the sunny half.
  const glow = ctx.createRadialGradient(w * 1.06, cy, 10, w * 1.06, cy, w * 0.55)
  glow.addColorStop(0, 'rgba(255, 214, 110, 0.95)')
  glow.addColorStop(0.2, 'rgba(255, 190, 90, 0.4)')
  glow.addColorStop(1, 'rgba(255, 190, 90, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = SUN
  ctx.beginPath()
  ctx.arc(w * 1.06, cy, w * 0.17, 0, Math.PI * 2)
  ctx.fill()

  // Rolling the globe leans the north toward the sun (June) or away from it (December).
  const projection = geoOrthographic().scale(R).translate([cx, cy]).rotate([-view, 0, -sunLat]).clipAngle(90).precision(0.7)
  const path = geoPath(projection, ctx)
  ctx.beginPath()
  ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fillStyle = '#1c7f92'
  ctx.fill()
  if (data) {
    ctx.beginPath()
    path(data.land)
    ctx.fillStyle = '#efe3cc'
    ctx.fill()
  }
  // The dark half, with a soft edge
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, R + 0.5, 0, Math.PI * 2)
  ctx.clip()
  const dark = ctx.createLinearGradient(cx - R * 0.14, 0, cx + R * 0.14, 0)
  dark.addColorStop(0, 'rgba(4, 10, 30, 0.8)')
  dark.addColorStop(1, 'rgba(4, 10, 30, 0)')
  ctx.fillStyle = dark
  ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R)
  ctx.restore()

  // The stick Earth spins on
  const lean = (sunLat * Math.PI) / 180
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  for (const s of [1, -1]) {
    ctx.beginPath()
    ctx.moveTo(cx + Math.sin(lean) * R * s, cy - Math.cos(lean) * R * s)
    ctx.lineTo(cx + Math.sin(lean) * R * 1.13 * s, cy - Math.cos(lean) * R * 1.13 * s)
    ctx.stroke()
  }

  // Everything the place's circle passes through in one spin
  ctx.beginPath()
  path(geoCircle().center([0, 90]).radius(90 - place[1])())
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.lineWidth = 1.5
  ctx.setLineDash([5, 6])
  ctx.stroke()
  ctx.setLineDash([])

  const spot = projection(place)
  if (spot && geoDistance(place, [view, 0]) < Math.PI / 2) {
    ctx.beginPath()
    ctx.arc(spot[0], spot[1], 10, 0, Math.PI * 2)
    ctx.fillStyle = '#ff4d3d'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 3.5
    ctx.stroke()
  }
  if (hint) {
    ctx.fillStyle = '#fff'
    ctx.font = `800 ${Math.round(R * 0.16)}px Nunito, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillText('⟵ drag me ⟶', cx, cy + R * 0.62)
  }
}

export function SpinSim({ spec, explorer, onWin, still }: SimProps & Spec<'spin'>) {
  const arctic = spec.goal === 'midnight-sun'
  const home = explorer?.homeState ? getFact(explorer.homeState) : undefined
  const place = useMemo<[number, number]>(
    () => (arctic ? ARCTIC : ((home && placeCoords(home.id)) ?? [-90, 38])),
    [arctic, home],
  )
  const [data, setData] = useState<GlobeData | null>(null)
  // `turned` = how far Earth has spun toward the east, in degrees. It starts at late morning.
  const [turned, setTurned] = useState(0)
  const [june, setJune] = useState(true)
  const [touched, setTouched] = useState(false)
  const [auto, setAuto] = useState(false)
  const [seenNight, setSeenNight] = useState(false)
  const [, win] = useOnce(onWin)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  useEffect(() => {
    let live = true
    loadGlobe('world')
      .then((g) => live && setData(g))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [])

  const sunLat = arctic ? (june ? TILT : -TILT) : 0
  const view = wrap180(place[0] - 45 - turned)
  const sunLon = view + 90
  const part = dayPart(place[0], place[1], sunLon, sunLat)

  const drag = useDrag<HTMLCanvasElement>((_p, phase, step) => {
    setTouched(true)
    setAuto(false)
    const R = Math.min(size.w * 0.38, size.h * 0.42) || 1
    setTurned((t) => t + (step[0] / R) * 57.3)
    if (phase === 'end') settle(part)
  })

  function settle(now: DayPart) {
    if (spec.goal === 'sunrise' && now === 'sunrise') win()
  }

  useFrames(auto, (dt) => setTurned((t) => t + dt * 55))

  useEffect(() => {
    if (spec.goal === 'day-night') {
      if (part === 'night') setSeenNight(true)
      else if (part === 'day' && seenNight) win()
    }
    if ((spec.goal === 'whole-day' || arctic) && Math.abs(turned) >= 360 && (!arctic || june)) win()
  }, [part, seenNight, turned, spec.goal, arctic, june, win])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const fit = () => {
      const r = box.getBoundingClientRect()
      setSize((s) => (Math.abs(s.w - r.width) < 1 && Math.abs(s.h - r.height) < 1 ? s : { w: r.width, h: r.height }))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])

  const canvas = drag.ref
  useEffect(() => {
    const c = canvas.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx || !size.w) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    if (c.width !== Math.round(size.w * ratio)) c.width = Math.round(size.w * ratio)
    if (c.height !== Math.round(size.h * ratio)) c.height = Math.round(size.h * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    drawSpin(ctx, size.w, size.h, data, view, sunLat, place, !touched)
  }, [canvas, size, data, view, sunLat, place, touched])

  const look = PART[part]
  const hour = wrap180(place[0] - sunLon)
  const high = sunHeight(place[0], place[1], sunLon, sunLat)
  const sunX = 200 - Math.sin((hour * Math.PI) / 180) * 165
  // Below the horizon it drops fast, so no sun peeks out at night.
  const sunY = high < 0 ? 96 - high * 2.4 : 96 - high * 0.95
  return (
    <div>
      <div className="grid gap-2">
        <div ref={boxRef} className="relative h-64 overflow-hidden rounded-2xl sm:h-72">
          <canvas
            ref={canvas}
            {...drag.on}
            role="img"
            aria-label="Earth from space, with the sun on the right. Drag to spin it."
            className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
            style={NO_SCROLL}
          />
        </div>
        <Stage>
          <svg viewBox="0 0 400 130" className="w-full" role="img" aria-label={`The sky at the red dot: ${look.word}`}>
            <defs>
              <linearGradient id="sim-sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={look.sky[0]} />
                <stop offset="1" stopColor={look.sky[1]} />
              </linearGradient>
            </defs>
            <rect width="400" height="130" fill="url(#sim-sky)" />
            {part === 'night' &&
              [[34, 18], [90, 40], [146, 14], [230, 40], [288, 22], [340, 52], [374, 16]].map(([x, y]) => (
                <circle key={x} cx={x} cy={y} r="1.6" fill="#fff" />
              ))}
            <SunPic x={sunX} y={sunY} r={15} />
            <rect y="94" width="400" height="40" fill={arctic ? '#eef5fa' : part === 'night' ? '#21513f' : LAND} />
            <Pic x={176} y={88} size={34}>{arctic ? '🏔️' : '🏡'}</Pic>
            <Pic x={224} y={98} size={26}>{arctic && part !== 'night' ? '🐻‍❄️' : look.icon}</Pic>
            <Txt x={34} y={120} size={14}>West</Txt>
            <Txt x={366} y={120} size={14}>East</Txt>
          </svg>
        </Stage>
      </div>
      <Now>
        {arctic ? (june ? 'June' : 'December') : home ? `${home.name}` : 'At the red dot'}: {look.word.toLowerCase()} {look.icon}
        {spec.goal === 'whole-day' || arctic ? ` · spun ${Math.min(100, Math.floor((Math.abs(turned) / 360) * 100))}%` : ''}
      </Now>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {!still && (
          <Btn on={auto} onClick={() => { setTouched(true); setAuto((a) => !a) }}>
            {auto ? '⏸ Stop' : '▶ Let it spin'}
          </Btn>
        )}
        {arctic &&
          [true, false].map((j) => (
            <Btn key={String(j)} on={june === j} onClick={() => { setJune(j); setTurned(0) }}>
              {j ? '☀️ June' : '❄️ December'}
            </Btn>
          ))}
      </div>
    </div>
  )
}

// ── Around the sun ───────────────────────────────────────────────

const SEASON_LOOK: Record<Season, { sky: string; ground: string; tree: string; bits: string }> = {
  Winter: { sky: '#dbe7f0', ground: '#ffffff', tree: '', bits: '⛄' },
  Spring: { sky: '#d3eeff', ground: '#a9d98a', tree: '#f7a8c4', bits: '🌷' },
  Summer: { sky: '#8fd3ff', ground: '#7cc56a', tree: '#3d9a52', bits: '🏖️' },
  Fall: { sky: '#e6e2d6', ground: '#c9b06b', tree: '#e07b39', bits: '🎃' },
}

function SeasonCard({ title, season, south }: { title: string; season: Season; south?: boolean }) {
  const look = SEASON_LOOK[season]
  const bits = south && season === 'Fall' ? '🍂' : south && season === 'Winter' ? '🧣' : look.bits
  const snowy = season === 'Winter' && !south
  return (
    <div className="flex-1 overflow-hidden rounded-2xl text-center" style={{ background: look.sky }}>
      <svg viewBox="0 0 150 84" className="block w-full" role="img" aria-label={`${title}: ${season}`}>
        <rect y="62" width="150" height="24" fill={snowy ? '#fff' : season === 'Winter' ? '#b9c49a' : look.ground} />
        <path d="M45 66 V34 M45 48 L30 32 M45 44 L60 28" stroke="#6b4a2b" strokeWidth="5" strokeLinecap="round" fill="none" />
        {look.tree && [[45, 22, 17], [29, 30, 12], [61, 29, 12]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={look.tree} />)}
        {snowy && <Pic x={64} y={14} size={14}>❄️</Pic>}
        <Pic x={108} y={52} size={34}>{bits}</Pic>
      </svg>
      <p className="bg-sand-100 px-2 py-1.5 text-base font-extrabold leading-tight text-ocean-950">
        {title}: {season}
      </p>
    </div>
  )
}

export function YearSim({ spec, onWin, still }: SimProps & Spec<'year'>) {
  // Start in spring or fall, so every goal needs a move.
  const [day, setDay] = useState(290)
  const [gone, setGone] = useState(0)
  const [touched, setTouched] = useState(false)
  const [auto, setAuto] = useState(false)
  const [, win] = useOnce(onWin)
  const north = seasonOf(day, 'north')
  const south = seasonOf(day, 'south')
  const a = orbitAngle(day)
  const x = 200 + Math.cos(a) * 150
  const y = 118 + Math.sin(a) * 74

  const move = (to: number) => {
    let step = to - (((day % YEAR) + YEAR) % YEAR)
    if (step > YEAR / 2) step -= YEAR
    if (step < -YEAR / 2) step += YEAR
    setDay((d) => d + step)
    setGone((g) => g + step)
  }
  const drag = useDrag<SVGSVGElement>((p) => {
    setTouched(true)
    setAuto(false)
    move(dayFromOrbit(Math.atan2((p[1] - 118) / 74, (p[0] - 200) / 150)))
  })
  useFrames(auto, (dt) => {
    setDay((d) => d + dt * 45)
    setGone((g) => g + dt * 45)
  })
  useEffect(() => {
    if (spec.goal === 'around' && Math.abs(gone) >= YEAR) win()
    if (spec.goal === 'summer' && touched && north === 'Summer') win()
    if (spec.goal === 'south-summer' && touched && south === 'Summer') win()
  }, [spec.goal, gone, touched, north, south, win])

  // Which way the sun is from Earth, for the dark half
  const toSun = (Math.atan2(118 - y, 200 - x) * 180) / Math.PI
  const r = 27
  return (
    <div>
      <Stage className="bg-[#0a1a33]">
        <svg ref={drag.ref} {...drag.on} viewBox="0 0 400 236" className="w-full cursor-grab" style={NO_SCROLL} role="img" aria-label={`Earth going around the sun. It is ${MONTHS[monthOf(day)]}.`}>
          {[[30, 30], [90, 210], [360, 26], [330, 214], [200, 14], [60, 120], [378, 120]].map(([sx, sy]) => (
            <circle key={`${sx}-${sy}`} cx={sx} cy={sy} r="1.4" fill="#fff" opacity="0.8" />
          ))}
          <ellipse cx="200" cy="118" rx="150" ry="74" fill="none" stroke="#ffffff66" strokeWidth="2.5" strokeDasharray="6 7" />
          <SunPic x={200} y={118} r={28} />
          <g transform={`translate(${x} ${y})`}>
            <g transform="rotate(23.4)">
              <line y1={-r - 13} y2={r + 13} stroke="#fff" strokeWidth="3" strokeLinecap="round" />
              <circle r={r} fill={SEA} />
              <ellipse cx={-9} cy={-10} rx={9} ry={8} fill={LAND} />
              <ellipse cx={10} cy={12} rx={9} ry={6} fill={LAND} />
              <ellipse cx={8} cy={-15} rx={6} ry={4} fill={LAND} />
              <line x1={-r} x2={r} stroke="#ffffffaa" strokeWidth="1.5" strokeDasharray="4 4" />
              <circle cx={-6} cy={-13} r="3.6" fill="#ff4d3d" stroke="#fff" strokeWidth="1.4" />
              <circle cx={12} cy={13} r="3.6" fill={ORANGE} stroke="#fff" strokeWidth="1.4" />
            </g>
            <path d={`M0,${-r} A${r},${r} 0 0 0 0,${r} Z`} transform={`rotate(${toSun})`} fill="#04102a" opacity="0.6" />
            <Txt x={24} y={-r - 12} size={13} color="#fff" halo="#0a1a33">N</Txt>
          </g>
          <Grip x={x} y={y} r={r + 12} hint={!touched} />
        </svg>
      </Stage>
      <Now>
        {MONTHS[monthOf(day)]}
        {spec.goal === 'around' ? ` · ${Math.min(100, Math.floor((Math.abs(gone) / YEAR) * 100))}% of the way around` : ''}
      </Now>
      <div className="mt-2 flex gap-2">
        <SeasonCard title="🔴 United States" season={north} />
        <SeasonCard title="🟠 Australia" season={south} south />
      </div>
      {!still && (
        <div className="mt-2 text-center">
          <Btn on={auto} onClick={() => { setTouched(true); setAuto((v) => !v) }}>{auto ? '⏸ Stop' : '▶ Play the year'}</Btn>
        </div>
      )}
    </div>
  )
}

// ── Fly to a star ────────────────────────────────────────────────

/** The same pretend-random spot every time, from 0 to 1. */
const scatter = (i: number, seed: number) => {
  const v = Math.sin((i + 1) * seed) * 43758.5453
  return v - Math.floor(v)
}

export function StarSim({ onWin }: SimProps) {
  const [near, setNear] = useState(0)
  const [, win] = useOnce(onWin)
  useEffect(() => {
    if (near >= 96) win()
  }, [near, win])
  // Twice as close looks twice as big.
  const r = Math.min(120, 2.2 / (1.018 - near / 100))
  return (
    <div>
      <Stage className="bg-[#050d24]">
        <svg viewBox="0 0 400 220" className="w-full" role="img" aria-label="A star seen from a rocket">
          {Array.from({ length: 34 }, (_, i) => (
            <circle key={i} cx={scatter(i, 12.9) * 400} cy={scatter(i, 78.2) * 220} r={0.8 + (i % 3) * 0.5} fill="#fff" opacity="0.75" />
          ))}
          <circle cx="200" cy="105" r={r * 1.5} fill={ORANGE} opacity="0.25" />
          <circle cx="200" cy="105" r={r * 1.2} fill={ORANGE} opacity="0.4" />
          <circle cx="200" cy="105" r={r} fill={SUN} />
          {near < 60 && <path d="M200 60 l-7 14 h14 z" transform="rotate(180 200 74)" fill={CORAL} />}
          <Pic x={200} y={196} size={36} spin={-45}>🚀</Pic>
        </svg>
      </Stage>
      <Slide label="How close the rocket is to the star" value={near} onChange={setNear} from="🌍" to="🌟" />
      <Now>{near < 35 ? 'Very far away: just a tiny dot' : near < 85 ? 'Closer: it is growing!' : 'Up close: it is a giant, hot sun!'}</Now>
    </div>
  )
}

// ── The moon ─────────────────────────────────────────────────────

export function MoonSim({ onWin, still }: SimProps) {
  const [angle, setAngle] = useState(50)
  const [touched, setTouched] = useState(false)
  const [auto, setAuto] = useState(false)
  const [, win] = useOnce(onWin)
  const a = (angle * Math.PI) / 180
  // The sun is on the right. The moon goes around the way it does seen from above the North Pole.
  const x = 128 + Math.cos(a) * 92
  const y = 118 - Math.sin(a) * 92
  const name = moonName(angle)
  const drag = useDrag<SVGSVGElement>((p) => {
    setTouched(true)
    setAuto(false)
    setAngle((Math.atan2(118 - p[1], p[0] - 128) * 180) / Math.PI)
  })
  useFrames(auto, (dt) => setAngle((v) => v + dt * 40))
  useEffect(() => {
    if (touched && name === 'Full moon') win()
  }, [touched, name, win])
  const turn = ((angle % 360) + 360) % 360
  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-[1.35fr_1fr]">
        <Stage className="bg-[#0a1a33]">
          <svg ref={drag.ref} {...drag.on} viewBox="0 0 300 236" className="w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="The moon going around Earth. Drag the moon.">
            <circle cx="128" cy="118" r="92" fill="none" stroke="#ffffff66" strokeWidth="2.5" strokeDasharray="6 7" />
            {[50, 95, 141, 186].map((ry) => (
              <path key={ry} d={`M296,${ry} h-34 m8,-6 l-8,6 l8,6`} fill="none" stroke={SUN} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            ))}
            <Txt x={262} y={26} size={13} color={SUN} halo="#0a1a33">Sunlight</Txt>
            <circle cx="128" cy="118" r="27" fill={SEA} />
            <ellipse cx="119" cy="109" rx="10" ry="8" fill={LAND} />
            <ellipse cx="137" cy="130" rx="9" ry="7" fill={LAND} />
            <path d="M128,91 A27,27 0 0 0 128,145 Z" fill="#04102a" opacity="0.6" />
            <Pic x={128} y={118} size={17}>👀</Pic>
            {/* The sun always lights the half of the moon that faces it */}
            <circle cx={x} cy={y} r="17" fill="#3b4252" />
            <path d={`M${x},${y - 17} A17,17 0 0 1 ${x},${y + 17} Z`} fill="#f4f1e4" />
            <Grip x={x} y={y} r={27} hint={!touched} />
          </svg>
        </Stage>
        <Stage className="bg-[#050d24]">
          <svg viewBox="0 0 200 180" className="mx-auto h-40 w-full sm:h-full" role="img" aria-label={`From Earth you see: ${name}`}>
            {[[20, 26], [176, 40], [30, 140], [168, 150], [100, 14]].map(([sx, sy]) => <circle key={sx} cx={sx} cy={sy} r="1.5" fill="#fff" />)}
            <g transform="translate(100 84)">
              <circle r="56" fill="#222a3b" />
              <path d={moonPath(angle, 56)} fill="#f7f3df" />
              <g opacity="0.13">
                <circle cx="-18" cy="-14" r="11" /><circle cx="20" cy="8" r="8" /><circle cx="-6" cy="26" r="7" /><circle cx="18" cy="-28" r="6" />
              </g>
            </g>
            <Txt x={100} y={168} size={15} color="#fff" halo="#050d24">What you see</Txt>
          </svg>
        </Stage>
      </div>
      <Now>{name} · day {Math.round((turn / 360) * MOON_DAYS)} of about {Math.round(MOON_DAYS)}</Now>
      {!still && (
        <div className="mt-2 text-center">
          <Btn on={auto} onClick={() => { setTouched(true); setAuto((v) => !v) }}>{auto ? '⏸ Stop' : '▶ Play a month'}</Btn>
        </div>
      )}
    </div>
  )
}

// ── Hot and cold places ──────────────────────────────────────────

function warmth(lat: number) {
  const a = Math.abs(lat)
  if (a < 15) return { word: 'Hot all year', scene: ['🌴', '🦜', '🌴'], sky: '#a8e0c0', level: 0.95 }
  if (a < 35) return { word: 'Warm', scene: ['🌵', '🦎', '🌾'], sky: '#ffe6ad', level: 0.75 }
  if (a < 55) return { word: 'Warm summers, cold winters', scene: ['🌳', '🏡', '🍂'], sky: '#cfe9ff', level: 0.5 }
  if (a < 68) return { word: 'Cold', scene: ['🌲', '🫎', '🌲'], sky: '#d6e4ee', level: 0.27 }
  return { word: 'Freezing', scene: ['🧊', lat > 0 ? '🐻‍❄️' : '🐧', '❄️'], sky: '#eaf4fc', level: 0.08 }
}

export function SunAngleSim({ spec, onWin }: SimProps & Spec<'sun-angle'>) {
  const [lat, setLat] = useState(spec.goal === 'hot' ? 58 : 20)
  const [touched, setTouched] = useState(false)
  const [, win] = useOnce(onWin)
  const cx = 96
  const cy = 125
  const R = 98
  const drag = useDrag<SVGSVGElement>((p, phase) => {
    setTouched(true)
    const to = clamp((Math.atan2(cy - p[1], Math.max(p[0] - cx, 0)) * 180) / Math.PI, -86, 86)
    setLat(to)
    if (phase === 'end' && (spec.goal === 'hot' ? Math.abs(to) < 13 : Math.abs(to) > 70)) win()
  })
  const a = (lat * Math.PI) / 180
  const hx = cx + Math.cos(a) * R
  const hy = cy - Math.sin(a) * R
  const w = warmth(lat)
  // A sunbeam of one width: near the poles it lands on a much longer stretch of ground.
  const half = 13
  const edge = (y: number) => cx + Math.sqrt(Math.max(0, R * R - (y - cy) ** 2))
  const top = clamp(hy - half, cy - R, cy + R)
  const low = clamp(hy + half, cy - R, cy + R)
  return (
    <div>
      <Stage className="bg-[#0a1a33]">
        <svg ref={drag.ref} {...drag.on} viewBox="0 0 400 250" className="w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="Sunlight landing on Earth. Drag the house.">
          <SunPic x={420} y={cy} r={56} />
          {[-88, -58, -28, 0, 28, 58, 88].map((d) => (
            <line key={d} x1={352} x2={edge(cy + d) + 8} y1={cy + d} y2={cy + d} stroke={SUN} strokeOpacity="0.3" strokeWidth="2" strokeDasharray="8 8" />
          ))}
          <path d={`M${edge(top)},${top} H356 V${low} H${edge(low)} A${R},${R} 0 0 0 ${edge(top)},${top} Z`} fill={SUN} opacity="0.45" />
          <circle cx={cx} cy={cy} r={R} fill={SEA} />
          <path d={`M${cx - 20},${cy - 70} q34,-14 44,14 q8,30 -16,34 q-36,4 -28,-48 Z M${cx + 4},${cy + 14} q34,-10 36,16 q-4,40 -28,38 q-24,-20 -8,-54 Z`} fill={LAND} />
          <line x1={cx - R} x2={cx + R} y1={cy} y2={cy} stroke="#fff" strokeWidth="2.5" strokeDasharray="7 6" />
          <Txt x={cx - 30} y={cy - 6} size={13} color="#fff" halo="#00000066">Equator</Txt>
          <path d={`M${edge(top)},${top} A${R},${R} 0 0 1 ${edge(low)},${low}`} fill="none" stroke={SUN} strokeWidth={3 + 9 * Math.cos(a)} strokeLinecap="round" />
          <g transform={`translate(${hx} ${hy}) rotate(${90 - lat})`}>
            <Pic x={0} y={-15} size={32}>🏠</Pic>
          </g>
          <Grip x={hx + Math.cos(a) * 14} y={hy - Math.sin(a) * 14} r={27} hint={!touched} />
          {/* Thermometer */}
          <g transform="translate(300 34)">
            <rect x="-9" y="0" width="18" height="150" rx="9" fill="#fff" stroke={INK} strokeWidth="2" />
            <circle cy="160" r="17" fill="#e63946" stroke={INK} strokeWidth="2" />
            <rect x="-5" y={148 - w.level * 140} width="10" height={w.level * 140 + 8} rx="5" fill="#e63946" />
          </g>
        </svg>
      </Stage>
      <div className="mt-2 flex items-center justify-center gap-4 rounded-2xl py-2 text-4xl" style={{ background: w.sky }} aria-hidden>
        {w.scene.map((s, i) => <span key={i}>{s}</span>)}
      </div>
      <Now>
        {w.word}: {Math.abs(lat) < 35 ? 'the sun shines strong and straight' : Math.abs(lat) < 60 ? 'the sunlight is spread out more' : 'the sunlight is low and spread thin'}
      </Now>
    </div>
  )
}

// ── Time zones ───────────────────────────────────────────────────

const CITIES = [
  { name: 'California', off: -8, at: [-118.2, 34] },
  { name: 'New York', off: -5, at: [-74, 40.7] },
  { name: 'London', off: 0, at: [0, 51.5] },
  { name: 'Japan', off: 9, at: [139.7, 35.7] },
] as const
const US_ZONES = [
  { name: 'Pacific', off: -8, color: '#7ed6c1' },
  { name: 'Mountain', off: -7, color: '#ffd166' },
  { name: 'Central', off: -6, color: '#8ecae6' },
  { name: 'Eastern', off: -5, color: '#e07a5f' },
] as const

function ClockCard({ name, hour, color }: { name: string; hour: number; color?: string }) {
  const h = wrapHour(hour)
  const doing = doingAt(h)
  const a = ((h % 12) / 12) * 2 * Math.PI
  const m = (h % 1) * 2 * Math.PI
  const dark = h < 6.5 || h >= 19.5
  return (
    <div className={`min-w-0 flex-1 rounded-2xl p-1.5 text-center ${dark ? 'bg-[#16264f] text-white' : 'bg-[#dff1ff] text-ocean-950'}`}>
      <p className="truncate text-xs font-extrabold sm:text-sm">
        {color && <span className="mr-1 inline-block h-3 w-3 rounded-full" style={{ background: color }} />}
        {name}
      </p>
      <svg viewBox="-40 -40 80 80" className="mx-auto h-16 w-16 sm:h-20 sm:w-20" role="img" aria-label={`${name}: ${hourLabel(h)}`}>
        <circle r="36" fill="#fff" stroke={INK} strokeWidth="3" />
        {Array.from({ length: 12 }, (_, k) => (
          <line key={k} y1="-32" y2="-27" stroke="#0b3d4a88" strokeWidth="2.5" transform={`rotate(${k * 30})`} />
        ))}
        <line x2={Math.sin(m) * 25} y2={-Math.cos(m) * 25} stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <line x2={Math.sin(a) * 17} y2={-Math.cos(a) * 17} stroke={CORAL} strokeWidth="5" strokeLinecap="round" />
        <circle r="3.5" fill={INK} />
      </svg>
      <p className="text-sm font-extrabold sm:text-base">{hourLabel(h)}</p>
      <p className="text-xs font-bold sm:text-sm">
        <span className="text-xl">{doing.icon}</span> {doing.word}
      </p>
    </div>
  )
}

export function ZonesSim({ spec, onWin }: SimProps & Spec<'zones'>) {
  const us = spec.map === 'us'
  const atlas = useAtlas(us ? 'us' : 'world', 0)
  // The time at the prime meridian, in hours. It starts early in the morning in New York.
  const [utc, setUtc] = useState(us ? 14 : 12)
  const [touched, setTouched] = useState(false)
  const [, win] = useOnce(onWin)
  const ny = Math.floor(wrapHour(utc - 5) + 0.01)
  const check = () => {
    if (ny === (us ? 15 : 12)) win()
  }
  // The clocks move an hour for every 15 degrees the sun crosses.
  const drag = useDrag<SVGSVGElement>((_p, phase, step) => {
    setTouched(true)
    setUtc((u) => u - (step[0] / MAP_W) * 24)
    if (phase === 'end') check()
  })
  const fills = useMemo(() => {
    if (!us) return undefined
    const out: Record<string, string> = {}
    for (const [id, zone] of Object.entries(STATE_ZONE)) {
      const name = getFact(id)?.name
      if (name) out[name] = US_ZONES.find((z) => z.name === zone)!.color
    }
    return out
  }, [us])
  const top = MAP_H / 2 - MAP_W / 4
  const cam = us ? FULL_CAMERA : { x: 0, y: top, w: MAP_W, h: MAP_W / 2 }
  const sunX = MAP_W / 2 + (wrap180((12 - utc) * 15) / 360) * MAP_W
  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-[#0f5363]" style={{ aspectRatio: `${cam.w} / ${cam.h}` }}>
        {atlas && <MapUnder atlas={atlas} camera={cam} fills={fills} />}
        {!us && (
          <svg ref={drag.ref} {...drag.on} viewBox={`${cam.x} ${cam.y} ${cam.w} ${cam.h}`} className="absolute inset-0 h-full w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="A world map with day and night. Drag the sun.">
            {[-1, 0, 1].map((k) => (
              <rect key={k} x={sunX + MAP_W / 4 + k * MAP_W} y={top} width={MAP_W / 2} height={MAP_W / 2} fill="#04102a" opacity="0.62" />
            ))}
            {[-1, 0, 1].map((k) => <SunPic key={k} x={sunX + k * MAP_W} y={MAP_H / 2} r={34} />)}
            <Grip x={sunX} y={MAP_H / 2} r={60} hint={!touched} />
            {CITIES.map((c) => {
              const cx = MAP_W / 2 + (c.at[0] / 360) * MAP_W
              const cy = MAP_H / 2 - (c.at[1] / 360) * MAP_W
              return (
                <g key={c.name} style={{ pointerEvents: 'none' }}>
                  <circle cx={cx} cy={cy} r="9" fill="#ff4d3d" stroke="#fff" strokeWidth="3.5" />
                  <Txt x={cx} y={cy - 18} size={24}>{c.name}</Txt>
                </g>
              )
            })}
          </svg>
        )}
      </div>
      {us && (
        <>
          <Slide label="Time in the Eastern time zone" value={wrapHour(utc - 5)} max={23.9} onChange={(v) => setUtc(v + 5)} from="🌙" to="🌙" />
          <div className="text-center text-sm font-bold text-ocean-800">The pale states use more than one time zone. Alaska and Hawaii have their own.</div>
        </>
      )}
      <div className="mt-2 flex gap-1.5">
        {us
          ? US_ZONES.map((z) => <ClockCard key={z.name} name={z.name} hour={utc + z.off} color={z.color} />)
          : CITIES.map((c) => <ClockCard key={c.name} name={c.name} hour={utc + c.off} />)}
      </div>
      {us && ny === 15 && <UsWin win={win} />}
      <Now>{us ? 'Slide to change the time' : 'It is noon where the sun is'}</Now>
    </div>
  )
}

function UsWin({ win }: { win: () => void }) {
  // Wait until the slider rests on 3 o'clock, not just passes it.
  useEffect(() => {
    const t = window.setTimeout(win, 700)
    return () => window.clearTimeout(t)
  }, [win])
  return null
}
