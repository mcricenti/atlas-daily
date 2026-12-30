/** Map skills, rivers, mountains, biomes and trips: walk by compass, make a map, find coordinates, sail, and shape the land. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { DIR_NAMES, capitalize, placeCoords } from '../../data/tracks/helpers'
import { KEY_NAMES, latText, lonText } from '../../data/tracks/mapSkills'
import { featureForCard } from '../../data/tracks/physical'
import type { Dir, KeySymbol } from '../../data/tracks/types'
import type { GridGoal, SimSpec } from '../../data/tracks/sims'
import { getFact, type GeoFact } from '../../data/curriculum'
import {
  MAP_H,
  MAP_W,
  boundsForBox,
  cameraFor,
  cameraToViewBox,
  countryMatchKey,
  isUsFact,
  shapeForFact,
  shapeKeyForFact,
  type Camera,
} from '../../lib/geoData'
import { loadGlobe, type GlobeData } from '../../lib/globe'
import {
  SEA_LEVEL,
  alongCourse,
  arcCourse,
  biomeFor,
  clamp,
  courseMarks,
  followFinger,
  newLand,
  pushLand,
  rainShadow,
  reachedAt,
  runWater,
  smoothCourse,
  type Land,
  type MadeBiome,
  type Water,
} from '../../lib/sims'
import { playCorrect, playStamp, playTap } from '../../lib/sfx'
import { useAtlas } from '../games/gameKit'
import { SymbolIcon } from '../TrackVisual'
import { Btn, CORAL, Grip, INK, MapUnder, NO_SCROLL, Now, ORANGE, Pic, SEA, Slide, Stage, SunPic, Txt, useDrag, useFrames, useOnce, type SimProps } from './kit'

type Spec<K extends SimSpec['sim']> = { spec: Extract<SimSpec, { sim: K }> }

// ── Walk by compass to the treasure ──────────────────────────────

const STEP: Record<Dir, [number, number]> = { N: [0, -1], NE: [1, -1], E: [1, 0], SE: [1, 1], S: [0, 1], SW: [-1, 1], W: [-1, 0], NW: [-1, -1] }
const FOUR: Dir[] = ['N', 'E', 'S', 'W']
const EIGHT = Object.keys(STEP) as Dir[]
const CELLS = 7
const DECOR: [number, number, string][] = [[0, 0, '⛰️'], [6, 1, '🌴'], [1, 5, '🌴'], [5, 6, '🌋'], [0, 3, '🦜'], [6, 4, '🐢'], [2, 1, '🌿'], [4, 5, '🌿']]

export function CompassSim({ spec, onWin, say }: SimProps & Spec<'compass'>) {
  const dirs = FOUR.includes(spec.dir) ? FOUR : EIGHT
  const [me, setMe] = useState<[number, number]>([3, 3])
  const [aim, setAim] = useState<Dir>(spec.dir)
  const [chest, setChest] = useState<[number, number]>([3 + STEP[spec.dir][0] * 3, 3 + STEP[spec.dir][1] * 3])
  const [found, setFound] = useState(0)
  const [last, setLast] = useState<Dir | null>(null)
  const [open, setOpen] = useState(false)
  const [, win] = useOnce(onWin)

  function go(d: Dir) {
    if (open) return
    const to: [number, number] = [me[0] + STEP[d][0], me[1] + STEP[d][1]]
    setLast(d)
    say(`${DIR_NAMES[d]}!`)
    if (to[0] < 0 || to[1] < 0 || to[0] >= CELLS || to[1] >= CELLS) return
    setMe(to)
    if (to[0] === chest[0] && to[1] === chest[1]) {
      setOpen(true)
      setFound((n) => n + 1)
      playCorrect()
      win()
    } else playTap()
  }
  function again() {
    const d = dirs[Math.floor(Math.random() * dirs.length)]
    setMe([3, 3])
    setChest([3 + STEP[d][0] * 3, 3 + STEP[d][1] * 3])
    setAim(d)
    setLast(null)
    setOpen(false)
    say(`The treasure is ${DIR_NAMES[d]}!`)
  }
  const s = 34
  return (
    <div>
      <div className="grid items-center gap-3 sm:grid-cols-[1.2fr_1fr]">
        <Stage className="bg-[#4a9bd1]">
          <svg viewBox="-12 -12 262 262" className="mx-auto max-h-80 w-full" role="img" aria-label="An island map with a treasure">
            <rect x="-4" y="-4" width="246" height="246" rx="34" fill="#f1dfa9" />
            <rect x="6" y="6" width="226" height="226" rx="26" fill="#b9d98c" />
            {Array.from({ length: CELLS * CELLS }, (_, i) => (
              <circle key={i} cx={(i % CELLS) * s + 17} cy={Math.floor(i / CELLS) * s + 17} r="2.5" fill="#5f7f45" opacity="0.5" />
            ))}
            {DECOR.filter(([x, y]) => !(x === chest[0] && y === chest[1])).map(([x, y, e]) => <Pic key={`${x}${y}`} x={x * s + 17} y={y * s + 17} size={21}>{e}</Pic>)}
            {!open && <Pic x={chest[0] * s + 17} y={chest[1] * s + 17} size={28}>❌</Pic>}
            <g style={{ transform: `translate(${me[0] * s + 17}px, ${me[1] * s + 13}px)`, transition: 'transform 0.25s' }}>
              <circle cy="5" r="16" fill="#fff" opacity="0.85" />
              <Pic x={0} y={4} size={26}>🧒</Pic>
              {open && <Pic x={0} y={-12} size={22}>👑</Pic>}
            </g>
          </svg>
        </Stage>
        <svg viewBox="-110 -110 220 220" className="mx-auto w-full max-w-60" role="group" aria-label="A compass. Tap a direction.">
          <circle r="104" fill="#f3efe6" stroke={INK} strokeWidth="4" />
          <circle r="22" fill={INK} />
          <g style={{ transform: `rotate(${EIGHT.indexOf(last ?? 'N') * 45}deg)`, transition: 'transform 0.25s' }}>
            <path d="M0,-34 L9,0 H-9 Z" fill={CORAL} stroke={INK} strokeWidth="2" />
          </g>
          {dirs.map((d) => {
            const a = (EIGHT.indexOf(d) * Math.PI) / 4
            const r = d.length === 1 ? 72 : 76
            return (
              <g
                key={d}
                role="button"
                tabIndex={0}
                aria-label={DIR_NAMES[d]}
                className="cursor-pointer outline-offset-4"
                transform={`translate(${Math.sin(a) * r} ${-Math.cos(a) * r})`}
                onClick={() => go(d)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  go(d)
                }}
                style={{ touchAction: 'manipulation' }}
              >
                <circle r={d.length === 1 ? 27 : 21} fill={last === d ? ORANGE : '#fff'} stroke={INK} strokeWidth="3" />
                <text y={d.length === 1 ? 9 : 6} textAnchor="middle" fontSize={d.length === 1 ? 26 : 17} fontWeight="900" fill={INK}>{d}</text>
              </g>
            )
          })}
        </svg>
      </div>
      <Now>
        {open ? `Treasure number ${found}!` : last ? `You went ${DIR_NAMES[last]}` : `The treasure is ${DIR_NAMES[aim]}`}
      </Now>
      {open && <div className="mt-2 text-center"><Btn main onClick={again}>Hide a new treasure</Btn></div>}
    </div>
  )
}

// ── Make a map ───────────────────────────────────────────────────

const REAL: Record<KeySymbol, string> = { mountain: '🏔️', river: '🏞️', lake: '🦆', forest: '🌲', city: '🏘️', capital: '🏛️', road: '🛣️', border: '🚧' }
const COLS = 6
const ROWS = 4

export function MapMakerSim({ spec, onWin }: SimProps & Spec<'map-maker'>) {
  const [brush, setBrush] = useState<KeySymbol>(spec.symbol)
  const [tiles, setTiles] = useState<Record<number, KeySymbol>>({})
  const [real, setReal] = useState(false)
  const [, win] = useOnce(onWin)
  const has = Object.values(tiles).includes(spec.symbol)
  useEffect(() => {
    if (real && has) win()
  }, [real, has, win])
  return (
    <div>
      <div className="flex justify-center gap-2">
        <Btn on={!real} onClick={() => setReal(false)}>🗺️ Map view</Btn>
        <Btn on={real} onClick={() => setReal(true)}>👀 Real view</Btn>
      </div>
      <div className={`mt-2 grid gap-1 rounded-2xl p-2 ${real ? 'bg-[#8fc77a]' : 'bg-[#cddbb2]'}`} style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
        {Array.from({ length: COLS * ROWS }, (_, i) => {
          const t = tiles[i]
          return (
            <button
              key={i}
              type="button"
              aria-label={t ? KEY_NAMES[t] : 'Empty spot'}
              onClick={() => {
                playTap()
                setReal(false)
                setTiles((all) => {
                  const next = { ...all }
                  if (next[i] === brush) delete next[i]
                  else next[i] = brush
                  return next
                })
              }}
              className={`flex aspect-[5/4] items-center justify-center rounded-lg ${real ? 'bg-[#9fd488]' : 'bg-[#e8f0d8]'}`}
            >
              {t && (real ? <span className="text-4xl sm:text-5xl">{REAL[t]}</span> : <svg viewBox="-16 -13 32 26" className="h-full w-full"><SymbolIcon symbol={t} x={0} y={0} size={1.1} /></svg>)}
            </button>
          )
        })}
      </div>
      <p className="mt-3 text-center text-sm font-extrabold uppercase tracking-wide text-ocean-800">Map key: pick one, then tap the map</p>
      <div className="mt-1 grid grid-cols-4 gap-1.5">
        {(Object.keys(REAL) as KeySymbol[]).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={brush === s}
            onClick={() => { setBrush(s); setReal(false) }}
            className={`flex min-h-12 items-center gap-1 rounded-xl border-4 bg-white px-1.5 py-1 text-left text-xs font-extrabold leading-tight text-ocean-950 sm:text-sm ${brush === s ? 'border-coral' : 'border-transparent'}`}
          >
            <svg viewBox="-16 -13 32 26" className="h-8 w-9 shrink-0"><SymbolIcon symbol={s} x={0} y={0} /></svg>
            {capitalize(KEY_NAMES[s].replace(/^an? /, '').replace(' city', ''))}
          </button>
        ))}
      </div>
      <Now>{real ? (has ? 'This is what your map means!' : 'Put some things on your map first') : has ? 'Now tap Real view' : `Tap the map to put ${KEY_NAMES[brush]} there`}</Now>
    </div>
  )
}

// ── Latitude and longitude ───────────────────────────────────────

const GRID_GOAL: Record<GridGoal, (lon: number, lat: number) => boolean> = {
  equator: (_, lat) => lat === 0,
  prime: (lon) => lon === 0,
  latitude: (_, lat) => Math.abs(lat - 60) <= 1,
  longitude: (lon) => Math.abs(lon + 120) <= 1,
  south: (_, lat) => lat <= -10,
  west: (lon) => lon <= -15,
  pole: (_, lat) => lat >= 89,
  coords: (lon, lat) => Math.abs(lon + 60) <= 2 && Math.abs(lat - 30) <= 2,
}

/** Snap to the main lines, so a small finger can land right on them. */
const snap = (v: number) => {
  const near = Math.round(v / 30) * 30
  return Math.abs(v - near) < 2.6 ? near : Math.round(v)
}

export function GridSim({ spec, onWin }: SimProps & Spec<'grid'>) {
  const atlas = useAtlas('world', 0)
  const [at, setAt] = useState<[number, number]>([75, 20])
  const [touched, setTouched] = useState(false)
  const [, win] = useOnce(onWin)
  const top = MAP_H / 2 - MAP_W / 4
  const cam: Camera = { x: 0, y: top - 14, w: MAP_W, h: MAP_W / 2 + 28 }
  const px = (lon: number) => MAP_W / 2 + (lon / 360) * MAP_W
  const py = (lat: number) => MAP_H / 2 - (lat / 360) * MAP_W
  const drag = useDrag<SVGSVGElement>((p, phase) => {
    setTouched(true)
    const lon = clamp(snap(((p[0] - MAP_W / 2) / MAP_W) * 360), -180, 180)
    const lat = clamp(snap(((MAP_H / 2 - p[1]) / MAP_W) * 360), -90, 90)
    setAt([lon, lat])
    if (phase === 'end' && GRID_GOAL[spec.goal](lon, lat)) win()
  })
  const [lon, lat] = at
  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-[#0f5363]" style={{ aspectRatio: `${cam.w} / ${cam.h}` }}>
        {atlas && <MapUnder atlas={atlas} camera={cam} />}
        <svg ref={drag.ref} {...drag.on} viewBox={cameraToViewBox(cam)} className="absolute inset-0 h-full w-full cursor-grab" style={NO_SCROLL} role="img" aria-label={`World map. The dot is at ${latText(lat)}, ${lonText(lon)}. Drag it.`}>
          {[-60, -30, 0, 30, 60].map((v) => <line key={v} x1={0} x2={MAP_W} y1={py(v)} y2={py(v)} stroke="#fff" strokeOpacity={v ? 0.45 : 1} strokeWidth={v ? 1.5 : 4} strokeDasharray={v ? '6 6' : undefined} />)}
          {[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((v) => <line key={v} x1={px(v)} x2={px(v)} y1={top} y2={top + MAP_W / 2} stroke="#fff" strokeOpacity={v ? 0.45 : 1} strokeWidth={v ? 1.5 : 4} strokeDasharray={v ? '6 6' : undefined} />)}
          {[-60, -30, 30, 60].map((v) => <Txt key={v} x={8} y={py(v) - 6} size={22} color="#fff" halo="#0f5363" anchor="start">{latText(v)}</Txt>)}
          {[-120, -60, 60, 120].map((v) => <Txt key={v} x={px(v)} y={top + MAP_W / 2 - 10} size={22} color="#fff" halo="#0f5363">{lonText(v)}</Txt>)}
          <Txt x={14} y={py(0) - 8} size={22} color="#ffe9a8" halo="#0f5363" anchor="start">Equator</Txt>
          <Txt x={px(0) + 8} y={top + 26} size={22} color="#ffe9a8" halo="#0f5363" anchor="start">Prime meridian</Txt>
          <line x1={0} x2={MAP_W} y1={py(lat)} y2={py(lat)} stroke={ORANGE} strokeWidth="6" />
          <line x1={px(lon)} x2={px(lon)} y1={top} y2={top + MAP_W / 2} stroke="#7ed6c1" strokeWidth="6" />
          <circle cx={px(lon)} cy={py(lat)} r="20" fill="#ff4d3d" stroke="#fff" strokeWidth="6" />
          <Grip x={px(lon)} y={py(lat)} r={42} hint={!touched} />
        </svg>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 text-center" aria-live="polite">
        <div className="rounded-2xl bg-amber/25 px-3 py-2">
          <p className="text-sm font-extrabold text-ocean-900">↕ Latitude</p>
          <p className="font-display text-3xl text-ocean-950">{latText(lat)}</p>
        </div>
        <div className="rounded-2xl bg-sea-200/70 px-3 py-2">
          <p className="text-sm font-extrabold text-ocean-900">↔ Longitude</p>
          <p className="font-display text-3xl text-ocean-950">{lonText(lon)}</p>
        </div>
      </div>
    </div>
  )
}

// ── Sail a river, hike a range ───────────────────────────────────

/** The outline of a country or state on the light globe map, to know when the boat is in it. */
function outlineOf(fact: GeoFact, data: GlobeData) {
  if (isUsFact(fact)) return data.states?.features.find((f) => f.properties?.name === fact.name)
  const key = shapeKeyForFact(fact)
  return data.countries.find((c) => countryMatchKey(c.properties?.name ?? '') === key)
}

export function RideSim({ spec, onWin, say }: SimProps & Spec<'ride'>) {
  const f = featureForCard(spec.cardId)!
  // Rivers and ranges that are all about U.S. states use the U.S. map.
  const us = f.key === 'mississippi' || f.key === 'appalachians'
  const atlas = useAtlas(us ? 'us' : 'world', 0)
  const [data, setData] = useState<GlobeData | null>(null)
  const [t, setT] = useState(0)
  const [touched, setTouched] = useState(false)
  const [, win] = useOnce(onWin)
  useEffect(() => {
    let live = true
    loadGlobe(us ? 'us' : 'world').then((g) => live && setData(g)).catch(() => undefined)
    return () => {
      live = false
    }
  }, [us])
  const stops = useMemo(() => {
    const ids = us ? (f.states ?? []) : f.countries
    return reachedAt(
      f.line!,
      ids.map((id) => ({ id, shape: data ? (outlineOf(getFact(id)!, data) as never) : undefined, at: placeCoords(id) })),
    )
  }, [f, us, data])
  const track = useMemo(() => {
    if (!atlas) return null
    const pts = f.line!.map(([lon, lat]) => atlas.project(lon, lat)).filter(Boolean) as [number, number][]
    const c = smoothCourse(pts)
    return { c, marks: courseMarks(c) }
  }, [atlas, f])
  const met = stops.filter((s) => s.t <= t + 0.005)
  const now = met[met.length - 1]
  const fills = useMemo(() => {
    const out: Record<string, string> = {}
    if (atlas) for (const id of met.map((m) => m.id)) {
      const shape = shapeForFact(atlas, getFact(id)!)
      if (shape) out[shape.key] = '#ffd9a0'
    }
    return out
    // Only recolor the land when another place is reached, not on every move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atlas, met.length, stops])
  const spoken = useRef('')
  useEffect(() => {
    if (!touched || !now || spoken.current === now.id) return
    spoken.current = now.id
    say(getFact(now.id)!.name)
  }, [now, touched, say])
  const drag = useDrag<SVGSVGElement>((p) => {
    if (!track) return
    setTouched(true)
    const to = followFinger(track.c, track.marks, t, p)
    setT(to)
    if (to > 0.975) win()
  })
  if (!atlas || !track) return <Stage className="aspect-[16/10]">{null}</Stage>
  const xs = track.c.map((p) => p[0])
  const ys = track.c.map((p) => p[1])
  const box = us ? null : boundsForBox(atlas, f.box)
  const cam = box ? cameraFor(box, 0.02) : cameraFor([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], 0.3)
  const k = cam.w / 400
  const [x, y] = alongCourse(track.c, track.marks, t)
  const river = f.kind === 'river'
  const d = `M${track.c.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L')}`
  const done = `M${track.c.filter((_, i) => track.marks[i] <= t).map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L')}L${x},${y}`
  const end = track.c[track.c.length - 1]
  return (
    <div>
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#0f5363]">
        <MapUnder atlas={atlas} camera={cam} fills={fills} />
        <svg ref={drag.ref} {...drag.on} viewBox={cameraToViewBox(cam)} className="absolute inset-0 h-full w-full cursor-grab" style={NO_SCROLL} role="img" aria-label={`A map of the ${f.name}. Drag along it.`}>
          <path d={d} fill="none" stroke="#fff" strokeWidth={8 * k} strokeLinecap="round" strokeLinejoin="round" />
          <path d={d} fill="none" stroke={river ? '#8fc3ff' : '#c9a27e'} strokeWidth={5 * k} strokeLinecap="round" strokeLinejoin="round" />
          <path d={done} fill="none" stroke={river ? SEA : '#7a4f2a'} strokeWidth={6 * k} strokeLinecap="round" strokeLinejoin="round" />
          {!river && f.line!.map(([lon, lat]) => {
            const p = atlas.project(lon, lat)
            return p && <path key={`${lon}${lat}`} d={`M${p[0] - 8 * k},${p[1] + 6 * k} L${p[0]},${p[1] - 9 * k} L${p[0] + 8 * k},${p[1] + 6 * k} Z`} fill="#9c6b3e" stroke="#4a2f17" strokeWidth={1.4 * k} />
          })}
          <Pic x={end[0]} y={end[1]} size={20 * k}>🏁</Pic>
          <circle cx={x} cy={y} r={15 * k} fill="#fff" stroke={CORAL} strokeWidth={3 * k} />
          <Pic x={x} y={y} size={18 * k}>{river ? '⛵' : '🚶'}</Pic>
          <Grip x={x} y={y} r={24 * k} hint={!touched} />
        </svg>
      </div>
      <Now>{now ? `${river ? 'Sailing through' : 'Hiking in'} ${getFact(now.id)!.name}` : river ? 'At the start of the river' : 'At the start'}</Now>
      <div className="mt-1 flex flex-wrap justify-center gap-1.5">
        {stops.map((s) => {
          const on = met.some((m) => m.id === s.id)
          return <span key={s.id} className={`rounded-full px-3 py-1 text-sm font-extrabold ${on ? 'bg-amber/40 text-ocean-950' : 'bg-ocean-900/10 text-ocean-900/40'}`}>{on ? getFact(s.id)!.name : '?'}</span>
        })}
      </div>
    </div>
  )
}

// ── A trip from the farm to the store ────────────────────────────

export function TripSim({ spec, onWin, say }: SimProps & Spec<'trip'>) {
  const atlas = useAtlas('world', spec.center ?? 0)
  const [t, setT] = useState(0)
  const [touched, setTouched] = useState(false)
  const [, win] = useOnce(onWin)
  const track = useMemo(() => {
    if (!atlas) return null
    const pts = spec.stops.map((s) => atlas.project(s.at[0], s.at[1])!)
    const c: [number, number][] = []
    const turns: number[] = [0]
    pts.slice(1).forEach((p, i) => {
      c.push(...arcCourse(pts[i], p))
      turns.push(c.length - 1)
    })
    const marks = courseMarks(c)
    return { c, marks, stops: turns.map((i) => marks[i]), pts }
  }, [atlas, spec])
  const at = track ? track.stops.filter((s) => s <= t + 0.012).length - 1 : 0
  const stop = spec.stops[at]
  const spoken = useRef(0)
  useEffect(() => {
    if (!touched || spoken.current === at) return
    spoken.current = at
    playStamp()
    say(stop.text)
  }, [at, touched, stop, say])
  const drag = useDrag<SVGSVGElement>((p) => {
    if (!track) return
    setTouched(true)
    const to = followFinger(track.c, track.marks, t, p)
    setT(to)
    if (to > 0.98) win()
  })
  if (!atlas || !track) return <Stage className="aspect-[16/10]">{null}</Stage>
  const cam = cameraFor(boundsForBox(atlas, spec.box)!, 0.03)
  const k = cam.w / 400
  const [x, y] = alongCourse(track.c, track.marks, t)
  const d = `M${track.c.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L')}`
  return (
    <div>
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#0f5363]">
        <MapUnder atlas={atlas} camera={cam} />
        <svg ref={drag.ref} {...drag.on} viewBox={cameraToViewBox(cam)} className="absolute inset-0 h-full w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="A trip on the world map. Drag along the dashed line.">
          <path d={d} fill="none" stroke="#fff" strokeWidth={7 * k} strokeLinecap="round" />
          <path d={d} fill="none" stroke={CORAL} strokeWidth={4 * k} strokeLinecap="round" strokeDasharray={`${9 * k} ${7 * k}`} />
          {track.pts.map((p, i) => (
            <g key={i} opacity={i === at && t < 0.99 ? 0 : 1}>
              <circle cx={p[0]} cy={p[1]} r={12 * k} fill={i <= at ? '#ffe3b8' : '#fff'} stroke={INK} strokeWidth={2 * k} />
              <Pic x={p[0]} y={p[1]} size={14 * k}>{i <= at ? spec.stops[i].icon : i === track.pts.length - 1 ? '🏪' : '❔'}</Pic>
            </g>
          ))}
          <circle cx={x} cy={y} r={18 * k} fill="#fff" stroke={CORAL} strokeWidth={3.5 * k} />
          <Pic x={x} y={y} size={23 * k}>{stop.icon}</Pic>
          <Grip x={x} y={y} r={27 * k} hint={!touched} />
        </svg>
      </div>
      <Now>{stop.icon} {stop.text}</Now>
    </div>
  )
}

// ── Rain shadow ──────────────────────────────────────────────────

const blend = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`
const GREEN = [94, 176, 104]
const SAND = [233, 201, 122]

export function RainShadowSim({ onWin }: SimProps) {
  const [tall, setTall] = useState(5)
  const [dry, setDry] = useState(0)
  const [time, setTime] = useState(0)
  const [, win] = useOnce(onWin)
  const shadow = rainShadow(tall / 100)
  useFrames(true, (dt) => {
    setTime((t) => t + dt)
    // Plants need a moment to dry out or grow back.
    setDry((d) => d + (1 - shadow.behind - d) * Math.min(1, dt * 1.1))
  })
  useEffect(() => {
    if (dry > 0.93) win()
  }, [dry, win])
  const peak = 176 - 14 - tall * 1.22
  const far = Math.round(9 * (1 - dry))
  return (
    <div>
      <Stage className="bg-[#cfeaff]">
        <svg viewBox="0 0 400 236" className="w-full" role="img" aria-label="Clouds blowing from the sea toward mountains">
          <rect y="176" width="70" height="60" fill={SEA} />
          <path d="M66,236 V176 H232 V236 Z" fill={blend(GREEN, [48, 140, 74], shadow.front)} />
          <path d="M228,236 V176 H400 V236 Z" fill={blend(GREEN, SAND, dry)} />
          <path d={`M150,178 L208,${peak + 14} L228,${peak} L246,${peak + 16} L302,178 Z`} fill="#8b6f5c" stroke="#5a4437" strokeWidth="3" strokeLinejoin="round" />
          {tall > 45 && <path d={`M212,${peak + 11} L228,${peak} L243,${peak + 13} L234,${peak + 20} L227,${peak + 13} L220,${peak + 21} Z`} fill="#fff" />}
          {Array.from({ length: 4 }, (_, i) => {
            const q = (time * 0.11 + i / 4) % 1
            const x = -40 + q * 480
            const blocked = 1 - shadow.behind
            // A cloud climbs the slope, rains itself out there, and only what is left goes over.
            const climb = Math.max(0, 1 - Math.abs(x - 215) / 90)
            const y = Math.min(62, 62 - Math.max(0, 70 - (peak - 30)) * climb)
            const size = x < 150 ? 1 : x < 240 ? 1 - blocked * ((x - 150) / 90) * 0.95 : 1 - blocked * 0.95
            const wet = (x > 110 && x < 226) || (x > 250 && x < 400 && size > 0.6)
            if (size < 0.08) return null
            return (
              <g key={i}>
                {wet && [0, 1, 2, 3].map((j) => {
                  const f = (time * 1.4 + j / 4) % 1
                  return <line key={j} x1={x - 20 + j * 13} x2={x - 22 + j * 13} y1={y + 16 + f * 62} y2={y + 25 + f * 62} stroke={SEA} strokeWidth="3" strokeLinecap="round" />
                })}
                <g transform={`translate(${x} ${Math.max(24, y)}) scale(${size})`} fill={wet ? '#aebccb' : '#fff'}>
                  <ellipse rx="34" ry="13" cy="6" /><circle cx="-13" r="14" /><circle cx="9" cy="-5" r="17" />
                </g>
              </g>
            )
          })}
          {[92, 116, 140].map((x) => <Pic key={x} x={x} y={164} size={26}>🌳</Pic>)}
          {[0, 1, 2, 3].map((i) => <Pic key={i} x={312 + i * 24} y={164} size={24}>{dry > 0.75 ? (i % 2 ? '🌵' : '🪨') : dry > 0.35 ? '🌾' : i * 2.4 < far ? '🌳' : '🌾'}</Pic>)}
          <path d="M18,132 h52 m-13,-9 l13,9 l-13,9" fill="none" stroke="#5b8fae" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <Txt x={44} y={118} size={14}>Wind</Txt>
          <Txt x={34} y={214} size={15} color="#fff" halo="#1f5f8a">Sea</Txt>
        </svg>
      </Stage>
      <Slide label="How tall the mountains are" value={tall} onChange={setTall} from="🟫" to="🏔️" />
      <Now>{dry > 0.75 ? 'Behind the mountains: a desert!' : tall > 45 ? 'The clouds drop their rain before the top' : 'The clouds float over and rain everywhere'}</Now>
    </div>
  )
}

// ── Biome maker ──────────────────────────────────────────────────

const MADE: Record<MadeBiome, { name: string; sky: string; ground: string; items: string[] }> = {
  rainforest: { name: 'Rainforest', sky: '#b8e0c8', ground: '#2f7d4f', items: ['🌳', '🌴', '🦜', '🌳', '🐒', '🌴', '🐸'] },
  desert: { name: 'Desert', sky: '#ffe8b0', ground: '#e9c46a', items: ['🌵', '🦎', '🪨', '🐪', '🌵'] },
  grassland: { name: 'Grassland', sky: '#cfe9ff', ground: '#c9d46a', items: ['🌾', '🦓', '🌾', '🦁', '🌾', '🐘'] },
  tundra: { name: 'Tundra', sky: '#dde8f0', ground: '#a9b8a0', items: ['🌿', '🦌', '🪨', '🦊', '🌿'] },
  taiga: { name: 'Taiga', sky: '#d6e4ee', ground: '#e8eef2', items: ['🌲', '🌲', '🫎', '🌲', '🐻', '🌲'] },
  polar: { name: 'Polar ice', sky: '#e6f2fb', ground: '#ffffff', items: ['🧊', '🐧', '❄️', '🐧', '🧊'] },
  forest: { name: 'Leafy forest', sky: '#cfe9ff', ground: '#7fae5a', items: ['🌳', '🍁', '🦌', '🌳', '🐿️', '🌳'] },
}

export function BiomeSim({ spec, onWin }: SimProps & Spec<'biome'>) {
  // Start somewhere that is not the answer.
  const [heat, setHeat] = useState(spec.target === 'grassland' || spec.target === 'desert' ? 10 : 65)
  const [rain, setRain] = useState(spec.target === 'rainforest' ? 10 : 40)
  const [time, setTime] = useState(0)
  const made = biomeFor(heat / 100, rain / 100)
  const look = MADE[made]
  const [, win] = useOnce(onWin)
  useFrames(rain > 20, (dt) => setTime((t) => t + dt))
  useEffect(() => {
    if (made !== spec.target) return
    // Let it rest there a moment, so sliding past doesn't count.
    const t = window.setTimeout(win, 600)
    return () => window.clearTimeout(t)
  }, [made, spec.target, win])
  const cold = heat < 34
  const drops = Math.round(rain / 5)
  return (
    <div>
      <div className="relative h-52 overflow-hidden rounded-2xl transition-colors duration-500 sm:h-60" style={{ background: `linear-gradient(${look.sky} 0 58%, ${look.ground} 58% 100%)` }} role="img" aria-label={`You made: ${look.name}`}>
        <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
          <SunPic x={56} y={64} r={8 + heat / 5.5} />
          {rain > 12 && <g fill={rain > 55 ? '#9fb0bf' : '#fff'} transform={`translate(270 68) scale(${0.45 + rain / 150})`}><ellipse rx="62" ry="17" cy="8" /><circle cx="-24" r="20" /><circle cx="12" cy="-8" r="26" /></g>}
          {rain > 20 && Array.from({ length: drops }, (_, i) => {
            const f = (time * (cold ? 0.35 : 1) + ((i * 7) % 20) / 20) % 1
            const x = 190 + ((i * 47) % 170)
            const y = 84 + f * 84
            return cold ? <circle key={i} cx={x + Math.sin(f * 9) * 5} cy={y} r="3.4" fill="#fff" stroke="#b7cbdc" /> : <line key={i} x1={x} x2={x - 3} y1={y} y2={y + 11} stroke={SEA} strokeWidth="3" strokeLinecap="round" />
          })}
        </svg>
        <div key={made} className="animate-pop absolute inset-x-2 bottom-5 flex items-end justify-around text-4xl sm:text-5xl" aria-hidden>
          {look.items.map((e, i) => <span key={i} style={{ transform: `translateY(${(i % 3) * 9}px)` }}>{e}</span>)}
        </div>
      </div>
      <Slide label="Heat" value={heat} onChange={setHeat} from="🥶" to="🥵" />
      <Slide label="Rain" value={rain} onChange={setRain} from="🏜️" to="🌧️" />
      <Now>You made: {look.name}</Now>
    </div>
  )
}

// ── Make a river ─────────────────────────────────────────────────

const LW = 48
const LH = 30

/** Low land is sandy, then green, then brown rock, then snow. */
const LAND_COLORS: [number, [number, number, number]][] = [
  [SEA_LEVEL, [226, 222, 160]],
  [0.24, [178, 215, 140]],
  [0.42, [138, 190, 104]],
  [0.58, [178, 162, 110]],
  [0.74, [158, 132, 114]],
  [0.86, [255, 255, 255]],
]
const SEA_RGB = [63, 143, 208]
/** How many dots each square of land is painted with, each way */
const FINE = 5

function landColor(h: number, out: number[]) {
  let i = 1
  while (i < LAND_COLORS.length - 1 && h > LAND_COLORS[i][0]) i++
  const [h0, a] = LAND_COLORS[i - 1]
  const [h1, b] = LAND_COLORS[i]
  const t = clamp((h - h0) / (h1 - h0), 0, 1)
  for (let c = 0; c < 3; c++) out[c] = a[c] + (b[c] - a[c]) * t
}

/** The hills and the sea, painted softly between the squares. */
function paintLand(land: Land): HTMLCanvasElement {
  const w = LW * FINE
  const h = LH * FINE
  const high = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const gy = clamp((y + 0.5) / FINE - 0.5, 0, LH - 1)
    const y0 = Math.min(LH - 2, Math.floor(gy))
    const fy = gy - y0
    for (let x = 0; x < w; x++) {
      const gx = clamp((x + 0.5) / FINE - 0.5, 0, LW - 1)
      const x0 = Math.min(LW - 2, Math.floor(gx))
      const fx = gx - x0
      const i = y0 * LW + x0
      const top = land.height[i] * (1 - fx) + land.height[i + 1] * fx
      const low = land.height[i + LW] * (1 - fx) + land.height[i + LW + 1] * fx
      high[y * w + x] = top * (1 - fy) + low * fy
    }
  }
  const small = document.createElement('canvas')
  small.width = w
  small.height = h
  const ctx = small.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const rgb = [0, 0, 0]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const e = high[i]
      let light = 0
      if (e > SEA_LEVEL) {
        landColor(e, rgb)
        // Light from the top left makes hills stand up.
        light = clamp((e - high[Math.max(0, y - FINE) * w + Math.max(0, x - FINE)]) * 4, -0.5, 0.45)
      }
      for (let c = 0; c < 3; c++) {
        const v = e > SEA_LEVEL ? rgb[c] : SEA_RGB[c]
        img.data[i * 4 + c] = light > 0 ? v + (255 - v) * light : v * (1 + light)
      }
      img.data[i * 4 + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return small
}

/** The hills, lakes and rivers. Only drawn again when the land changes. */
function drawLand(ctx: CanvasRenderingContext2D, w: number, h: number, land: Land, water: Water) {
  const cw = w / LW
  const ch = h / LH
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(paintLand(land), 0, 0, w, h)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const at = (i: number): [number, number] => [((i % LW) + 0.5) * cw, (Math.floor(i / LW) + 0.5) * ch]
  for (let i = 0; i < LW * LH; i++) {
    if (water.lake[i] > 0.012) {
      const [x, y] = at(i)
      ctx.fillStyle = '#58a9ea'
      ctx.beginPath()
      ctx.arc(x, y, cw * 0.85, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.strokeStyle = '#2f7fd6'
  const wet = (i: number) => water.to[i] >= 0 && water.flow[i] >= 9 && land.height[i] > SEA_LEVEL
  const fed = new Uint8Array(LW * LH)
  for (let i = 0; i < LW * LH; i++) if (wet(i)) fed[water.to[i]] = 1
  for (let i = 0; i < LW * LH; i++) {
    if (!wet(i)) continue
    const to = water.to[i]
    const [x, y] = at(i)
    const [tx, ty] = at(to)
    const mid: [number, number] = [(x + tx) / 2, (y + ty) / 2]
    ctx.lineWidth = Math.min(cw * 1.1, 1.4 + Math.sqrt(water.flow[i]) * 0.36)
    ctx.beginPath()
    if (!fed[i]) {
      ctx.moveTo(x, y)
      ctx.lineTo(...mid)
    }
    ctx.moveTo(...mid)
    // Round each corner, so rivers bend instead of zigzag.
    if (wet(to)) {
      const [nx, ny] = at(water.to[to])
      ctx.quadraticCurveTo(tx, ty, (tx + nx) / 2, (ty + ny) / 2)
    } else ctx.lineTo(tx, ty)
    ctx.stroke()
  }
}

/** Drops of rain running down to the sea */
function drawDrops(ctx: CanvasRenderingContext2D, w: number, h: number, land: Land, water: Water, time: number) {
  const cw = w / LW
  const ch = h / LH
  const at = (i: number): [number, number] => [((i % LW) + 0.5) * cw, (Math.floor(i / LW) + 0.5) * ch]
  ctx.fillStyle = '#ffffff'
  for (let n = 0; n < 26; n++) {
    let i = (n * 389 + Math.floor(time / 6 + n * 0.37) * 577) % (LW * LH)
    const steps = ((time + n * 2.22) % 6) * 7
    for (let s = 0; s < Math.floor(steps) && i >= 0; s++) i = water.to[i]
    if (i < 0 || land.height[i] <= SEA_LEVEL) continue
    const to = water.to[i]
    if (to < 0) continue
    const f = steps % 1
    const [x, y] = at(i)
    const [tx, ty] = at(to)
    ctx.beginPath()
    ctx.arc(x + (tx - x) * f, y + (ty - y) * f, cw * 0.27, 0, Math.PI * 2)
    ctx.fill()
  }
}

export function RiverMakerSim({ onWin }: SimProps) {
  const land = useRef<Land | null>(null)
  const water = useRef<Water | null>(null)
  const time = useRef(0)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const size = useRef({ w: 0, h: 0 })
  const picture = useRef<HTMLCanvasElement | null>(null)
  const stale = useRef(true)
  const [tool, setTool] = useState<'up' | 'down'>('up')
  const [high, setHigh] = useState(0)
  const [, win] = useOnce(onWin)
  if (!land.current) {
    land.current = newLand(LW, LH)
    water.current = runWater(land.current)
  }
  const drag = useDrag<HTMLCanvasElement>((p, phase) => {
    const l = land.current!
    if (phase !== 'end') {
      pushLand(l, (p[0] / size.current.w) * LW - 0.5, (p[1] / size.current.h) * LH - 0.5, tool === 'up' ? 0.045 : -0.045)
      water.current = runWater(l)
      stale.current = true
      return
    }
    const top = Math.max(...l.height)
    setHigh(top)
    if (tool === 'up' && top > 0.78) win()
  })
  const canvas = drag.ref
  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const fit = () => {
      const r = box.getBoundingClientRect()
      const c = canvas.current
      if (!c || !r.width) return
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      size.current = { w: r.width, h: r.height }
      c.width = Math.round(r.width * ratio)
      c.height = Math.round(r.height * ratio)
      c.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0)
      stale.current = true
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  }, [canvas])
  useFrames(true, (dt) => {
    time.current += dt
    const ctx = canvas.current?.getContext('2d')
    const { w, h } = size.current
    if (!ctx || !w) return
    if (stale.current) {
      stale.current = false
      picture.current ??= document.createElement('canvas')
      const under = picture.current
      under.width = canvas.current!.width
      under.height = canvas.current!.height
      const uctx = under.getContext('2d')!
      uctx.scale(under.width / w, under.height / h)
      drawLand(uctx, w, h, land.current!, water.current!)
    }
    ctx.drawImage(picture.current!, 0, 0, w, h)
    drawDrops(ctx, w, h, land.current!, water.current!, time.current)
  })
  return (
    <div>
      <div ref={boxRef} className="relative aspect-[16/10] overflow-hidden rounded-2xl">
        <canvas ref={canvas} {...drag.on} className="absolute inset-0 h-full w-full cursor-pointer" style={NO_SCROLL} role="img" aria-label="Land from above, with the sea at the bottom. Rub it to build mountains." />
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Btn on={tool === 'up'} onClick={() => setTool('up')}>⛰️ Build up</Btn>
        <Btn on={tool === 'down'} onClick={() => setTool('down')}>⛏️ Dig down</Btn>
        <Btn onClick={() => { land.current = newLand(LW, LH); water.current = runWater(land.current); stale.current = true; setHigh(0) }}>↺ New land</Btn>
      </div>
      <Now>{tool === 'down' ? 'Dig a hole and it fills up into a lake' : high > 0.78 ? 'Look how the rivers go around your mountain!' : 'Rub the same spot to make a tall mountain'}</Now>
    </div>
  )
}
