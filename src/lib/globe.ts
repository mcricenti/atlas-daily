/**
 * The turning globe that opens a lesson: the light world map it is drawn from,
 * where it should stop, and how to draw one frame of it on a canvas.
 */
import { feature, mesh } from 'topojson-client'
import { geoCentroid, geoDistance, geoOrthographic, geoPath, type GeoPermissibleObjects } from 'd3-geo'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { Feature, Geometry, MultiLineString, Polygon } from 'geojson'
import type { GeoFact } from '../data/curriculum'
import { CONTINENT_OF, RUSSIA_SPLIT_LON, WORLD_PLACES } from '../data/geo/worldCoords'
import {
  MAP_OBJECT,
  countryMatchKey,
  loadTopo,
  mapKindFor,
  shapeForFact,
  shapeKeyForFact,
  type Atlas,
  type Camera,
  type MapKind,
} from './geoData'

type Country = Feature<Geometry, { name?: string }>

export type GlobeData = {
  land: GeoPermissibleObjects
  borders: MultiLineString
  countries: Country[]
  /** Only loaded for lessons about the U.S. states or Canada's provinces */
  states?: { borders: MultiLineString; features: Country[] }
}

export type GlobeTarget = {
  /** [longitude, latitude] the globe turns to */
  center: [number, number]
  /** Where it flies down to, when the flat map behind it isn't centered on the place */
  land?: [number, number]
  /** How far to zoom before the flat map takes over: degrees from the middle to the side */
  reach: number
  shapes: GeoPermissibleObjects[]
  /** Part of a country that sits in two continents (Russia) */
  clipped?: { shape: GeoPermissibleObjects; to: Polygon }
  line?: [number, number][]
  lineColor?: string
  states: boolean
  label: string
  /** The place is colored in on the globe, so it can be ringed instead of dotted */
  lit: boolean
}

const BASE = import.meta.env?.BASE_URL ?? '/'

// ── Map data ─────────────────────────────────────────────────────

let worldPromise: Promise<GlobeData> | null = null
const partsPromise: Partial<Record<MapKind, Promise<GlobeData>>> = {}

/** Every nth point, keeping both ends: plenty for lines this small. */
function thin(lines: MultiLineString, n: number): MultiLineString {
  return {
    type: 'MultiLineString',
    coordinates: lines.coordinates.map((l) => l.filter((_, i) => i % n === 0 || i === l.length - 1)),
  }
}

/** `parts`: the states or provinces map, for lessons about one of them. */
export function globeDataFrom(world: Topology, parts?: Topology): GlobeData {
  const countries = world.objects.countries as GeometryCollection<{ name?: string }>
  const data: GlobeData = {
    land: feature(world, world.objects.land) as GeoPermissibleObjects,
    borders: mesh(world, countries as never, (a, b) => a !== b),
    countries: feature(world, countries).features as Country[],
  }
  if (parts) {
    const name = MAP_OBJECT.canada in parts.objects ? MAP_OBJECT.canada : MAP_OBJECT.us
    const states = parts.objects[name] as GeometryCollection<{ name?: string }>
    data.states = {
      borders: thin(mesh(parts, states as never, (a, b) => a !== b), 3),
      features: feature(parts, states).features as Country[],
    }
  }
  return data
}

function loadWorld(): Promise<Topology> {
  return fetch(`${BASE}geo/countries-110m.json`).then((r) => {
    if (!r.ok) throw new Error('globe map fetch failed')
    return r.json() as Promise<Topology>
  })
}

export function loadGlobe(kind: MapKind): Promise<GlobeData> {
  if (kind !== 'world') {
    const made = (partsPromise[kind] ??= Promise.all([loadWorld(), loadTopo(kind)]).then(([w, parts]) =>
      globeDataFrom(w, parts),
    ))
    made.catch(() => delete partsPromise[kind])
    return made
  }
  worldPromise ??= loadWorld().then((w) => globeDataFrom(w))
  worldPromise.catch(() => (worldPromise = null))
  return worldPromise
}

// ── Where to stop ────────────────────────────────────────────────

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi)
const DEG = 180 / Math.PI

/** A box on the globe with enough points along its sides to follow the parallels. */
function geoBox(west: number, east: number, south: number, north: number): Polygon {
  const ring: [number, number][] = []
  for (let x = west; x < east; x += 5) ring.push([x, north])
  ring.push([east, north])
  for (let x = east; x > west; x -= 5) ring.push([x, south])
  ring.push([west, south], [west, north])
  return { type: 'Polygon', coordinates: [ring] }
}

function countryShape(data: GlobeData, key: string) {
  return data.countries.find((c) => countryMatchKey(c.properties?.name ?? '') === key)
}

/** How many degrees the flat map's camera shows from its middle to its side. */
export function reachOf(atlas: Atlas, camera: Camera): number {
  const y = camera.y + camera.h / 2
  const mid = atlas.invert(camera.x + camera.w / 2, y)
  const side = atlas.invert(camera.x + camera.w * 0.98, y)
  if (!mid || !side) return 30
  const d = geoDistance(mid, side) * DEG
  return Number.isFinite(d) ? clamp(d, 3, 62) : 30
}

/** Everything on the globe that belongs to this place. */
function shapesFor(fact: GeoFact, data: GlobeData): Pick<GlobeTarget, 'shapes' | 'clipped'> {
  const shapes: GeoPermissibleObjects[] = []
  let clipped: GlobeTarget['clipped']
  if (mapKindFor(fact) !== 'world') {
    const state = data.states?.features.find((f) => f.properties?.name === fact.name)
    if (state) shapes.push(state)
  } else if (fact.kind === 'country') {
    const key = shapeKeyForFact(fact)
    const c = key ? countryShape(data, key) : undefined
    if (c) shapes.push(c)
  } else if (fact.kind === 'continent') {
    for (const c of data.countries) {
      const name = c.properties?.name ?? ''
      if (name !== 'Russia' && CONTINENT_OF[name] === fact.name) shapes.push(c)
    }
    const russia = countryShape(data, 'russia')
    if (russia && fact.name === 'Europe') clipped = { shape: russia, to: geoBox(15, RUSSIA_SPLIT_LON, 38, 84) }
    if (russia && fact.name === 'Asia') clipped = { shape: russia, to: geoBox(RUSSIA_SPLIT_LON, 195, 38, 84) }
  }
  return { shapes, clipped }
}

export function globeTargetFor(fact: GeoFact, atlas: Atlas, data: GlobeData, region: Camera): GlobeTarget {
  const place = WORLD_PLACES[fact.id]
  const states = mapKindFor(fact) !== 'world'
  const { shapes, clipped } = shapesFor(fact, data)

  // Aim at the middle of the shape on the flat map, so both maps agree on where it is.
  let center: [number, number] | null = null
  const flat = shapeForFact(atlas, fact)
  if (flat) center = atlas.invert(flat.cx, flat.cy)
  if (!center && states && shapes[0]) center = geoCentroid(shapes[0] as never)
  center ??= place?.at ?? [0, 20]

  // Canada is so wide that its outer provinces never sit in the middle of the flat map.
  const middle = atlas.kind === 'canada' ? atlas.invert(region.x + region.w / 2, region.y + region.h / 2) : null

  return {
    center,
    ...(middle ? { land: middle } : {}),
    reach: reachOf(atlas, region),
    shapes,
    clipped,
    line: place?.line,
    lineColor: fact.id === 'lm-great-wall' ? '#b0703a' : fact.kind === 'landmark' ? '#ff8fb1' : '#4fb4f5',
    states,
    label: fact.name,
    lit: shapes.length === 1,
  }
}

/** A single spot, like a landmark, inside a country or a U.S. state. */
export function spotTargetFor(
  spot: { at: [number, number]; label: string; inside?: GeoFact },
  atlas: Atlas,
  data: GlobeData,
  region: Camera,
): GlobeTarget {
  return {
    center: spot.at,
    reach: reachOf(atlas, region),
    ...(spot.inside ? shapesFor(spot.inside, data) : { shapes: [] }),
    states: spot.inside ? mapKindFor(spot.inside) !== 'world' : false,
    label: spot.label,
    lit: false,
  }
}

// ── Drawing ──────────────────────────────────────────────────────

export type GlobeView = {
  lon: number
  lat: number
  /** 1 = the whole globe; bigger = closer */
  zoom: number
}

const LAND = '#efe3cc'
const LAND_EDGE = 'rgba(148, 126, 91, 0.75)'
const TARGET = '#e07a5f'

const STARS = Array.from({ length: 90 }, (_, i) => {
  // Fixed "random" spots, so the sky doesn't flicker from frame to frame.
  const r = (n: number) => {
    const x = Math.sin((i + 1) * n) * 43758.5453
    return x - Math.floor(x)
  }
  return { x: r(12.9898), y: r(78.233), s: 0.6 + r(39.425) * 1.1, a: 0.35 + r(93.989) * 0.6 }
})

export const globeRadius = (w: number, h: number) => Math.min(w, h) * 0.41
export const globeMiddle = (w: number, h: number): [number, number] => [w / 2, h * 0.535]

/** Zoom at which `reach` degrees fill half the frame's width. */
export function landingZoom(target: GlobeTarget, w: number, h: number) {
  return Math.max(1, w / 2 / Math.sin(target.reach / DEG) / globeRadius(w, h))
}

export function drawGlobe(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: GlobeData,
  target: GlobeTarget,
  view: GlobeView,
) {
  const base = globeRadius(w, h)
  const R = base * view.zoom
  const [cx, homeY] = globeMiddle(w, h)
  // Drift to the middle of the frame while flying in.
  const cy = homeY + (h / 2 - homeY) * Math.min(1, (view.zoom - 1) / 1.5)

  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#04131f')
  sky.addColorStop(1, '#0a2f45')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#ffffff'
  for (const s of STARS) {
    ctx.globalAlpha = s.a
    ctx.fillRect(s.x * w, s.y * h, s.s, s.s)
  }
  ctx.globalAlpha = 1

  // Air around the globe
  const air = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.14)
  air.addColorStop(0, 'rgba(140, 214, 240, 0.6)')
  air.addColorStop(0.35, 'rgba(110, 190, 225, 0.22)')
  air.addColorStop(1, 'rgba(110, 190, 225, 0)')
  ctx.fillStyle = air
  ctx.beginPath()
  ctx.arc(cx, cy, R * 1.14, 0, Math.PI * 2)
  ctx.fill()

  const projection = geoOrthographic()
    .scale(R)
    .translate([cx, cy])
    .rotate([-view.lon, -view.lat])
    .clipAngle(90)
    .clipExtent([
      [-8, -8],
      [w + 8, h + 8],
    ])
    .precision(0.7)
  const path = geoPath(projection, ctx)
  const draw = (o: GeoPermissibleObjects) => {
    ctx.beginPath()
    path(o)
  }

  const sea = ctx.createRadialGradient(cx - base * 0.3, cy - base * 0.35, base * 0.1, cx, cy, R)
  sea.addColorStop(0, '#2b9bab')
  sea.addColorStop(1, '#0f4f61')
  ctx.fillStyle = sea
  ctx.beginPath()
  ctx.arc(cx, cy, R, 0, Math.PI * 2)
  ctx.fill()

  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  draw(data.land)
  ctx.fillStyle = LAND
  ctx.fill()
  ctx.strokeStyle = LAND_EDGE
  ctx.lineWidth = 0.8
  ctx.stroke()
  draw(data.borders)
  ctx.lineWidth = 0.6
  ctx.stroke()
  if (target.states && data.states) {
    draw(data.states.borders)
    ctx.stroke()
  }

  ctx.fillStyle = TARGET
  ctx.strokeStyle = '#fff8ee'
  ctx.lineWidth = target.shapes.length > 1 ? 0.7 : 1.6
  for (const s of target.shapes) {
    draw(s)
    ctx.fill()
    ctx.stroke()
  }
  if (target.clipped) {
    ctx.save()
    draw(target.clipped.to)
    ctx.clip()
    draw(target.clipped.shape)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  if (target.line) {
    draw({ type: 'LineString', coordinates: target.line })
    ctx.strokeStyle = 'rgba(6, 38, 47, 0.35)'
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.strokeStyle = target.lineColor ?? '#4fb4f5'
    ctx.lineWidth = 3.2
    ctx.stroke()
  }

  // Light from the upper left, shadow toward the lower right
  if (view.zoom < 3) {
    ctx.globalAlpha = clamp(1 - (view.zoom - 1) / 2, 0, 1)
    const shade = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.2, cx, cy, R)
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.16)')
    shade.addColorStop(0.45, 'rgba(255, 255, 255, 0)')
    shade.addColorStop(1, 'rgba(3, 22, 34, 0.5)')
    ctx.fillStyle = shade
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
}
