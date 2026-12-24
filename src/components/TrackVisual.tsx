/**
 * Pictures for the Explorer tracks: a compass rose, map-key symbols, the
 * practice map "Pine Valley", a latitude & longitude grid on the world map,
 * flags, biomes, and rivers, ranges and deserts drawn on the world map.
 * Also Earth diagrams (day and night, orbit, seasons, layers, plates,
 * volcano, water cycle), clocks, picture rows, and dots, the Ring of Fire and
 * trips drawn on the world map.
 */
import type { ReactNode } from 'react'
import { getFact } from '../data/curriculum'
import { flagUrl } from '../data/flags'
import { KEYMAP_SPOTS, KEY_NAMES } from '../data/tracks/mapSkills'
import { capitalize } from '../data/tracks/helpers'
import type { BiomeId, Dir, EarthScene, GridMark, KeySymbol, LonLat, Visual } from '../data/tracks'
import {
  MAP_H,
  MAP_W,
  boundsForBox,
  cameraFor,
  cameraToViewBox,
  linePath,
  shapeKeyForFact,
  type Atlas,
} from '../lib/geoData'
import { COLORS, useAtlas } from './games/gameKit'

const INK = '#06262f'
const ORANGE = '#f4a261'
const CORAL = '#e07a5f'

export function TrackVisual({ visual }: { visual: Visual }) {
  switch (visual.type) {
    case 'compass':
      return (
        <Frame>
          <Compass arrow={visual.arrow} letters={visual.letters} />
        </Frame>
      )
    case 'symbol':
      return (
        <Frame>
          <svg viewBox="0 0 120 80" className="mx-auto h-36 w-auto sm:h-44" role="img" aria-label="A map symbol">
            <rect x="2" y="2" width="116" height="76" rx="10" fill="#f3efe6" stroke="#0b3d4a22" />
            <SymbolIcon symbol={visual.symbol} x={60} y={40} size={2.2} />
          </svg>
        </Frame>
      )
    case 'keymap':
      return (
        <Frame>
          <KeyMap ring={visual.ring} showKey={visual.showKey} />
        </Frame>
      )
    case 'grid':
      return <GridMap mark={visual.mark} dot={visual.dot} labels={visual.labels} />
    case 'flag': {
      const src = flagUrl(visual.factId)
      return src ? (
        <img
          src={src}
          alt="A country's flag"
          className="mx-auto mt-5 h-36 w-auto rounded-lg border border-ocean-900/15 shadow-md sm:h-44"
        />
      ) : null
    }
    case 'biome':
      return <BiomeScene biome={visual.biome} />
    case 'world':
      return <WorldFeature visual={visual} />
    case 'earth':
      return (
        <Frame>
          <EarthDiagram scene={visual.scene} />
        </Frame>
      )
    case 'clocks':
      return (
        <Frame>
          <Clocks clocks={visual.clocks} />
        </Frame>
      )
    case 'scene':
      return <PictureScene items={visual.items} sky={visual.sky} ground={visual.ground} />
  }
}

function Frame({ children }: { children: ReactNode }) {
  return <div className="mt-5 rounded-3xl bg-white/70 p-3">{children}</div>
}

// ── Compass rose ─────────────────────────────────────────────────

const DIR_ANGLE: Record<Dir, number> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 }

function Compass({ arrow, letters }: { arrow?: Dir; letters: 'none' | 'cardinal' | 'all' }) {
  const dirs = Object.keys(DIR_ANGLE) as Dir[]
  return (
    <svg viewBox="0 0 200 200" className="mx-auto h-48 w-48 sm:h-56 sm:w-56" role="img" aria-label="A compass rose">
      <circle cx="100" cy="100" r="92" fill="#f3efe6" stroke={INK} strokeWidth="3" />
      <circle cx="100" cy="100" r="62" fill="none" stroke="#0b3d4a33" strokeWidth="2" />
      {dirs.map((d) => {
        const a = (DIR_ANGLE[d] * Math.PI) / 180
        const long = d.length === 1
        const r1 = long ? 30 : 40
        const r2 = long ? 80 : 66
        return (
          <line
            key={d}
            x1={100 + Math.sin(a) * r1}
            y1={100 - Math.cos(a) * r1}
            x2={100 + Math.sin(a) * r2}
            y2={100 - Math.cos(a) * r2}
            stroke="#0b3d4a55"
            strokeWidth={long ? 4 : 2.5}
            strokeLinecap="round"
          />
        )
      })}
      {letters !== 'none' &&
        dirs
          .filter((d) => letters === 'all' || d.length === 1)
          .map((d) => {
            const a = (DIR_ANGLE[d] * Math.PI) / 180
            const r = d.length === 1 ? 86 : 74
            return (
              <text
                key={d}
                x={100 + Math.sin(a) * (r - (d.length === 1 ? 4 : 0))}
                y={100 - Math.cos(a) * (r - (d.length === 1 ? 4 : 0)) + 6}
                textAnchor="middle"
                fontSize={d.length === 1 ? 18 : 12}
                fontWeight="800"
                fill={INK}
                style={{ paintOrder: 'stroke', stroke: '#f3efe6', strokeWidth: 4 }}
              >
                {d}
              </text>
            )
          })}
      {arrow && (
        <g transform={`rotate(${DIR_ANGLE[arrow]} 100 100)`}>
          <path d="M100 30 L114 64 L104 60 L104 112 L96 112 L96 60 L86 64 Z" fill={CORAL} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </g>
      )}
      <circle cx="100" cy="100" r="6" fill={INK} />
    </svg>
  )
}

// ── Map-key symbols and the practice map ─────────────────────────

export function SymbolIcon({ symbol, x, y, size = 1 }: { symbol: KeySymbol; x: number; y: number; size?: number }) {
  const t = `translate(${x} ${y}) scale(${size})`
  switch (symbol) {
    case 'mountain':
      return (
        <g transform={t}>
          <path d="M-12 7 L-4 -7 L4 7 Z" fill="#9c6b3e" stroke="#5a3b1f" strokeWidth="1" />
          <path d="M-2 7 L6 -4 L13 7 Z" fill="#b07d4b" stroke="#5a3b1f" strokeWidth="1" />
        </g>
      )
    case 'river':
      return (
        <g transform={t}>
          <path d="M-13 0 C-8 -6 -4 6 0 0 S8 -6 13 0" fill="none" stroke="#3a86ff" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )
    case 'lake':
      return (
        <g transform={t}>
          <ellipse cx="0" cy="0" rx="12" ry="7" fill="#7fb8ff" stroke="#3a86ff" strokeWidth="1.2" />
        </g>
      )
    case 'forest':
      return (
        <g transform={t}>
          {[-7, 0, 7].map((dx, i) => (
            <g key={dx} transform={`translate(${dx} ${i === 1 ? -2 : 1})`}>
              <rect x="-0.8" y="3" width="1.6" height="4" fill="#5a3b1f" />
              <path d="M-4.5 4 L0 -6 L4.5 4 Z" fill="#2f9e6e" stroke="#1f6e4a" strokeWidth="0.8" />
            </g>
          ))}
        </g>
      )
    case 'city':
      return (
        <g transform={t}>
          <circle cx="0" cy="0" r="4" fill={INK} />
        </g>
      )
    case 'capital':
      return (
        <g transform={t}>
          <circle cx="0" cy="0" r="7" fill="#fff" stroke={INK} strokeWidth="1.2" />
          <path
            d="M0 -5.5 L1.6 -1.7 L5.5 -1.6 L2.5 0.9 L3.5 4.8 L0 2.6 L-3.5 4.8 L-2.5 0.9 L-5.5 -1.6 L-1.6 -1.7 Z"
            fill="#ffd23f"
            stroke={INK}
            strokeWidth="0.8"
          />
        </g>
      )
    case 'road':
      return (
        <g transform={t}>
          <line x1="-13" y1="0" x2="13" y2="0" stroke="#d64545" strokeWidth="3" strokeLinecap="round" />
        </g>
      )
    case 'border':
      return (
        <g transform={t}>
          <line x1="-13" y1="0" x2="13" y2="0" stroke="#6b4c9a" strokeWidth="2" strokeDasharray="4 3" />
        </g>
      )
  }
}

const KEY_ORDER: KeySymbol[] = ['mountain', 'river', 'lake', 'forest', 'city', 'capital', 'road', 'border']

function KeyMap({ ring, showKey }: { ring?: KeySymbol; showKey: boolean }) {
  const [rx, ry] = ring ? KEYMAP_SPOTS[ring] : [0, 0]
  return (
    <svg viewBox={showKey ? '0 0 312 168' : '0 0 204 168'} className="mx-auto w-full max-w-xl" role="img" aria-label="A practice map with a map key">
      {/* The practice map */}
      <rect x="2" y="2" width="200" height="164" rx="8" fill="#e8f0d8" stroke="#0b3d4a33" />
      <path d="M186 4 L186 164" stroke="#6b4c9a" strokeWidth="2" strokeDasharray="5 4" />
      <path d="M55 44 C70 58 52 70 66 84 S56 104 50 118" fill="none" stroke="#3a86ff" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="48" cy="128" rx="19" ry="11" fill="#7fb8ff" stroke="#3a86ff" strokeWidth="1.5" />
      <line x1="110" y1="80" x2="150" y2="130" stroke="#d64545" strokeWidth="3" strokeLinecap="round" />
      <SymbolIcon symbol="mountain" x={45} y={30} size={1.5} />
      <SymbolIcon symbol="forest" x={150} y={30} size={1.5} />
      <SymbolIcon symbol="capital" x={110} y={80} size={1.4} />
      <SymbolIcon symbol="city" x={150} y={130} size={1.4} />
      {/* A small north arrow, so directions can be read */}
      <g transform="translate(176 22)">
        <path d="M0 -12 L5 2 L0 -1 L-5 2 Z" fill={INK} />
        <text x="0" y="14" textAnchor="middle" fontSize="10" fontWeight="800" fill={INK}>
          N
        </text>
      </g>
      {ring && (
        <circle cx={rx} cy={ry} r="20" fill="none" stroke={CORAL} strokeWidth="3" strokeDasharray="6 4">
          <animate attributeName="r" values="18;22;18" dur="1.6s" repeatCount="indefinite" />
        </circle>
      )}
      {showKey && (
        <g transform="translate(210 4)">
          <rect x="0" y="0" width="100" height="160" rx="8" fill="#fff" stroke="#0b3d4a33" />
          <text x="50" y="15" textAnchor="middle" fontSize="11" fontWeight="800" fill={INK}>
            Map key
          </text>
          {KEY_ORDER.map((s, i) => (
            <g key={s} transform={`translate(0 ${30 + i * 16.5})`}>
              <SymbolIcon symbol={s} x={18} y={0} size={0.75} />
              <text x="36" y="4" fontSize="10" fontWeight="700" fill={INK}>
                {capitalize(KEY_NAMES[s].replace(/^an? /, ''))}
              </text>
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}

// ── Latitude & longitude grid ────────────────────────────────────

function GridMap({ mark, dot, labels }: { mark?: GridMark; dot?: LonLat; labels?: boolean }) {
  const atlas = useAtlas('world', 0)
  // The world map is equirectangular: 960 wide for 360°, centred vertically.
  const p = (lon: number, lat: number): [number, number] =>
    atlas?.project(lon, lat) ?? [((lon + 180) / 360) * MAP_W, MAP_H / 2 - (lat / 180) * (MAP_W / 2)]
  const top = p(0, 90)[1]
  const bottom = p(0, -90)[1]
  const lats = [-60, -30, 0, 30, 60]
  const lons = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150]
  const hot = (kind: 'lat' | 'lon', v: number) =>
    (kind === 'lat' && v === 0 && mark === 'equator') ||
    (kind === 'lon' && v === 0 && mark === 'prime') ||
    (kind === 'lat' && v !== 0 && mark === 'latitude') ||
    (kind === 'lon' && v !== 0 && mark === 'longitude')
  const shade =
    mark === 'north'
      ? { x: 0, y: top, w: MAP_W, h: p(0, 0)[1] - top }
      : mark === 'south'
        ? { x: 0, y: p(0, 0)[1], w: MAP_W, h: bottom - p(0, 0)[1] }
        : mark === 'east'
          ? { x: p(0, 0)[0], y: top, w: MAP_W - p(0, 0)[0], h: bottom - top }
          : mark === 'west'
            ? { x: 0, y: top, w: p(0, 0)[0], h: bottom - top }
            : null
  const latLabel = (v: number) => (v === 0 ? '0°' : `${Math.abs(v)}°${v > 0 ? 'N' : 'S'}`)
  const lonLabel = (v: number) => (v === 0 ? '0°' : `${Math.abs(v)}°${v > 0 ? 'E' : 'W'}`)
  const showLabels = labels || Boolean(dot)

  return (
    <div className="mt-5 overflow-hidden rounded-3xl bg-[#0f5363]">
      <svg viewBox={`0 ${top - 20} ${MAP_W} ${bottom - top + 40}`} className="w-full" role="img" aria-label="A world map with latitude and longitude lines">
        {atlas?.shapes.map((s) => (
          <path key={s.key} d={s.d} fill={COLORS.land} stroke="#0f536355" strokeWidth="0.6" />
        ))}
        {shade && <rect {...{ x: shade.x, y: shade.y, width: shade.w, height: shade.h }} fill={ORANGE} opacity="0.35" />}
        {lats.map((v) => (
          <line
            key={`lat${v}`}
            x1={0}
            x2={MAP_W}
            y1={p(0, v)[1]}
            y2={p(0, v)[1]}
            stroke={hot('lat', v) ? ORANGE : v === 0 ? '#ffffffcc' : '#ffffff66'}
            strokeWidth={hot('lat', v) ? 6 : v === 0 ? 2.5 : 1.5}
            strokeDasharray={hot('lat', v) || v === 0 ? undefined : '6 6'}
          />
        ))}
        {lons.map((v) => (
          <line
            key={`lon${v}`}
            x1={p(v, 0)[0]}
            x2={p(v, 0)[0]}
            y1={top}
            y2={bottom}
            stroke={hot('lon', v) ? ORANGE : v === 0 ? '#ffffffcc' : '#ffffff66'}
            strokeWidth={hot('lon', v) ? 6 : v === 0 ? 2.5 : 1.5}
            strokeDasharray={hot('lon', v) || v === 0 ? undefined : '6 6'}
          />
        ))}
        {mark === 'poles' && (
          <>
            {[90, -90].map((lat) => (
              <g key={lat}>
                <line x1={0} x2={MAP_W} y1={p(0, lat)[1]} y2={p(0, lat)[1]} stroke={ORANGE} strokeWidth="6" />
                <text x={MAP_W / 2} y={p(0, lat)[1] + (lat > 0 ? -6 : 16)} textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff">
                  {lat > 0 ? 'North Pole' : 'South Pole'}
                </text>
              </g>
            ))}
          </>
        )}
        {showLabels &&
          lats.map((v) => (
            <text key={`ll${v}`} x={8} y={p(0, v)[1] - 5} fontSize="18" fontWeight="800" fill="#fff" style={{ paintOrder: 'stroke', stroke: '#0f5363', strokeWidth: 4 }}>
              {latLabel(v)}
            </text>
          ))}
        {showLabels &&
          lons
            .filter((v) => v % 60 === 0)
            .map((v) => (
              <text key={`lo${v}`} x={p(v, 0)[0]} y={bottom + 16} textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff">
                {lonLabel(v)}
              </text>
            ))}
        {dot && (
          <g>
            <circle cx={p(dot[0], dot[1])[0]} cy={p(dot[0], dot[1])[1]} r="13" fill={CORAL} stroke="#fff" strokeWidth="4">
              <animate attributeName="r" values="11;15;11" dur="1.6s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
      </svg>
    </div>
  )
}

// ── Rivers, ranges and deserts on the world map ──────────────────

function WorldFeature({ visual }: { visual: Extract<Visual, { type: 'world' }> }) {
  const atlas = useAtlas('world', visual.center ?? 0)
  if (!atlas) {
    return (
      <div className="mt-5 flex aspect-[16/10] items-center justify-center rounded-3xl bg-ocean-900 text-sm font-bold text-sea-200">
        Unrolling the map…
      </div>
    )
  }
  const bounds = boundsForBox(atlas, visual.box)
  const camera = bounds ? cameraFor(bounds, 0.05) : { x: 0, y: 0, w: MAP_W, h: MAP_H }
  const fills = new Set(
    (visual.fills ?? [])
      .map((id) => getFact(id))
      .map((f) => (f ? shapeKeyForFact(f) : null))
      .filter(Boolean) as string[],
  )
  const scale = camera.w / MAP_W
  return (
    <div className="mt-5 overflow-hidden rounded-3xl bg-[#0f5363]">
      <svg viewBox={cameraToViewBox(camera)} className="w-full" role="img" aria-label="A map">
        {atlas.shapes.map((s) => (
          <path
            key={s.key}
            d={s.d}
            fill={fills.has(s.key) ? '#ffe3b8' : COLORS.land}
            stroke="#0f536366"
            strokeWidth={0.8 * scale}
          />
        ))}
        <FeatureMark atlas={atlas} visual={visual} scale={scale} />
      </svg>
    </div>
  )
}

function FeatureMark({ atlas, visual, scale }: { atlas: Atlas; visual: Extract<Visual, { type: 'world' }>; scale: number }) {
  return (
    <g>
      <FeatureShape atlas={atlas} visual={visual} scale={scale} />
      {(visual.points ?? []).map(([lon, lat], i) => {
        const p = atlas.project(lon, lat)
        return p ? (
          <path
            key={i}
            d={`M${p[0] - 6 * scale},${p[1] + 5 * scale} L${p[0]},${p[1] - 6 * scale} L${p[0] + 6 * scale},${p[1] + 5 * scale} Z`}
            fill={CORAL}
            stroke="#fff"
            strokeWidth={1.5 * scale}
          />
        ) : null
      })}
    </g>
  )
}

function FeatureShape({ atlas, visual, scale }: { atlas: Atlas; visual: Extract<Visual, { type: 'world' }>; scale: number }) {
  if (visual.style === 'desert' && visual.area) {
    const d = linePath(atlas, [...visual.area, visual.area[0]])
    return <path d={`${d}Z`} fill="#e9b949" fillOpacity="0.75" stroke="#b5852a" strokeWidth={2 * scale} strokeDasharray={`${5 * scale} ${4 * scale}`} />
  }
  if (visual.line && visual.style === 'ring') {
    const d = linePath(atlas, visual.line)
    return (
      <g>
        <path d={d} fill="none" stroke={ORANGE} strokeOpacity="0.45" strokeWidth={16 * scale} strokeLinecap="round" />
        <path d={d} fill="none" stroke={CORAL} strokeWidth={4 * scale} strokeLinecap="round" strokeDasharray={`${8 * scale} ${6 * scale}`} />
      </g>
    )
  }
  if (visual.line && visual.style === 'route') {
    const start = atlas.project(visual.line[0][0], visual.line[0][1])
    const end = atlas.project(visual.line[visual.line.length - 1][0], visual.line[visual.line.length - 1][1])
    if (!start || !end) return null
    // A gentle arc from where it starts to where families buy it.
    const mx = (start[0] + end[0]) / 2
    const my = (start[1] + end[1]) / 2 - Math.hypot(end[0] - start[0], end[1] - start[1]) * 0.25
    const d = `M${start[0]},${start[1]} Q${mx},${my} ${end[0]},${end[1]}`
    return (
      <g>
        <path d={d} fill="none" stroke="#ffffff" strokeWidth={6 * scale} strokeLinecap="round" />
        <path d={d} fill="none" stroke={CORAL} strokeWidth={3.5 * scale} strokeLinecap="round" strokeDasharray={`${8 * scale} ${6 * scale}`} />
        <circle cx={start[0]} cy={start[1]} r={8 * scale} fill={CORAL} stroke="#fff" strokeWidth={3 * scale} />
        <circle cx={end[0]} cy={end[1]} r={6 * scale} fill={INK} stroke="#fff" strokeWidth={2.5 * scale} />
      </g>
    )
  }
  if (visual.line) {
    const d = linePath(atlas, visual.line)
    if (visual.style === 'range') {
      // A brown band with little peaks along it.
      const peaks = visual.line
        .map(([lon, lat]) => atlas.project(lon, lat))
        .filter(Boolean) as [number, number][]
      return (
        <g>
          <path d={d} fill="none" stroke="#7a4f2a" strokeOpacity="0.45" strokeWidth={14 * scale} strokeLinecap="round" />
          {peaks.map(([x, y], i) => (
            <path
              key={i}
              d={`M${x - 7 * scale},${y + 5 * scale} L${x},${y - 7 * scale} L${x + 7 * scale},${y + 5 * scale} Z`}
              fill="#9c6b3e"
              stroke="#4a2f17"
              strokeWidth={1.2 * scale}
            />
          ))}
        </g>
      )
    }
    return (
      <g>
        <path d={d} fill="none" stroke="#ffffff" strokeWidth={7 * scale} strokeLinecap="round" />
        <path d={d} fill="none" stroke="#3a86ff" strokeWidth={4 * scale} strokeLinecap="round" />
      </g>
    )
  }
  if (visual.at) {
    const p = atlas.project(visual.at[0], visual.at[1])
    return p ? <circle cx={p[0]} cy={p[1]} r={8 * scale} fill={CORAL} stroke="#fff" strokeWidth={3 * scale} /> : null
  }
  return null
}

// ── Biomes ───────────────────────────────────────────────────────

const BIOME_LOOK: Record<BiomeId, { sky: string; ground: string; items: string[] }> = {
  rainforest: { sky: '#b8e0c8', ground: '#2f7d4f', items: ['🌳', '🌴', '🦜', '🌳', '🐒', '🌧️', '🐸', '🌴'] },
  desert: { sky: '#ffe8b0', ground: '#e9c46a', items: ['☀️', '🌵', '🦎', '🌵', '🐪', '🏜️'] },
  grassland: { sky: '#cfe9ff', ground: '#c9d46a', items: ['☀️', '🌾', '🦓', '🌳', '🦁', '🌾', '🐘'] },
  tundra: { sky: '#dde8f0', ground: '#a9b8a0', items: ['❄️', '🦌', '🪨', '🦊', '🌿', '❄️'] },
  taiga: { sky: '#d6e4ee', ground: '#f4f7fa', items: ['🌲', '🌲', '🫎', '🌲', '❄️', '🐻', '🌲'] },
  polar: { sky: '#e6f2fb', ground: '#ffffff', items: ['🧊', '🐧', '❄️', '🐻‍❄️', '🧊', '🐧'] },
}

function BiomeScene({ biome }: { biome: BiomeId }) {
  const look = BIOME_LOOK[biome]
  return (
    <div
      className="mt-5 overflow-hidden rounded-3xl border border-ocean-900/10"
      style={{ background: `linear-gradient(${look.sky} 0 55%, ${look.ground} 55% 100%)` }}
      role="img"
      aria-label="A picture of a biome"
    >
      <div className="flex flex-wrap items-end justify-center gap-x-4 gap-y-1 px-4 py-6 text-5xl sm:text-6xl">
        {look.items.map((e, i) => (
          <span key={i} style={{ transform: `translateY(${(i % 3) * 6}px)` }}>
            {e}
          </span>
        ))}
      </div>
    </div>
  )
}

// ── A row of pictures ────────────────────────────────────────────

function PictureScene({ items, sky = '#e3f1fb', ground = '#d8ecd0' }: { items: string[]; sky?: string; ground?: string }) {
  return (
    <div
      className="mt-5 overflow-hidden rounded-3xl border border-ocean-900/10"
      style={{ background: `linear-gradient(${sky} 0 55%, ${ground} 55% 100%)` }}
      role="img"
      aria-label="Pictures"
    >
      <div className="flex flex-wrap items-end justify-center gap-x-5 gap-y-1 px-4 py-6 text-5xl sm:text-6xl">
        {items.map((e, i) => (
          <span key={i} style={{ transform: `translateY(${(i % 3) * 6}px)` }}>
            {e}
          </span>
        ))}
      </div>
    </div>
  )
}

// ── Clocks ───────────────────────────────────────────────────────

function hourText(h: number) {
  if (h === 12) return '12 noon'
  return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`
}

function Clocks({ clocks }: { clocks: { label: string; hour: number }[] }) {
  const gap = 96
  const width = clocks.length * gap
  return (
    <svg viewBox={`0 0 ${width} 130`} className="mx-auto h-36 w-auto max-w-full sm:h-44" role="img" aria-label="Clocks in different places">
      {clocks.map((c, i) => {
        const cx = gap / 2 + i * gap
        const cy = 50
        const a = (((c.hour % 12) * 30) * Math.PI) / 180
        return (
          <g key={c.label}>
            <circle cx={cx} cy={cy} r="36" fill="#fff" stroke={INK} strokeWidth="3" />
            {Array.from({ length: 12 }, (_, k) => {
              const t = (k * 30 * Math.PI) / 180
              return (
                <line
                  key={k}
                  x1={cx + Math.sin(t) * 30}
                  y1={cy - Math.cos(t) * 30}
                  x2={cx + Math.sin(t) * 34}
                  y2={cy - Math.cos(t) * 34}
                  stroke="#0b3d4a88"
                  strokeWidth="2"
                />
              )
            })}
            <line x1={cx} y1={cy} x2={cx} y2={cy - 26} stroke="#0b3d4a" strokeWidth="2.5" strokeLinecap="round" />
            <line x1={cx} y1={cy} x2={cx + Math.sin(a) * 18} y2={cy - Math.cos(a) * 18} stroke={CORAL} strokeWidth="4" strokeLinecap="round" />
            <circle cx={cx} cy={cy} r="3" fill={INK} />
            <text x={cx} y={106} textAnchor="middle" fontSize="13" fontWeight="800" fill={INK}>
              {c.label}
            </text>
            <text x={cx} y={123} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0b3d4aaa">
              {hourText(c.hour)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

// ── Earth diagrams ───────────────────────────────────────────────

const SUN = '#ffd166'
const SEA = '#3a86ff'
const LAND = '#52b788'
const NIGHT = '#0b1d3a'

function Sun({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      {Array.from({ length: 12 }, (_, k) => {
        const t = (k * 30 * Math.PI) / 180
        return (
          <line
            key={k}
            x1={x + Math.cos(t) * (r + 4)}
            y1={y + Math.sin(t) * (r + 4)}
            x2={x + Math.cos(t) * (r + 12)}
            y2={y + Math.sin(t) * (r + 12)}
            stroke={ORANGE}
            strokeWidth="3"
            strokeLinecap="round"
          />
        )
      })}
      <circle cx={x} cy={y} r={r} fill={SUN} stroke={ORANGE} strokeWidth="2" />
    </g>
  )
}

function Globe({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={SEA} />
      <ellipse cx={x - r * 0.35} cy={y - r * 0.25} rx={r * 0.3} ry={r * 0.4} fill={LAND} />
      <ellipse cx={x + r * 0.3} cy={y + r * 0.25} rx={r * 0.35} ry={r * 0.28} fill={LAND} />
      <ellipse cx={x + r * 0.1} cy={y - r * 0.6} rx={r * 0.22} ry={r * 0.12} fill={LAND} />
    </g>
  )
}

function Label({ x, y, children, color = INK, size = 14 }: { x: number; y: number; children: ReactNode; color?: string; size?: number }) {
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight="800" fill={color} style={{ paintOrder: 'stroke', stroke: color === INK ? '#f3efe6' : '#00000055', strokeWidth: 3 }}>
      {children}
    </text>
  )
}

function Arrow({ d, color = INK }: { d: string; color?: string }) {
  const id = `arrow-${color.replace('#', '')}`
  return (
    <g>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 Z" fill={color} />
        </marker>
      </defs>
      <path d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" markerEnd={`url(#${id})`} />
    </g>
  )
}

function Tilt({ north }: { north: 'toward' | 'away' }) {
  const cx = 215
  const cy = 100
  const r = 62
  const angle = north === 'toward' ? -23 : 23
  const rad = (angle * Math.PI) / 180
  const top: [number, number] = [cx + Math.sin(rad) * (r + 18), cy - Math.cos(rad) * (r + 18)]
  const bottom: [number, number] = [cx - Math.sin(rad) * (r + 18), cy + Math.cos(rad) * (r + 18)]
  const northWord = north === 'toward' ? 'Summer' : 'Winter'
  const southWord = north === 'toward' ? 'Winter' : 'Summer'
  return (
    <g>
      <Sun x={40} y={100} r={26} />
      <Globe x={cx} y={cy} r={r} />
      <path d={`M${cx},${cy - r} A${r},${r} 0 0 1 ${cx},${cy + r} Z`} fill={NIGHT} opacity="0.55" />
      <g transform={`rotate(${angle} ${cx} ${cy})`}>
        <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke="#fff" strokeWidth="2" strokeDasharray="5 4" />
      </g>
      <line x1={top[0]} y1={top[1]} x2={bottom[0]} y2={bottom[1]} stroke={INK} strokeWidth="3" />
      <Label x={top[0]} y={top[1] - 6}>N</Label>
      <Label x={bottom[0]} y={bottom[1] + 16}>S</Label>
      <Label x={cx - 28} y={cy - 26} color="#fff">{northWord}</Label>
      <Label x={cx - 24} y={cy + 38} color="#fff">{southWord}</Label>
    </g>
  )
}

function Block({ x, y, w, h, fill = '#a1887f' }: { x: number; y: number; w: number; h: number; fill?: string }) {
  return <rect x={x} y={y} width={w} height={h} rx="6" fill={fill} stroke="#4a2f17" strokeWidth="2" />
}

function EarthDiagram({ scene }: { scene: EarthScene }) {
  return (
    <svg viewBox="0 0 320 200" className="mx-auto h-48 w-auto max-w-full sm:h-56" role="img" aria-label="A diagram of Earth">
      <EarthScenePicture scene={scene} />
    </svg>
  )
}

function EarthScenePicture({ scene }: { scene: EarthScene }) {
  switch (scene) {
    case 'daynight':
      return (
        <g>
          <Sun x={40} y={100} r={26} />
          <Globe x={210} y={100} r={70} />
          <path d="M210,30 A70,70 0 0 1 210,170 Z" fill={NIGHT} opacity="0.7" />
          <Label x={180} y={106} color="#fff">Day</Label>
          <Label x={245} y={106} color="#fff">Night</Label>
          <Arrow d="M160,24 Q210,4 262,24" />
        </g>
      )
    case 'sunrise':
      return (
        <g>
          <rect x="0" y="0" width="320" height="140" fill="#cfe9ff" />
          <path d="M40,135 Q160,-10 280,135" fill="none" stroke={ORANGE} strokeWidth="3" strokeDasharray="6 6" />
          <Sun x={280} y={130} r={20} />
          <rect x="0" y="135" width="320" height="65" fill={LAND} />
          <Label x={30} y={175}>West</Label>
          <Label x={290} y={175}>East</Label>
          <Label x={160} y={175}>🌅 Sunrise in the east</Label>
          <Arrow d="M110,40 Q90,58 76,80" color={ORANGE} />
        </g>
      )
    case 'orbit':
      return (
        <g>
          <ellipse cx="160" cy="100" rx="125" ry="62" fill="none" stroke="#0b3d4a66" strokeWidth="2.5" strokeDasharray="7 6" />
          <Sun x={160} y={100} r={24} />
          <Globe x={285} y={100} r={12} />
          <Arrow d="M250,152 Q205,168 160,165" />
          <Label x={285} y={130}>Earth</Label>
          <Label x={160} y={145}>Sun</Label>
          <Label x={160} y={30}>One trip = one year</Label>
        </g>
      )
    case 'moon':
      return (
        <g>
          <Sun x={22} y={100} r={14} />
          <ellipse cx="190" cy="100" rx="105" ry="58" fill="none" stroke="#0b3d4a66" strokeWidth="2.5" strokeDasharray="7 6" />
          <Globe x={190} y={100} r={30} />
          <circle cx="295" cy="100" r="11" fill="#d9d9d9" stroke="#8a8a8a" strokeWidth="2" />
          <Arrow d="M265,150 Q228,162 190,160" />
          <Label x={295} y={128}>Moon</Label>
          <Label x={190} y={30}>One trip = about a month</Label>
        </g>
      )
    case 'tilt-june':
      return <Tilt north="toward" />
    case 'tilt-december':
      return <Tilt north="away" />
    case 'layers':
      return (
        <g>
          <circle cx="110" cy="100" r="86" fill="#8d6e63" />
          <circle cx="110" cy="100" r="78" fill="#e76f51" />
          <circle cx="110" cy="100" r="44" fill="#f4a261" />
          <circle cx="110" cy="100" r="22" fill={SUN} />
          <line x1="190" y1="52" x2="224" y2="40" stroke={INK} strokeWidth="2" />
          <line x1="165" y1="100" x2="224" y2="100" stroke={INK} strokeWidth="2" />
          <line x1="125" y1="112" x2="224" y2="160" stroke={INK} strokeWidth="2" />
          <Label x={262} y={45}>Crust</Label>
          <Label x={262} y={105}>Mantle</Label>
          <Label x={262} y={165}>Core</Label>
        </g>
      )
    case 'plates-apart':
      return (
        <g>
          <rect x="138" y="96" width="44" height="70" fill="#e76f51" />
          <path d="M160,96 Q150,80 160,70 Q170,80 160,96" fill={ORANGE} />
          <Block x={20} y={96} w={118} h={46} />
          <Block x={182} y={96} w={118} h={46} />
          <Arrow d="M110,70 L40,70" />
          <Arrow d="M210,70 L280,70" />
          <Label x={160} y={190}>Pulling apart</Label>
        </g>
      )
    case 'plates-together':
      return (
        <g>
          <Block x={14} y={100} w={146} h={46} />
          <Block x={160} y={100} w={146} h={46} fill="#bcaaa4" />
          <path d="M112,100 L135,60 L150,82 L165,46 L182,80 L198,64 L214,100 Z" fill="#9c6b3e" stroke="#4a2f17" strokeWidth="2" />
          <Arrow d="M30,70 L95,70" />
          <Arrow d="M290,70 L230,70" />
          <Label x={160} y={190}>Pushing together</Label>
        </g>
      )
    case 'plates-slide':
      return (
        <g>
          <Block x={20} y={40} w={280} h={56} />
          <Block x={20} y={104} w={280} h={56} fill="#bcaaa4" />
          <path d="M20,100 L60,97 L95,103 L140,98 L180,103 L220,97 L260,102 L300,99" fill="none" stroke="#4a2f17" strokeWidth="3" />
          <Arrow d="M230,68 L90,68" />
          <Arrow d="M90,132 L230,132" />
          <Label x={160} y={190}>Sliding past each other</Label>
        </g>
      )
    case 'volcano':
      return (
        <g>
          <rect x="0" y="0" width="320" height="130" fill="#cfe9ff" />
          <rect x="0" y="130" width="320" height="70" fill="#8d6e63" />
          <ellipse cx="160" cy="178" rx="60" ry="16" fill="#e76f51" />
          <rect x="152" y="58" width="16" height="122" fill="#e76f51" />
          <path d="M60,130 L140,52 L180,52 L260,130 Z" fill="#7a5c45" />
          <path d="M140,52 L180,52 L196,96 Q186,88 176,104 Q168,80 160,98 Q150,78 140,96 Z" fill={ORANGE} />
          <circle cx="150" cy="30" r="14" fill="#9aa1a8" />
          <circle cx="170" cy="22" r="17" fill="#b4bac0" />
          <circle cx="190" cy="32" r="12" fill="#9aa1a8" />
          <Label x={252} y={186} color="#fff">Magma</Label>
          <Label x={236} y={86}>Lava</Label>
        </g>
      )
    case 'water-cycle':
      return (
        <g>
          <rect x="0" y="0" width="320" height="200" fill="#e3f1fb" />
          <path d="M0,150 Q60,140 130,152 L130,200 L0,200 Z" fill={SEA} />
          <path d="M130,200 L130,152 L210,90 L260,120 L320,80 L320,200 Z" fill={LAND} />
          <Sun x={36} y={36} r={18} />
          <ellipse cx="200" cy="40" rx="44" ry="18" fill="#fff" stroke="#9aa1a8" strokeWidth="2" />
          <ellipse cx="230" cy="30" rx="28" ry="14" fill="#fff" />
          {[0, 1, 2, 3].map((k) => (
            <line key={k} x1={232 + k * 12} y1={62} x2={226 + k * 12} y2={84} stroke={SEA} strokeWidth="3" strokeLinecap="round" />
          ))}
          <Arrow d="M70,140 Q60,110 80,80" color="#0b3d4a" />
          <Arrow d="M110,58 L150,46" color="#0b3d4a" />
          <Arrow d="M220,140 Q180,160 140,158" color={SEA} />
          <Label x={62} y={72} size={12}>Evaporation</Label>
          <Label x={200} y={45} size={12}>Clouds</Label>
          <Label x={288} y={70} size={12}>Rain</Label>
        </g>
      )
  }
}
