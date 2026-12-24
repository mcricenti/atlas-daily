/** Volcanoes and earthquakes: dig to the core, move the plates, erupt, shake, and get to safety. */
import { useEffect, useState } from 'react'
import type { SimSpec } from '../../data/tracks/sims'
import { cameraToViewBox, linePath, type Camera } from '../../lib/geoData'
import { EARTH_MILES, clamp, layerAt, mix, stickSlip } from '../../lib/sims'
import { playRumble, playStamp, playTap } from '../../lib/sfx'
import { RING_OF_FIRE, WAKE_VOLCANOES as VOLCANOES } from '../../data/tracks/volcanoes'
import { useAtlas } from '../games/gameKit'
import { Btn, CORAL, Grip, HoldBtn, INK, LAND, MAGMA, MapUnder, NO_SCROLL, Now, ORANGE, Pic, ROCK, SEA, Slide, Stage, Txt, useDrag, useFrames, useOnce, type SimProps } from './kit'

type Spec<K extends SimSpec['sim']> = { spec: Extract<SimSpec, { sim: K }> }

// ── Dig to the core ──────────────────────────────────────────────

const LAYER = {
  Crust: { color: '#8d6e63', text: 'the crust, a thin skin of rock we live on', icon: '🙂' },
  Mantle: { color: '#e76f51', text: 'the mantle, hot rock that moves very slowly', icon: '🥵' },
  Core: { color: '#ffd166', text: 'the core, the hottest part of all', icon: '🔥' },
}

export function DrillSim({ onWin }: SimProps) {
  const [miles, setMiles] = useState(0)
  const [touched, setTouched] = useState(false)
  const [, win] = useOnce(onWin)
  const cx = 200
  const cy = 322
  const R = 290
  const y = cy - R * (1 - miles / EARTH_MILES)
  const layer = layerAt(miles)
  const drag = useDrag<SVGSVGElement>((p) => {
    setTouched(true)
    setMiles(clamp((1 - (cy - p[1]) / R) * EARTH_MILES, 0, EARTH_MILES))
  })
  useEffect(() => {
    if (miles > EARTH_MILES * 0.97) win()
  }, [miles, win])
  return (
    <div>
      <Stage className="bg-[#bfe6ff]">
        <svg ref={drag.ref} {...drag.on} viewBox="0 0 400 330" className="mx-auto max-h-80 w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="A slice through Earth. Drag the digger down.">
          <circle cx={cx} cy={cy} r={R} fill={LAND} />
          <circle cx={cx} cy={cy} r={R - 3} fill={LAYER.Crust.color} />
          <circle cx={cx} cy={cy} r={R - 7} fill={LAYER.Mantle.color} />
          <circle cx={cx} cy={cy} r={R - 80} fill="#f08a4b" />
          <circle cx={cx} cy={cy} r={R * (1 - 1800 / EARTH_MILES)} fill="#ffb347" />
          <circle cx={cx} cy={cy} r={R * 0.19} fill={LAYER.Core.color} />
          <Pic x={150} y={26} size={30}>🏡</Pic>
          <Pic x={254} y={26} size={30}>🌳</Pic>
          <Txt x={84} y={104} size={17} color="#fff" halo="#00000044">Crust</Txt>
          <path d="M82,86 L88,58" stroke="#fff" strokeWidth="3" />
          <Txt x={110} y={170} size={20} color="#fff" halo="#00000044">Mantle</Txt>
          <Txt x={126} y={286} size={20} color="#fff" halo="#00000044">Core</Txt>
          <rect x={cx - 9} y={cy - R - 4} width="18" height={Math.max(0, y - (cy - R) + 4)} fill="#2b1d16" />
          <path d={`M${cx - 15},${y - 8} H${cx + 15} L${cx},${y + 17} Z`} fill="#c9d1d9" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <Pic x={cx} y={y - 24} size={34}>🚜</Pic>
          <Grip x={cx} y={y - 14} r={30} hint={!touched} />
        </svg>
      </Stage>
      <Now>
        {LAYER[layer].icon} {Math.round(miles / 10) * 10 === 0 && miles < 5 ? 'On top of' : `${(Math.round(miles / 10) * 10).toLocaleString('en-US')} miles down:`} {LAYER[layer].text}
      </Now>
    </div>
  )
}

// ── Moving plates ────────────────────────────────────────────────

type PlateMode = 'apart' | 'together' | 'slide'
const PLATE_TABS: { id: PlateMode; label: string }[] = [
  { id: 'apart', label: '⬅️➡️ Pull apart' },
  { id: 'together', label: '➡️⬅️ Push together' },
  { id: 'slide', label: '⬆️⬇️ Slide past' },
]

export function PlatesSim({ spec, onWin, still }: SimProps & Spec<'plates'>) {
  const [mode, setMode] = useState<PlateMode>(spec.mode)
  const [did, setDid] = useState<PlateMode[]>([])
  const [, win] = useOnce(onWin)
  const finish = (m: PlateMode) => {
    if (did.includes(m)) return
    const next = [...did, m]
    setDid(next)
    if (spec.all ? next.length === 3 : m === spec.mode) win()
  }
  return (
    <div>
      {mode === 'slide' ? <SlidePlates onDone={() => finish('slide')} still={still} /> : <SidePlates key={mode} mode={mode} onDone={() => finish(mode)} />}
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {PLATE_TABS.map((t) => (
          <Btn key={t.id} on={mode === t.id} className="px-1 text-sm" onClick={() => setMode(t.id)}>
            {t.label} {did.includes(t.id) ? '✓' : ''}
          </Btn>
        ))}
      </div>
    </div>
  )
}

/** Seen from the side: a gap that fills with new rock, or land that crumples into mountains. */
function SidePlates({ mode, onDone }: { mode: 'apart' | 'together'; onDone: () => void }) {
  const [pull, setPull] = useState(0)
  const [touched, setTouched] = useState(false)
  const [time, setTime] = useState(0)
  useFrames(pull > 4, (dt) => setTime((t) => t + dt))
  const apart = mode === 'apart'
  const drag = useDrag<SVGSVGElement>((_p, _phase, step) => {
    setTouched(true)
    // Plates only go the way of this lesson, and never snap back.
    setPull((v) => clamp(v + (apart ? step[0] : -step[0]) * 0.75, v, 100))
  })
  const [done, fire] = useOnce(onDone)
  useEffect(() => {
    if (pull > 80) fire()
  }, [pull, fire])
  const g = (apart ? pull : -pull) * 0.55
  const left = 200 - g
  const right = 200 + g
  const up = pull * 1.05
  const crumple = pull * 0.55
  return (
    <>
      <Stage className="bg-[#cfeaff]">
        <svg ref={drag.ref} {...drag.on} viewBox="0 0 400 236" className="w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="Two plates seen from the side. Drag the right plate.">
          <rect y="176" width="400" height="60" fill={MAGMA} />
          {Array.from({ length: 6 }, (_, i) => (
            <circle key={i} cx={(i * 71 + time * 14) % 400} cy={206 + Math.sin(time + i) * 8} r={9 + (i % 3) * 3} fill="#ff8a4c" opacity="0.7" />
          ))}
          {apart && (
            <g>
              <rect x={left - 2} y="112" width={right - left + 4} height="80" fill={MAGMA} />
              {/* New rock made from cooled lava, with a warm crack in the middle */}
              <rect x={left} y="126" width={Math.max(0, right - left - 14) / 2} height="50" fill="#4a3a36" />
              <rect x={200 + 7} y="126" width={Math.max(0, right - 207)} height="50" fill="#4a3a36" />
              {pull > 12 && [0, 1, 2].map((i) => {
                const k = (time * 0.7 + i / 3) % 1
                return <circle key={i} cx={200 + Math.sin(i * 9) * 8} cy={128 - k * 34} r={5 * (1 - k)} fill={ORANGE} />
              })}
            </g>
          )}
          {/* Left plate */}
          <path d={apart ? `M-10,108 H${left} V178 H-10 Z` : `M-10,108 H${200 - crumple} L${200} ,${108} V178 H-10 Z`} fill={ROCK} stroke="#4a2f17" strokeWidth="3" />
          <path d={`M-10,108 H${apart ? left : 200 - crumple}`} stroke={LAND} strokeWidth="9" />
          <path d={apart ? `M410,108 H${right} V178 H410 Z` : `M410,108 H${200 + crumple} L200,108 V178 H410 Z`} fill="#a98274" stroke="#4a2f17" strokeWidth="3" />
          <path d={`M410,108 H${apart ? right : 200 + crumple}`} stroke={LAND} strokeWidth="9" />
          {!apart && pull > 3 && (
            <g strokeLinejoin="round" stroke="#4a2f17" strokeWidth="3">
              <path d={`M${200 - crumple - 26},112 L${200 - crumple * 0.7},${108 - up * 0.5} L${200 - crumple * 0.25},${108 - up * 0.26} L200,${108 - up * 0.92} L${200 + crumple * 0.35},${108 - up * 0.34} L${200 + crumple * 0.75},${108 - up * 0.62} L${200 + crumple + 26},112 Z`} fill="#9c7458" />
              {pull > 45 && <path d={`M${200 - crumple * 0.12},${108 - up * 0.68} L200,${108 - up * 0.92} L${200 + crumple * 0.14},${108 - up * 0.7} L${200 + crumple * 0.05},${108 - up * 0.74} Z`} fill="#fff" />}
            </g>
          )}
          <Pic x={apart ? 60 - g * 0.5 : 60 + pull * 0.2} y={88} size={30}>🌲</Pic>
          <Pic x={apart ? 340 + g * 0.5 : 340 - pull * 0.2} y={88} size={30}>🐐</Pic>
          <Pic x={(apart ? right + 64 : 306)} y={143} size={34}>{apart ? '👉' : '👈'}</Pic>
          <Grip x={(apart ? right + 64 : 306)} y={143} r={27} hint={!touched} />
        </svg>
      </Stage>
      <Now>
        {apart
          ? done ? 'New land, made from cooled lava!' : pull > 12 ? 'A gap opens and hot melted rock comes up' : 'Drag the plate to the right'
          : done ? 'Tall mountains!' : pull > 12 ? 'The land is crumpling up' : 'Drag the plate to the left'}
      </Now>
    </>
  )
}

/** Seen from above: two plates stuck side by side, until they slip. */
function SlidePlates({ onDone, still }: { onDone: () => void; still: boolean }) {
  const [strain, setStrain] = useState(0)
  const [moved, setMoved] = useState(0)
  const [shake, setShake] = useState(0)
  const [touched, setTouched] = useState(false)
  const quake = shake > 0
  const drag = useDrag<SVGSVGElement>((_p, _phase, step) => {
    if (quake || step[0] <= 0) return
    setTouched(true)
    const next = stickSlip(strain, step[0] * 0.4)
    setStrain(next.strain)
    if (next.slip) {
      setMoved((m) => (m >= 120 ? 0 : m) + next.slip)
      setShake(1.6)
      playRumble(1.5)
      onDone()
    }
  })
  useFrames(quake, (dt) => setShake((s) => Math.max(0, s - dt)))
  const bend = strain * 0.6
  const posts = [40, 90, 140, 190, 240, 290, 340]
  return (
    <>
      <Stage className="bg-[#a9d98a]">
        <div className={quake && !still ? 'sim-shake' : ''}>
          <svg ref={drag.ref} {...drag.on} viewBox="0 0 400 236" className="w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="Two plates seen from above, with a road and a fence across the crack. Drag the bottom plate to the right.">
            <rect width="400" height="118" fill="#a9d98a" />
            <rect y="118" width="400" height="118" fill="#c9b06b" />
            {/* A road and a fence that cross the crack; they bend while the plates are stuck */}
            <path d={`M110,0 V70 Q110,104 ${110 + bend * 0.5},118`} fill="none" stroke="#5d6470" strokeWidth="22" />
            <path d={`M${110 + moved + bend * 0.5},118 Q${110 + moved + bend},134 ${110 + moved + bend},168 V236`} fill="none" stroke="#5d6470" strokeWidth="22" />
            <path d={`M110,0 V70 Q110,104 ${110 + bend * 0.5},118 M${110 + moved + bend * 0.5},118 Q${110 + moved + bend},134 ${110 + moved + bend},168 V236`} fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="10 8" />
            <path d={`M232,0 V74 Q232,106 ${232 + bend * 0.5},116`} fill="none" stroke="#8a5a2b" strokeWidth="7" strokeDasharray="5 9" />
            <path d={`M${232 + moved + bend * 0.5},120 Q${232 + moved + bend},134 ${232 + moved + bend},166 V236`} fill="none" stroke="#8a5a2b" strokeWidth="7" strokeDasharray="5 9" />
            <path d={`M0,118 ${posts.map((x, i) => `L${x},${118 + (i % 2 ? 4 : -4)}`).join(' ')} L400,118`} fill="none" stroke="#4a2f17" strokeWidth={quake ? 9 : 4} strokeLinejoin="round" />
            <Pic x={50} y={54} size={36}>🏡</Pic>
            <Pic x={318} y={48} size={34}>🐄</Pic>
            <Pic x={Math.min(372, 40 + moved)} y={190} size={34}>🌳</Pic>
            <Pic x={322 + Math.min(40, bend)} y={186} size={38}>👉</Pic>
            <Grip x={322} y={186} r={28} hint={!touched} />
          </svg>
        </div>
      </Stage>
      <div className="mt-2 h-4 overflow-hidden rounded-full bg-ocean-900/10" role="img" aria-label="How hard the plates are pulling">
        <div className="h-full rounded-full bg-gradient-to-r from-amber to-coral" style={{ width: `${(strain / 40) * 100}%` }} />
      </div>
      <Now>
        {quake ? 'EARTHQUAKE! They slipped!' : strain > 4 ? 'Stuck… the push is building up' : moved ? 'Look how far the road and the fence moved!' : 'Drag the bottom plate to the right'}
      </Now>
    </>
  )
}

// ── A volcano ────────────────────────────────────────────────────

const SHOW = 3.4

export function VolcanoSim({ spec, onWin, still }: SimProps & Spec<'volcano'>) {
  const island = spec.kind === 'island'
  const [push, setPush] = useState(0)
  const [down, setDown] = useState(false)
  const [blow, setBlow] = useState(0)
  const [times, setTimes] = useState(0)
  const [time, setTime] = useState(0)
  const [, win] = useOnce(onWin)
  const erupting = blow > 0
  useFrames(true, (dt) => {
    setTime((t) => t + dt)
    if (erupting) setBlow((b) => Math.max(0, b - dt))
    else setPush((p) => clamp(p + (down ? dt * 0.55 : -dt * 0.12), 0, 1))
  })
  const most = island ? 6 : 5
  useEffect(() => {
    if (push < 1 || erupting) return
    setPush(0)
    setBlow(SHOW)
    setTimes((n) => Math.min(most, n + 1))
    playRumble(2.4, 0.26)
  }, [push, erupting, most])
  const grown = times - (erupting ? blow / SHOW : 0)
  const seaTop = 96
  const height = island ? 34 + grown * 25 : 74 + grown * 11
  const top = 186 - height
  const above = top < seaTop - 4
  useEffect(() => {
    if (!erupting && times > 0 && (island ? above : true)) win()
  }, [erupting, times, island, above, win])
  const w = 60 + height * 0.95
  const rise = erupting ? 1 : push
  const vent = 206 - rise * (206 - top)
  const k = erupting ? 1 - blow / SHOW : 0
  const strips = ['#6b4f3f', '#7d5d49']
  return (
    <div>
      <Stage className={erupting && !still && k < 0.3 ? 'sim-shake' : ''}>
        <svg viewBox="0 0 400 240" className="w-full" role="img" aria-label={island ? 'A volcano under the sea' : 'A volcano'}>
          <rect width="400" height="240" fill="#cfeaff" />
          {island && <rect y={seaTop} width="400" height="144" fill="#4a9bd1" />}
          <rect y="184" width="400" height="56" fill={ROCK} />
          <ellipse cx="200" cy="216" rx="92" ry="19" fill={MAGMA} />
          <ellipse cx="200" cy="216" rx={60 + rise * 24} ry={10 + rise * 5} fill="#ff8a4c" />
          <path d={`M${200 - w},186 Q${200 - w * 0.42},${186 - height * 0.42} 186,${top} H214 Q${200 + w * 0.42},${186 - height * 0.42} ${200 + w},186 Z`} fill={strips[0]} stroke="#3f2d22" strokeWidth="3" />
          {Array.from({ length: times }, (_, i) => {
            const h2 = height - (i + 1) * (island ? 25 : 11)
            const w2 = 60 + h2 * 0.95
            return h2 > 10 ? <path key={i} d={`M${200 - w2},186 Q${200 - w2 * 0.42},${186 - h2 * 0.42} 186,${186 - h2} H214 Q${200 + w2 * 0.42},${186 - h2 * 0.42} ${200 + w2},186`} fill="none" stroke={strips[1]} strokeWidth="4" /> : null
          })}
          {!island && <path d={`M${200 - w},186 Q${200 - w * 0.7},${186 - height * 0.2} ${200 - w * 0.55},${186 - height * 0.26} L${200 - w * 0.5},186 Z`} fill={LAND} opacity="0.7" />}
          <rect x="194" y={vent} width="12" height={210 - vent} fill={MAGMA} />
          {erupting && (
            <g>
              {[-1, 1].map((s) => (
                <path key={s} d={`M200,${top} Q${200 + s * w * 0.3},${186 - height * 0.55} ${200 + s * w * 0.62 * Math.min(1, k * 1.6)},${186 - height * mix(1, 0.22, Math.min(1, k * 1.6))}`} fill="none" stroke={MAGMA} strokeWidth="11" strokeLinecap="round" />
              ))}
              {Array.from({ length: 14 }, (_, i) => {
                const q = (time * 0.9 + i / 14) % 1
                const s = ((i * 37) % 100) / 50 - 1
                const px = 200 + s * 74 * q
                const py = top - (island && !above ? 40 : 96) * 4 * q * (1 - q) * (0.6 + ((i * 13) % 10) / 20)
                return <circle key={i} cx={px} cy={py} r={island && !above ? 6 * q + 2 : 5} fill={island && !above ? '#e8f6ff' : i % 2 ? ORANGE : MAGMA} opacity={island && !above ? 0.8 : 1} />
              })}
              {(!island || above) && [0, 1, 2, 3].map((i) => {
                const q = (time * 0.35 + i / 4) % 1
                return <circle key={i} cx={200 + q * 46 + Math.sin(i * 3) * 10} cy={top - 14 - q * 60} r={11 + q * 18} fill="#6f7680" opacity={0.7 * (1 - q)} />
              })}
            </g>
          )}
          {island && !above && <Pic x={70 + Math.sin(time) * 12} y={150} size={26} flip>🐠</Pic>}
          {island && <Pic x={330} y={seaTop - 12 + Math.sin(time * 1.5) * 2} size={32}>⛵</Pic>}
          {island && above && !erupting && <Pic x={226} y={top + 8} size={26}>🌴</Pic>}
          {!island && <Pic x={44} y={166} size={34}>🌲</Pic>}
          <Txt x={104} y={222} size={16} color="#fff" halo="#00000055">Magma</Txt>
          {erupting && k > 0.3 && <Txt x={clamp(200 + w * 0.62 + 34, 0, 366)} y={186 - height * 0.4} size={17} color="#c1121f">Lava</Txt>}
          {island && <Txt x={46} y={seaTop + 18} size={13} color="#fff" halo="#1f5f8a">Sea</Txt>}
        </svg>
      </Stage>
      <div className="mt-2 h-4 overflow-hidden rounded-full bg-ocean-900/10" role="img" aria-label="Magma pushing up">
        <div className="h-full rounded-full bg-gradient-to-r from-amber to-coral" style={{ width: `${rise * 100}%` }} />
      </div>
      <div className="mt-2"><HoldBtn onHold={setDown}>🌋 Hold to push up magma</HoldBtn></div>
      <Now>
        {erupting ? (island && !above ? 'Erupting under the sea!' : 'It is erupting! Lava is coming out') : times ? (island ? (above ? 'It is an island now! 🌴' : `Taller! Do it again (${times})`) : `Erupted ${times} ${times === 1 ? 'time' : 'times'}. Each layer makes it taller`) : 'The magma is waiting deep down'}
      </Now>
    </div>
  )
}

// ── The Ring of Fire ─────────────────────────────────────────────

const RING_CAM: Camera = { x: 0, y: 90, w: 960, h: 420 }

export function RingSim({ onWin, say }: SimProps) {
  const atlas = useAtlas('world', -160)
  const [awake, setAwake] = useState<number[]>([])
  const [, win] = useOnce(onWin)
  const inRing = awake.filter((i) => VOLCANOES[i].ring).length
  const all = VOLCANOES.filter((v) => v.ring).length
  const drag = useDrag<SVGSVGElement>((p, phase) => {
    if (phase !== 'start' || !atlas) return
    let best = -1
    let bestD = 52
    VOLCANOES.forEach((v, i) => {
      const q = atlas.project(v.at[0], v.at[1])
      const d = q ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 999
      if (d < bestD) {
        bestD = d
        best = i
      }
    })
    if (best < 0) return
    if (awake.includes(best)) return
    playStamp()
    say(VOLCANOES[best].name)
    const next = [...awake, best]
    setAwake(next)
    if (next.filter((i) => VOLCANOES[i].ring).length === all) win()
  })
  if (!atlas) return <Stage className="aspect-[16/7]">{null}</Stage>
  const last = awake.length ? VOLCANOES[awake[awake.length - 1]] : null
  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-[#0f5363]" style={{ aspectRatio: '960 / 420' }}>
        <MapUnder atlas={atlas} camera={RING_CAM} />
        <svg ref={drag.ref} {...drag.on} viewBox={cameraToViewBox(RING_CAM)} className="absolute inset-0 h-full w-full cursor-pointer" style={{ touchAction: 'manipulation' }} role="img" aria-label="A map of the Pacific with sleeping volcanoes. Tap them.">
          <path d={linePath(atlas, RING_OF_FIRE)} fill="none" stroke={ORANGE} strokeWidth="30" strokeLinecap="round" opacity={(inRing / all) ** 2 * 0.6} />
          {inRing === all && <path className="game-blink" d={linePath(atlas, RING_OF_FIRE)} fill="none" stroke={CORAL} strokeWidth="6" strokeLinecap="round" strokeDasharray="16 12" />}
          {VOLCANOES.map((v, i) => {
            const q = atlas.project(v.at[0], v.at[1])
            if (!q) return null
            const on = awake.includes(i)
            return (
              <g key={v.name} transform={`translate(${q[0]} ${q[1]})`}>
                <path d="M-22,16 L-7,-14 H7 L22,16 Z" fill={on ? CORAL : '#7b8794'} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
                <Pic x={0} y={-22} size={on ? 34 : 22}>{on ? '🔥' : '💤'}</Pic>
              </g>
            )
          })}
          <Txt x={atlas.project(-150, 0)![0]} y={atlas.project(0, -4)![1]} size={26} color="#fff" halo="#0f5363">Pacific Ocean</Txt>
        </svg>
      </div>
      <Now>
        {last ? `🌋 ${last.name}${last.ring ? '' : ' (not on the ring)'}` : 'Shh… they are all asleep'} · {awake.length} of {VOLCANOES.length}
      </Now>
    </div>
  )
}

// ── Shake two buildings ──────────────────────────────────────────

export function ShakeTableSim({ onWin, still }: SimProps) {
  const [force, setForce] = useState(0)
  const [time, setTime] = useState(0)
  const [broken, setBroken] = useState(false)
  const [, win] = useOnce(onWin)
  useFrames(force > 0, (dt) => setTime((t) => t + dt))
  useEffect(() => {
    if (force > 70 && !broken) {
      setBroken(true)
      playRumble(1.4)
      win()
    }
  }, [force, broken, win])
  const wave = Math.sin(time * (still ? 2 : 7)) * (force / 100)
  const ground = wave * (still ? 3 : 7)
  const floors = 6
  return (
    <div>
      <Stage className="bg-[#dff1ff]">
        <svg viewBox="0 0 400 240" className="w-full" role="img" aria-label="Two tall buildings on shaking ground">
          <g transform={`translate(${ground} 0)`}>
            <rect x="-20" y="204" width="440" height="40" fill={ROCK} />
            <rect x="-20" y="200" width="440" height="9" fill={LAND} />
            {Array.from({ length: floors }, (_, i) => (
              <g key={i} transform={broken && i >= 3 ? `rotate(7 ${76} ${200 - i * 26}) translate(6 0)` : undefined}>
                <rect x="76" y={174 - i * 26} width="78" height="26" fill="#b9bec9" stroke={INK} strokeWidth="2.5" />
                {[86, 108, 130].map((x) => <rect key={x} x={x} y={180 - i * 26} width="14" height="13" fill={broken && (i + x) % 3 === 0 ? '#4b5563' : '#ffe9a8'} />)}
              </g>
            ))}
            {broken && <path d="M80,124 L98,112 L104,128 L124,110 L132,126 L152,114 M96,200 L104,176 L92,160 L108,140" fill="none" stroke="#1f2937" strokeWidth="4" strokeLinejoin="round" />}
            {broken && [[70, 196], [160, 197], [168, 192]].map(([x, y]) => <rect key={x} x={x} y={y} width="10" height="8" fill="#8b93a1" />)}
            {Array.from({ length: floors }, (_, i) => (
              // Each floor of the safe building leans a little more than the one below it.
              <g key={i} transform={`translate(${-wave * 3.4 * (i + 1)} 0)`}>
                <rect x="246" y={174 - i * 26} width="78" height="26" fill="#8fd3c1" stroke={INK} strokeWidth="2.5" />
                {[256, 278, 300].map((x) => <rect key={x} x={x} y={180 - i * 26} width="14" height="13" fill="#ffe9a8" />)}
              </g>
            ))}
            <Txt x={115} y={229} size={15} color="#fff" halo="#4a2f17">Stiff</Txt>
            <Txt x={285} y={229} size={15} color="#fff" halo="#4a2f17">Made to sway</Txt>
          </g>
        </svg>
      </Stage>
      <Slide label="How hard the ground shakes" value={force} onChange={setForce} from="😌" to="😨" />
      <div className="mt-1 text-center">{broken && <Btn onClick={() => { setBroken(false); setForce(0) }}>🔧 Fix it and try again</Btn>}</div>
      <Now>{broken ? 'Crack! The stiff one broke. The other one bent and stayed safe.' : force > 25 ? 'One building bends. The other stays stiff…' : 'Slide to shake the ground'}</Now>
    </div>
  )
}

// ── Get to high ground ───────────────────────────────────────────

/** Seconds: the sea pulls back, then the wave comes in, then it goes out again */
const PULL = 2.6
const COME = 7
const GONE = 11
const HILL = (x: number) => (x < 150 ? 176 : x < 205 ? 176 - (x - 150) * 0.25 : 162 - (x - 205) * 0.72)

export function TsunamiSim({ onWin }: SimProps) {
  const [x, setX] = useState(150)
  const [t, setT] = useState<number | null>(null)
  const [result, setResult] = useState<'safe' | 'wet' | null>(null)
  const [, win] = useOnce(onWin)
  useFrames(t !== null, (dt) => setT((v) => (v === null ? v : v + dt)))
  const now = t ?? 0
  const running = t !== null
  // How far up the slope the water reaches, as an x position on the picture
  const sea = !running ? 118 : now < PULL ? mix(118, 26, now / PULL) : now < COME ? mix(26, 262, ((now - PULL) / (COME - PULL)) ** 1.4) : mix(262, 118, clamp((now - COME) / (GONE - COME), 0, 1))
  const drag = useDrag<SVGSVGElement>((p) => setX((v) => clamp(clamp(p[0], v - 22, v + 22), 130, 366)))
  useEffect(() => {
    if (t === null) return
    if (result === null && t > PULL && sea > x + 4) setResult('wet')
    if (result === null && t >= COME) {
      setResult('safe')
      win()
    }
    if (t >= GONE) setT(null)
  }, [t, sea, x, result, win])
  const level = HILL(sea)
  const wavy = running && now >= PULL && now < COME
  return (
    <div>
      <Stage className="bg-[#cfeaff]">
        <svg ref={drag.ref} {...drag.on} viewBox="0 0 400 236" className="w-full cursor-grab" style={NO_SCROLL} role="img" aria-label="A beach with a hill. Drag the kid up the hill.">
          <path d={`M0,236 V206 L60,192 L118,176 H150 L205,162 L386,32 H400 V236 Z`} fill="#e9d8a6" />
          <path d="M196,236 V166 L205,162 L386,32 H400 V236 Z" fill={LAND} />
          <path d={`M0,${Math.min(level, sea < 118 ? 176 + (118 - sea) * 0.3 : level)} ${wavy ? `H${Math.max(0, sea - 46)} q22,-34 44,-18 q-12,2 2,18` : `H${sea}`} L${sea},${sea < 118 ? 176 + (118 - sea) * 0.27 : level} L${Math.min(sea, 118)},${sea < 118 ? 176 + (118 - sea) * 0.27 : 176} L60,192 L0,206 Z`} fill={SEA} opacity="0.88" />
          <Pic x={176} y={150} size={34}>🏖️</Pic>
          <Pic x={300} y={78} size={28}>🌳</Pic>
          <Txt x={350} y={40} size={14}>High ground</Txt>
          <path d="M262,122 h26" stroke="#fff" strokeWidth="3" strokeDasharray="5 4" />
          <g>
            <Pic x={x} y={HILL(x) - 17} size={36} flip>{result === 'wet' && running ? '🏊' : running && result === null ? '🏃' : result === 'safe' ? '🙌' : '🧒'}</Pic>
          </g>
          <Grip x={x} y={HILL(x) - 17} r={26} hint={running && now < 2} />
        </svg>
      </Stage>
      <div className="mt-2">
        <Btn main className="w-full text-lg" disabled={running} onClick={() => { setX(150); setResult(null); setT(0); playRumble(1.6) }}>
          🌊 Shake the sea floor
        </Btn>
      </div>
      <Now>
        {!running ? (result === 'wet' ? 'Splash! Try again, and go up sooner.' : result === 'safe' ? 'You stayed dry on high ground!' : 'A calm day at the beach') : result === 'wet' ? 'Oh no, all wet!' : now < PULL ? 'The sea is pulling back. That is the warning! Go up!' : now < COME ? 'Here comes the wave. Go higher!' : 'Safe! Wait there until it is over.'}
      </Now>
    </div>
  )
}

// ── Drop, cover, hold on ─────────────────────────────────────────

export function SafeSim({ onWin, still }: SimProps) {
  const [step, setStep] = useState<'calm' | 'shake' | 'dropped' | 'covered' | 'done'>('calm')
  const [holding, setHolding] = useState(false)
  const [held, setHeld] = useState(0)
  const [, win] = useOnce(onWin)
  const shaking = step === 'shake' || step === 'dropped' || step === 'covered'
  useFrames(step === 'covered' && holding, (dt) => setHeld((h) => h + dt / 4))
  useEffect(() => {
    if (step === 'covered' && held >= 1) {
      setStep('done')
      win()
    }
  }, [held, step, win])
  const under = step === 'covered' || step === 'done'
  return (
    <div>
      <Stage className="bg-[#f6ecd9]">
        <div className={shaking && !still ? 'sim-shake' : ''}>
          <svg viewBox="0 0 400 210" className="w-full" role="img" aria-label="A room with a strong table">
            <rect y="170" width="400" height="40" fill="#c9a77a" />
            <rect x="26" y="34" width="74" height="60" fill="#bfe6ff" stroke="#8a6a44" strokeWidth="6" />
            <Pic x={344} y={118} size={62}>🪴</Pic>
            <Pic x={344} y={42} size={36} spin={shaking ? 14 : 0}>🖼️</Pic>
            <rect x="136" y="82" width="150" height="14" rx="5" fill="#8a5a2b" />
            <rect x="146" y="94" width="13" height="78" fill="#8a5a2b" />
            <rect x="263" y="94" width="13" height="78" fill="#8a5a2b" />
            {under ? <Pic x={210} y={146} size={50}>🧎</Pic> : <Pic x={110} y={step === 'dropped' ? 150 : 132} size={step === 'dropped' ? 50 : 66}>{step === 'dropped' ? '🧎' : '🧍'}</Pic>}
            {step === 'covered' && holding && <Pic x={168} y={132} size={26}>✊</Pic>}
            {step === 'done' && <Pic x={210} y={52} size={40}>⭐</Pic>}
          </svg>
        </div>
      </Stage>
      <div className="mt-2 h-4 overflow-hidden rounded-full bg-ocean-900/10" role="img" aria-label="How long you have held on">
        <div className="h-full rounded-full bg-gradient-to-r from-sea-300 to-amber" style={{ width: `${Math.min(1, held) * 100}%` }} />
      </div>
      <div className="mt-2">
        {step === 'calm' && <Btn main className="w-full text-lg" onClick={() => { setStep('shake'); playRumble(2) }}>Start the shaking</Btn>}
        {step === 'shake' && <Btn main className="w-full text-lg" onClick={() => { playTap(); setStep('dropped') }}>⬇️ Drop to your hands and knees</Btn>}
        {step === 'dropped' && <Btn main className="w-full text-lg" onClick={() => { playTap(); setStep('covered'); playRumble(3) }}>🛡️ Cover under the table</Btn>}
        {step === 'covered' && <HoldBtn onHold={setHolding}>✊ Hold on! Keep pressing</HoldBtn>}
        {step === 'done' && <Btn className="w-full" onClick={() => { setStep('calm'); setHeld(0); setHolding(false) }}>↺ Practice again</Btn>}
      </div>
      <Now>
        {{ calm: 'All calm… get ready', shake: 'The ground is shaking! What comes first?', dropped: 'Now protect your head', covered: holding ? 'Holding on… almost over' : 'Hold on until the shaking stops', done: 'The shaking stopped. You are safe!' }[step]}
      </Now>
    </div>
  )
}
