/** Weather and climate: a month of weather, a weather station, the water cycle, a tall mountain and big storms. */
import { useEffect, useState } from 'react'
import { geoContains } from 'd3-geo'
import type { SimSpec } from '../../data/tracks/sims'
import { boundsForBox, cameraFor, cameraToViewBox } from '../../lib/geoData'
import { loadGlobe, type GlobeData } from '../../lib/globe'
import {
  CLIMATE_DAYS,
  KILI_FEET,
  WARM_SEA_TO,
  alongCourse,
  clamp,
  courseMarks,
  followFinger,
  hurricaneStep,
  kiliTemp,
  kiliZone,
  smoothCourse,
  thunderDelay,
  weatherDay,
  type ClimatePlace,
  type HurricaneSpot,
} from '../../lib/sims'
import { playRumble, playTap } from '../../lib/sfx'
import { useAtlas } from '../games/gameKit'
import { Btn, CORAL, Grip, HoldBtn, INK, LAND, MapUnder, NO_SCROLL, Now, Pic, SEA, Slide, Stage, SunPic, Txt, useDrag, useFrames, useOnce, type SimProps } from './kit'

type Spec<K extends SimSpec['sim']> = { spec: Extract<SimSpec, { sim: K }> }

function Thermometer({ x, y, h, level, label }: { x: number; y: number; h: number; level: number; label?: string }) {
  const l = clamp(level, 0.04, 1)
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-9" width="18" height={h} rx="9" fill="#fff" stroke={INK} strokeWidth="2" />
      <circle cy={h + 8} r="16" fill="#e63946" stroke={INK} strokeWidth="2" />
      <rect x="-5" y={h - l * (h - 8)} width="10" height={l * (h - 8) + 8} rx="5" fill="#e63946" />
      {label && <Txt x={0} y={-8} size={17}>{label}</Txt>}
    </g>
  )
}

// ── A month of weather ───────────────────────────────────────────

const PLACES: { id: ClimatePlace; icon: string; name: string; climate: string }[] = [
  { id: 'rainforest', icon: '🌴', name: 'Rainforest', climate: 'hot and rainy' },
  { id: 'desert', icon: '🌵', name: 'Desert', climate: 'very dry' },
  { id: 'seasons', icon: '🏡', name: 'Four seasons', climate: 'a mix of everything' },
  { id: 'polar', icon: '🐧', name: 'Polar', climate: 'freezing' },
]
const MONTH = 30

export function ClimateSim({ spec, onWin }: SimProps & Spec<'climate'>) {
  const [place, setPlace] = useState(spec.place)
  const [days, setDays] = useState<{ icon: string; word: string }[]>([])
  const [fast, setFast] = useState(false)
  const [, win] = useOnce(onWin)
  const full = days.length >= MONTH
  const next = () => setDays((d) => (d.length >= MONTH ? d : [...d, weatherDay(place, Math.random())]))
  useEffect(() => {
    if (!fast || full) return
    const t = window.setInterval(() => setDays((d) => (d.length >= MONTH ? d : [...d, weatherDay(place, Math.random())])), 90)
    return () => window.clearInterval(t)
  }, [fast, full, place])
  useEffect(() => {
    if (full) win()
  }, [full, win])
  const today = days[days.length - 1]
  const info = PLACES.find((p) => p.id === place)!
  const counts = CLIMATE_DAYS[place].map((s) => ({ ...s, n: days.filter((d) => d.icon === s.icon).length }))
  return (
    <div>
      <div className="grid grid-cols-4 gap-1.5">
        {PLACES.map((p) => (
          <Btn key={p.id} on={place === p.id} className="px-1 text-xs sm:text-sm" onClick={() => { setPlace(p.id); setDays([]); setFast(false) }}>
            <span className="block text-2xl">{p.icon}</span>
            {p.name}
          </Btn>
        ))}
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-[1.6fr_1fr]">
        <div className="grid grid-cols-10 gap-1 rounded-2xl bg-[#e3f1fb] p-2" role="img" aria-label={`${days.length} days of weather`}>
          {Array.from({ length: MONTH }, (_, i) => (
            <span key={i} className="flex aspect-square items-center justify-center rounded-lg bg-white/80 text-lg sm:text-xl">
              {days[i] ? <span className="animate-pop">{days[i].icon}</span> : <span className="text-xs font-bold text-ocean-900/30">{i + 1}</span>}
            </span>
          ))}
        </div>
        <div className="flex flex-col justify-center gap-1.5 rounded-2xl bg-sand-100 p-3">
          {counts.map((c) => (
            <div key={c.icon} className="flex items-center gap-2 text-lg font-extrabold text-ocean-950">
              <span>{c.icon}</span>
              <span className="h-4 flex-1 overflow-hidden rounded-full bg-white">
                <span className="block h-full rounded-full bg-amber transition-all" style={{ width: `${(c.n / MONTH) * 100}%` }} />
              </span>
              <span className="w-6 text-right text-base">{c.n}</span>
            </div>
          ))}
        </div>
      </div>
      <Now>
        {full
          ? `The climate here is ${info.climate}.`
          : today
            ? `Weather today: ${today.word.toLowerCase()} ${today.icon}`
            : 'What will the weather be?'}
      </Now>
      <div className="mt-2 flex justify-center gap-2">
        <Btn main onClick={() => { playTap(); next() }} disabled={full}>Next day</Btn>
        <Btn onClick={() => setFast(true)} disabled={full || fast}>⏩ Whole month</Btn>
        {full && <Btn onClick={() => { setDays([]); setFast(false) }}>↺ Again</Btn>}
      </div>
    </div>
  )
}

// ── Weather station ──────────────────────────────────────────────

const WIND = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast']

export function ToolsSim({ onWin }: SimProps) {
  const [heat, setHeat] = useState(35)
  const [raining, setRaining] = useState(false)
  const [rain, setRain] = useState(0)
  const [wind, setWind] = useState(200)
  const [time, setTime] = useState(0)
  const [used, setUsed] = useState({ heat: false, rain: false, wind: false })
  const [, win] = useOnce(onWin)
  useFrames(true, (dt) => {
    setTime((t) => t + dt)
    if (raining) setRain((r) => Math.min(1, r + dt * 0.35))
  })
  useEffect(() => {
    if (rain > 0.5) setUsed((u) => (u.rain ? u : { ...u, rain: true }))
  }, [rain])
  useEffect(() => {
    if (used.heat && used.rain && used.wind) win()
  }, [used, win])
  // The fan can be dragged in a circle around the wind vane. Down is south on this map view.
  const drag = useDrag<SVGSVGElement>((p, phase) => {
    if (phase === 'start' && p[0] < 190) return
    if (p[0] < 170) return
    setWind(((Math.atan2(p[1] - 118, p[0] - 296) * 180) / Math.PI + 360) % 360)
    setUsed((u) => (u.wind ? u : { ...u, wind: true }))
  })
  const w = (wind * Math.PI) / 180
  const fx = 296 + Math.cos(w) * 84
  const fy = 118 + Math.sin(w) * 84
  const from = WIND[Math.round(wind / 45) % 8]
  return (
    <div>
      <Stage>
        <svg ref={drag.ref} {...drag.on} viewBox="0 0 400 236" className="w-full" style={NO_SCROLL} role="img" aria-label="A weather station with a thermometer, a rain gauge and a wind vane">
          <rect width="400" height="236" fill={raining ? '#b9cbd8' : heat > 60 ? '#bfe6ff' : '#d6ecfa'} />
          <rect y="206" width="190" height="30" fill={LAND} />
          <Thermometer x={42} y={48} h={112} level={0.1 + heat / 115} label={`${Math.round(heat * 0.95 + 10)}°F`} />
          <Txt x={48} y={225} size={12}>Thermometer</Txt>
          {/* Rain gauge */}
          <path d="M112,66 L126,84 V184 H150 V84 L164,66" fill="#ffffffaa" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="127.5" y={182 - rain * 92} width="21" height={rain * 92} fill={SEA} opacity="0.8" />
          {[0.25, 0.5, 0.75].map((k) => <line key={k} x1="127" x2="136" y1={182 - k * 92} y2={182 - k * 92} stroke={INK} strokeWidth="2" />)}
          <Txt x={138} y={225} size={12}>Rain gauge</Txt>
          {raining &&
            Array.from({ length: 16 }, (_, i) => {
              const y = ((time * 190 + i * 53) % 190) + 10
              return <line key={i} x1={84 + ((i * 37) % 104)} x2={82 + ((i * 37) % 104)} y1={y} y2={y + 11} stroke={SEA} strokeWidth="3" strokeLinecap="round" />
            })}
          {raining && <Pic x={136} y={24} size={42}>🌧️</Pic>}
          {/* The wind vane, seen from above, points at where the wind comes from */}
          <circle cx="296" cy="118" r="84" fill="#ffffff66" stroke="#0b3d4a33" strokeWidth="2" strokeDasharray="4 6" />
          {(['N', 'E', 'S', 'W'] as const).map((d, i) => {
            const a = (i * Math.PI) / 2
            return <Txt key={d} x={296 + Math.sin(a) * 58} y={123 - Math.cos(a) * 58} size={16}>{d}</Txt>
          })}
          {Array.from({ length: 7 }, (_, i) => {
            const go = ((time * 0.5 + i / 7) % 1) * 150 - 75
            const off = ((i * 29) % 90) - 45
            const x = 296 - Math.cos(w) * go + Math.sin(w) * off
            const y = 118 - Math.sin(w) * go - Math.cos(w) * off
            return <line key={i} x1={x} y1={y} x2={x - Math.cos(w) * 15} y2={y - Math.sin(w) * 15} stroke="#7aa7bd" strokeWidth="3" strokeLinecap="round" opacity={1 - Math.abs(go) / 80} />
          })}
          <g transform={`rotate(${wind} 296 118)`}>
            <path d="M258,118 H336 M336,118 l-14,-9 v18 z" stroke="#c0392b" fill="#c0392b" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
            <path d="M266,118 l-14,-13 v26 z" fill="#c0392b" />
          </g>
          <circle cx="296" cy="118" r="5" fill={INK} />
          <Pic x={fx} y={fy} size={36}>🌬️</Pic>
          <Grip x={fx} y={fy} r={24} hint={!used.wind} />
          <Txt x={296} y={229} size={12}>Wind vane</Txt>
        </svg>
      </Stage>
      <Slide label="Sun heat" value={heat} onChange={(v) => { setHeat(v); setUsed((u) => ({ ...u, heat: true })) }} from="⛄" to="☀️" />
      <div className="mt-2 flex gap-2">
        <div className="flex-1"><HoldBtn onHold={setRaining}>🌧️ Hold to make it rain</HoldBtn></div>
        <Btn onClick={() => setRain(0)}>Empty it</Btn>
      </div>
      <Now>The wind is blowing from the {from}</Now>
    </div>
  )
}

// ── The water cycle, and snow ────────────────────────────────────

export function WaterSim({ spec, onWin, say }: SimProps & Spec<'water'>) {
  const [heat, setHeat] = useState(10)
  const [cold, setCold] = useState(false)
  const [cloud, setCloud] = useState(0.1)
  const [pouring, setPouring] = useState(false)
  const [snow, setSnow] = useState(0)
  const [time, setTime] = useState(0)
  const [, win] = useOnce(onWin)
  useFrames(true, (dt) => {
    setTime((t) => t + dt)
    setCloud((c) => clamp(pouring ? c - dt * 0.17 : c + dt * (heat / 100) * 0.3, 0.08, 1))
    if (cold && pouring) setSnow((s) => Math.min(1, s + dt * 0.14))
    if (!cold) setSnow((s) => Math.max(0, s - dt * 0.3))
  })
  useEffect(() => {
    if (!pouring && cloud >= 1) {
      setPouring(true)
      say(cold ? 'Snow!' : 'Rain!')
      if ((spec.goal === 'snow') === cold) win()
    } else if (pouring && cloud <= 0.09) setPouring(false)
  }, [cloud, pouring, cold, spec.goal, win, say])
  const grey = Math.round(255 - cloud * 95)
  const n = Math.round(heat / 8)
  return (
    <div>
      <Stage>
        <svg viewBox="0 0 400 236" className="w-full" role="img" aria-label="Water rising from the sea, making a cloud and falling on the hills">
          <rect width="400" height="236" fill={cold ? '#d3dde8' : '#cfeaff'} />
          <SunPic x={52} y={46} r={14 + heat / 7} />
          <path d="M160,236 L186,176 L258,118 L306,150 L352,96 L400,132 V236 Z" fill={LAND} />
          {snow > 0 && <path d="M186,176 L258,118 L306,150 L352,96 L400,132 V148 L352,118 L306,168 L258,138 L190,190 Z" fill="#fff" opacity={snow} />}
          {/* The river back to the sea */}
          <path d="M306,152 Q270,176 236,184 T164,206" fill="none" stroke={SEA} strokeWidth={pouring && !cold ? 9 : 5} strokeLinecap="round" />
          <path d={`M0,${188 + Math.sin(time * 2) * 2} Q50,${182 + Math.sin(time * 2 + 1) * 3} 100,188 T190,186 L160,236 H0 Z`} fill={SEA} />
          {Array.from({ length: n }, (_, i) => {
            const k = (time * (0.16 + heat / 500) + i / Math.max(n, 1)) % 1
            const x = 22 + ((i * 47) % 130) + Math.sin(k * 9 + i) * 5 + k * k * 90
            return <circle key={i} cx={x} cy={184 - k * 122} r={4.5 - k * 2} fill="#7fbdf5" opacity={1 - k * 0.5} />
          })}
          <g transform={`translate(246 68) scale(${0.45 + cloud * 0.75})`} fill={`rgb(${grey},${grey},${Math.min(255, grey + 8)})`}>
            <ellipse cx="0" cy="8" rx="72" ry="24" />
            <circle cx="-34" cy="-6" r="24" /><circle cx="2" cy="-18" r="32" /><circle cx="38" cy="-4" r="24" />
          </g>
          {pouring &&
            Array.from({ length: 26 }, (_, i) => {
              const k = (time * (cold ? 0.45 : 1.15) + ((i * 7) % 26) / 26) % 1
              const x = 176 + ((i * 53) % 148) + (cold ? Math.sin(time * 2 + i) * 6 : 0)
              const y = 88 + k * 98
              return cold ? (
                <Pic key={i} x={x} y={y} size={13}>❄️</Pic>
              ) : (
                <line key={i} x1={x} y1={y} x2={x - 3} y2={y + 11} stroke={SEA} strokeWidth="3.2" strokeLinecap="round" />
              )
            })}
          <Thermometer x={380} y={16} h={48} level={cold ? 0.15 : 0.75} />
        </svg>
      </Stage>
      <Slide label="How strong the sun is" value={heat} onChange={setHeat} from="🌥️" to="☀️" />
      <div className="mt-2 flex items-center justify-center gap-2">
        <Btn on={!cold} onClick={() => setCold(false)}>Mild air</Btn>
        <Btn on={cold} onClick={() => setCold(true)}>❄️ Freezing air</Btn>
        <span className="ml-1 text-sm font-extrabold text-ocean-900">Cloud {Math.round(cloud * 100)}% full</span>
      </div>
      <Now>
        {pouring ? (cold ? 'The heavy cloud is dropping snow!' : 'The heavy cloud is dropping rain!') : heat < 15 ? 'A weak sun lifts only a little water' : 'The sun is lifting water into the sky'}
      </Now>
    </div>
  )
}

// ── Climb a mountain ─────────────────────────────────────────────

const SLOPE: [number, number][] = [[26, 214], [90, 196], [140, 160], [176, 122], [214, 88], [252, 46]]

export function ClimbSim({ onWin }: SimProps) {
  const [t, setT] = useState(0)
  const [touched, setTouched] = useState(false)
  const [, win] = useOnce(onWin)
  const [course] = useState(() => {
    const c = smoothCourse(SLOPE)
    return { c, marks: courseMarks(c) }
  })
  const [x, y] = alongCourse(course.c, course.marks, t)
  const feet = (clamp((214 - y) / (214 - 46), 0, 1) * KILI_FEET)
  const temp = kiliTemp(feet)
  const zone = kiliZone(feet)
  const drag = useDrag<SVGSVGElement>((p) => {
    setTouched(true)
    setT((v) => followFinger(course.c, course.marks, v, p, 0.3))
  })
  useEffect(() => {
    if (feet > KILI_FEET - 400) win()
  }, [feet, win])
  const level = (f: number) => 214 - (f / KILI_FEET) * (214 - 46)
  const bands: [number, string][] = [[0, '#c9d46a'], [6000, '#3f8f55'], [9200, '#8aa66f'], [13100, '#a08c78'], [16400, '#ffffff']]
  return (
    <div>
      <Stage>
        <svg ref={drag.ref} {...drag.on} viewBox="0 0 400 236" className="w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="Mount Kilimanjaro. Drag the climber up.">
          <defs>
            <clipPath id="sim-kili"><path d="M0,236 V218 L26,218 C60,214 78,206 92,200 C118,186 128,174 142,164 C158,150 166,136 178,126 C194,110 206,100 216,92 C232,74 240,62 252,50 L292,50 C306,80 340,150 400,200 V236 Z" /></clipPath>
          </defs>
          <rect width="400" height="236" fill="#bfe3ff" />
          <g clipPath="url(#sim-kili)">
            {bands.map(([f, c], i) => (
              <rect key={f} x="0" width="400" y={i === bands.length - 1 ? 0 : level(bands[i + 1][0])} height={236} fill={c} />
            )).reverse()}
          </g>
          {[[60, 226, '🌾'], [110, 206, '🦒'], [186, 156, '🌴'], [224, 150, '🌳'], [250, 142, '🐒'], [246, 112, '🌿'], [262, 84, '🪨']].map(([px, py, e]) => (
            <Pic key={String(e)} x={px as number} y={py as number} size={20}>{e}</Pic>
          ))}
          <path d="M252,50 L272,56 L292,50 L300,68 L284,62 L272,72 L258,62 L240,66 Z" fill="#fff" />
          <Pic x={x} y={y - 15} size={32} flip>🚶</Pic>
          <Pic x={x + 20} y={y - 34} size={18}>{zone.wear}</Pic>
          <Grip x={x} y={y - 14} r={24} hint={!touched} />
          <Thermometer x={368} y={34} h={140} level={(temp - 5) / 85} label={`${temp}°`} />
          {temp < 32 && <Pic x={336} y={150} size={26}>🥶</Pic>}
        </svg>
      </Stage>
      <Now>{zone.icon} {zone.name}: about {temp}°F</Now>
    </div>
  )
}

// ── Thunder ──────────────────────────────────────────────────────

export function ThunderSim({ onWin, still }: SimProps) {
  const [miles, setMiles] = useState(1)
  const [since, setSince] = useState<number | null>(null)
  const [heard, setHeard] = useState<number | null>(null)
  const [, win] = useOnce(onWin)
  const wait = thunderDelay(miles)
  const going = since !== null
  useFrames(going, (dt) => setSince((s) => (s === null ? s : s + dt)))
  useEffect(() => {
    if (since === null || since < wait) return
    playRumble(2.2, 0.28)
    setSince(null)
    setHeard(miles)
    win()
  }, [since, wait, miles, win])
  const sx = 80 + miles * 130
  const flash = since !== null && since < 0.35
  const front = since === null ? 0 : (since / wait) * (sx - 80)
  return (
    <div>
      <Stage>
        <svg viewBox="0 0 400 220" className="w-full" role="img" aria-label="A storm and a house. Sound travels from the storm to the house.">
          <rect width="400" height="220" fill={flash && !still ? '#dfe6ff' : '#55637a'} />
          <rect y="180" width="400" height="40" fill="#4c7a55" />
          {/* Indoors, at the window: the safe place to count from */}
          <path d="M14,182 V132 H78 V182 Z" fill="#f3d9a4" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M6,134 L46,102 L86,134 Z" fill={CORAL} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="25" y="138" width="42" height="34" rx="4" fill="#ffe9a8" stroke={INK} strokeWidth="2.5" />
          <Pic x={46} y={156} size={27}>{heard !== null && !going ? '🙉' : '🧒'}</Pic>
          <ellipse cx={sx} cy={52} rx="48" ry="20" fill="#2c3547" />
          <circle cx={sx - 18} cy={40} r="20" fill="#2c3547" /><circle cx={sx + 14} cy={34} r="25" fill="#2c3547" />
          {since !== null && since < 0.6 && <path d={`M${sx + 4},66 L${sx - 16},116 H${sx} L${sx - 12},178 L${sx + 24},102 H${sx + 8} L${sx + 22},66 Z`} fill="#ffe45c" stroke="#fff" strokeWidth="2" />}
          {going && [0, 12, 24].map((d) => front > d && (
            <path key={d} d={`M${sx - front + d},${108} q-16,24 0,48`} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity={1 - d / 34} />
          ))}
          {going && (
            <g>
              <circle cx="200" cy="36" r="30" fill="#fff" />
              <Txt x={200} y={47} size={32}>{Math.floor(since)}</Txt>
            </g>
          )}
          {heard !== null && !going && <Txt x={140} y={118} size={34} color="#ffe45c" halo="#2c3547">BOOM!</Txt>}
          <line x1="80" x2={sx} y1="200" y2="200" stroke="#fff" strokeWidth="3" />
          <Txt x={(80 + sx) / 2} y={216} size={14} color="#fff" halo="#2f5a3a">{miles === 1 ? '1 mile' : `${miles.toFixed(1).replace('.0', '')} miles`}</Txt>
        </svg>
      </Stage>
      <Slide label="How far away the storm is" value={miles} max={2} onChange={(v) => !going && setMiles(Math.max(0.2, Math.round(v * 5) / 5))} from="🏠" to="⛈️" />
      <div className="mt-2">
        <Btn main className="w-full text-lg" disabled={going} onClick={() => { setHeard(null); setSince(0) }}>⚡ Lightning!</Btn>
      </div>
      <Now>
        {going ? 'The flash is here already. The sound is still on its way…' : heard !== null ? `Boom after ${Math.round(thunderDelay(heard))} seconds. Move the storm and try again!` : 'Move the storm near or far, then tap.'}
      </Now>
    </div>
  )
}

// ── A hurricane ──────────────────────────────────────────────────

const STORM_SIZE = ['Just some clouds', 'A small storm', 'A tropical storm', 'A hurricane!', 'A big hurricane!', 'A giant hurricane!']

export function HurricaneSim({ onWin }: SimProps) {
  const atlas = useAtlas('world', 0)
  const [globe, setGlobe] = useState<GlobeData | null>(null)
  const [at, setAt] = useState<[number, number]>([-34, 13])
  const [power, setPower] = useState(0.5)
  const [peak, setPeak] = useState(0)
  const [turn, setTurn] = useState(0)
  const [touched, setTouched] = useState(false)
  const [, win] = useOnce(onWin)
  useEffect(() => {
    let live = true
    loadGlobe('world').then((g) => live && setGlobe(g)).catch(() => undefined)
    return () => {
      live = false
    }
  }, [])
  const spot: HurricaneSpot = globe && geoContains(globe.land as never, at) ? 'land' : at[1] <= WARM_SEA_TO ? 'warm' : 'cool'
  useFrames(true, (dt) => {
    // Storms north of the equator spin counterclockwise.
    setTurn((t) => t - dt * (40 + power * 70))
    if (touched) {
      setPower((p) => hurricaneStep(p, spot, dt))
      setPeak((p) => Math.max(p, power))
    }
  })
  useEffect(() => {
    if (peak > 4 && power < 1.4 && spot === 'land') win()
  }, [peak, power, spot, win])
  const drag = useDrag<SVGSVGElement>((p) => {
    setTouched(true)
    const ll = atlas?.invert(p[0], p[1])
    if (ll) setAt([clamp(ll[0], -100, -14), clamp(ll[1], 7, 47)])
  })
  if (!atlas) return <Stage className="aspect-[16/10]">{null}</Stage>
  const bounds = boundsForBox(atlas, [-102, 50, -12, 4])!
  const cam = cameraFor(bounds, 0)
  const [x, y] = atlas.project(at[0], at[1])!
  const k = cam.w / 400
  const warmTop = atlas.project(0, WARM_SEA_TO)![1]
  const r = (14 + power * 8) * k
  return (
    <div>
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#2f7fb0]">
        <MapUnder atlas={atlas} camera={cam} sea={<rect x={0} y={warmTop} width={960} height={600} fill="#2ab5b0" />} />
        <svg ref={drag.ref} {...drag.on} viewBox={cameraToViewBox(cam)} className="absolute inset-0 h-full w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="The Atlantic Ocean with a storm. Drag the storm.">
          <Txt x={atlas.project(-48, 0)![0]} y={atlas.project(0, 24)![1]} size={13 * k} color="#fff" halo="#0f6b68aa">Warm water</Txt>
          <Txt x={atlas.project(-40, 0)![0]} y={atlas.project(0, 39)![1]} size={13 * k} color="#fff" halo="#134e74aa">Cool water</Txt>
          <g transform={`translate(${x} ${y}) rotate(${turn})`} opacity={0.35 + Math.min(power, 1.5) * 0.42}>
            {[0, 120, 240].map((a) => (
              <path key={a} transform={`rotate(${a})`} d={`M0,${-r * 0.28} C${r * 0.75},${-r * 0.55} ${r * 0.95},${r * 0.25} ${r * 0.35},${r * 0.95} C${r * 0.6},${r * 0.3} ${r * 0.35},${0} 0,${r * 0.28} Z`} fill="#fff" />
            ))}
            <circle r={r * 0.42} fill="#fff" />
            {power > 2.6 && <circle r={r * 0.14} fill="#3b6f8f" />}
          </g>
          <Grip x={x} y={y} r={30 * k} hint={!touched} />
        </svg>
      </div>
      <div className="mt-2 h-4 overflow-hidden rounded-full bg-ocean-900/10" role="img" aria-label="Storm power">
        <div className="h-full rounded-full bg-gradient-to-r from-sea-300 to-coral" style={{ width: `${(power / 5) * 100}%` }} />
      </div>
      <Now>
        {STORM_SIZE[Math.min(5, Math.round(power))]} {touched && (spot === 'warm' ? (power < 5 ? '⬆️ Warm water makes it grow' : 'Now drag it over land') : spot === 'land' ? '⬇️ Over land it fades' : '⬇️ Cool water makes it fade')}
      </Now>
    </div>
  )
}

// ── A tornado ────────────────────────────────────────────────────

export function TornadoSim({ onWin, still }: SimProps) {
  const [spin, setSpin] = useState(5)
  const [reach, setReach] = useState(0)
  const [time, setTime] = useState(0)
  const [, win] = useOnce(onWin)
  useFrames(true, (dt) => {
    setTime((t) => t + dt * (still ? 0.3 : 0.5 + spin / 25))
    // The funnel follows the spin a little later, so it is fun to watch come down.
    setReach((r) => r + (clamp((spin - 18) / 74, 0, 1) - r) * Math.min(1, dt * 1.6))
  })
  const down = reach > 0.955
  useEffect(() => {
    if (down) win()
  }, [down, win])
  const rings = 22
  return (
    <div>
      <Stage>
        <svg viewBox="0 0 400 240" className="w-full" role="img" aria-label="A storm cloud with a spinning funnel">
          <rect width="400" height="240" fill="#8d9bb0" />
          <rect y="200" width="400" height="40" fill="#9aa94f" />
          <Pic x={66} y={184} size={40}>🏠</Pic>
          <Pic x={330} y={186} size={34}>🌾</Pic>
          <Pic x={364} y={186} size={34}>🌾</Pic>
          {Array.from({ length: rings }, (_, i) => {
            const k = i / (rings - 1)
            if (k > reach) return null
            const w = 46 * (1 - k) ** 1.5 + 7
            return (
              <ellipse key={i} cx={206 + Math.sin(time * 2.2 + k * 5) * (3 + 13 * k)} cy={74 + k * 130} rx={w} ry={w * 0.24 + 2} fill={i % 2 ? '#56607a' : '#6f7a94'} opacity="0.94" />
            )
          })}
          {down &&
            Array.from({ length: 9 }, (_, i) => {
              const a = time * 5 + i * 0.7
              return <circle key={i} cx={206 + Math.cos(a) * (18 + i * 5)} cy={196 - ((i * 13) % 30) + Math.sin(a) * 5} r={3 + (i % 3)} fill="#7a5c3a" />
            })}
          {Array.from({ length: 9 }, (_, i) => {
            const a = time * 1.6 + (i * 2 * Math.PI) / 9
            return <ellipse key={i} cx={204 + Math.cos(a) * 112} cy={48 + Math.sin(a) * 15} rx="52" ry="25" fill={Math.sin(a) > 0 ? '#3c465c' : '#2f3749'} />
          }).sort((p, q) => p.props.cy - q.props.cy)}
        </svg>
      </Stage>
      <Slide label="How fast the cloud spins" value={spin} onChange={setSpin} from="☁️" to="🌪️" />
      <Now>
        {down ? 'It touched the ground: a tornado!' : reach > 0.12 ? 'A funnel cloud! It has not touched the ground yet' : 'A thunderstorm cloud. Spin it faster!'}
      </Now>
    </div>
  )
}
