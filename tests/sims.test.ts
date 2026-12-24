/**
 * Simulations: every one teaches the right thing, and every goal can be reached. Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { geoContains } from 'd3-geo'
import type { Topology } from 'topojson-specification'
import { getFact } from '../src/data/curriculum'
import { TRACK_ITEMS, getTrackItem } from '../src/data/tracks'
import { placeCoords } from '../src/data/tracks/helpers'
import { featureForCard } from '../src/data/tracks/physical'
import { LAB, SIM_FOR_CARD } from '../src/data/tracks/sims'
import { WAKE_VOLCANOES } from '../src/data/tracks/volcanoes'
import { boundsForBox, buildAtlas, cameraFor, countryMatchKey, shapeKeyForFact } from '../src/lib/geoData'
import { globeDataFrom } from '../src/lib/globe'
import {
  EARTH_MILES,
  KILI_FEET,
  SEA_LEVEL,
  TILT,
  YEAR,
  alongCourse,
  arcCourse,
  biomeFor,
  courseMarks,
  dayFromOrbit,
  dayPart,
  followFinger,
  hourLabel,
  hurricaneStep,
  kiliTemp,
  kiliZone,
  layerAt,
  monthOf,
  moonName,
  moonPath,
  newLand,
  orbitAngle,
  pushLand,
  rainShadow,
  reachedAt,
  runWater,
  seasonOf,
  smoothCourse,
  stickSlip,
  sunHeight,
  thunderDelay,
  weatherDay,
} from '../src/lib/sims'
import { trackVoiceLines } from '../src/lib/trackVoiceLines'

const topo = (name: string) =>
  JSON.parse(readFileSync(new URL(`../public/geo/${name}.json`, import.meta.url), 'utf8')) as Topology

test('simulations belong to real teaching cards, with something to do and something learned', () => {
  for (const [id, use] of Object.entries(SIM_FOR_CARD)) {
    assert.ok(getTrackItem(id)?.teach, id)
    assert.ok(use.goal.length > 15 && use.goal.length < 130, `${id}: ${use.goal.length}`)
    assert.ok(use.done.length > 10 && use.done.length < 150, `${id}: ${use.done.length}`)
  }
})

test('every lesson in the hands-on tracks has a simulation, apart from places that are only on a map', () => {
  const without = TRACK_ITEMS.filter(
    (i) => i.teach && !SIM_FOR_CARD[i.id] && !['people', 'landmarks', 'flags-capitals'].includes(i.track),
  ).map((i) => i.id)
  assert.deepEqual(without, ['vq-st-helens', 'vq-vesuvius'])
})

test('the play lab lists each simulation once, and hides the hard ones on the starter path', () => {
  const ids = LAB.flatMap((s) => s.entries.map((e) => e.cardId))
  assert.equal(new Set(ids).size, ids.length)
  for (const id of ids) assert.ok(SIM_FOR_CARD[id], id)
  const kinds = new Set(Object.values(SIM_FOR_CARD).map((u) => u.spec.sim))
  const inLab = new Set(ids.map((id) => SIM_FOR_CARD[id].spec.sim))
  assert.deepEqual([...kinds].filter((k) => !inLab.has(k)), [])
  for (const { entries } of LAB) {
    for (const e of entries) {
      const unit = getTrackItem(e.cardId)!.unitId
      assert.equal(Boolean(e.standardOnly), unit === 'ms-latlong' || unit === 'sp-time-zones', e.cardId)
    }
  }
})

test('nothing new is added to the lines to record in a real voice', () => {
  const lines = new Set(trackVoiceLines())
  for (const use of Object.values(SIM_FOR_CARD)) assert.ok(!lines.has(use.goal) && !lines.has(use.done))
})

test('the sun rises in the east and sets in the west', () => {
  assert.equal(Math.round(sunHeight(0, 0, 0, 0)), 90)
  assert.equal(Math.round(sunHeight(180, 0, 0, 0)), -90)
  // The sun is to the east of the place in the morning.
  assert.equal(dayPart(-90, 38, 0, 0), 'sunrise')
  assert.equal(dayPart(90, 38, 0, 0), 'sunset')
  assert.equal(dayPart(0, 38, 0, 0), 'day')
  assert.equal(dayPart(180, 38, 0, 0), 'night')
})

test('near the North Pole the sun never sets in June and never rises in December', () => {
  for (let sun = -180; sun < 180; sun += 5) {
    assert.equal(dayPart(15.6, 78.2, sun, TILT), 'day')
    assert.equal(dayPart(15.6, 78.2, sun, -TILT), 'night')
  }
})

test('seasons are opposite, and the north leans toward the sun in June', () => {
  assert.equal(monthOf(0), 0)
  assert.equal(monthOf(364), 11)
  const july = 190
  assert.equal(seasonOf(july, 'north'), 'Summer')
  assert.equal(seasonOf(july, 'south'), 'Winter')
  assert.equal(seasonOf(5, 'north'), 'Winter')
  assert.equal(seasonOf(5, 'south'), 'Summer')
  assert.equal(seasonOf(100, 'north'), 'Spring')
  assert.equal(seasonOf(290, 'north'), 'Fall')
  // The axis leans right, so Earth is left of the sun in June and right of it in December.
  assert.ok(Math.cos(orbitAngle(172)) < -0.99)
  assert.ok(Math.cos(orbitAngle(355)) > 0.99)
  for (const d of [0, 50, 172, 300, 364]) assert.ok(Math.abs(dayFromOrbit(orbitAngle(d)) - d) < 1e-6 * YEAR)
})

test('the moon is new next to the sun, full across from it, and its lit shape is right', () => {
  assert.equal(moonName(0), 'New moon')
  assert.equal(moonName(45), 'Crescent moon')
  assert.equal(moonName(90), 'Half moon')
  assert.equal(moonName(135), 'Almost full')
  assert.equal(moonName(180), 'Full moon')
  assert.equal(moonName(-90), 'Half moon')
  // Lit area grows from new to full: check the ellipse's side (sweep flag) flips at the half moon.
  assert.match(moonPath(45, 10), /0 0 1 0,10 A7\.07,10 0 0 0 /)
  assert.match(moonPath(135, 10), /0 0 1 0,10 A7\.07,10 0 0 1 /)
  assert.match(moonPath(225, 10), /0 0 0 0,10 A7\.07,10 0 0 0 /)
  assert.match(moonPath(315, 10), /0 0 0 0,10 A7\.07,10 0 0 1 /)
})

test('clocks and weather days read right', () => {
  assert.equal(hourLabel(12), '12 noon')
  assert.equal(hourLabel(24), '12 midnight')
  assert.equal(hourLabel(-3), '9 PM')
  let wet = 0
  for (let i = 0; i < 1000; i++) if (weatherDay('desert', i / 1000).icon === '🌧️') wet++
  assert.ok(wet < 40, 'deserts are dry')
  assert.equal(thunderDelay(1), 5)
})

test('Kilimanjaro starts warm and ends below freezing, in the snow', () => {
  assert.ok(kiliTemp(0) > 75)
  assert.ok(kiliTemp(KILI_FEET) < 32)
  assert.match(kiliZone(KILI_FEET).name, /snow/)
  assert.match(kiliZone(7000).name, /forest/)
})

test('hurricanes grow over warm water and fade over land and cool water', () => {
  assert.ok(hurricaneStep(2, 'warm', 1) > 2)
  assert.ok(hurricaneStep(2, 'cool', 1) < 2)
  assert.ok(hurricaneStep(2, 'land', 1) < hurricaneStep(2, 'cool', 1))
  assert.equal(hurricaneStep(5, 'warm', 9), 5)
  assert.equal(hurricaneStep(0, 'land', 9), 0)
})

test('inside Earth: a thin crust, a thick mantle, then the core', () => {
  assert.equal(layerAt(5), 'Crust')
  assert.equal(layerAt(900), 'Mantle')
  assert.equal(layerAt(EARTH_MILES), 'Core')
})

test('stuck plates build up strain, then slip all at once', () => {
  let strain = 0
  let slips = 0
  for (let i = 0; i < 50; i++) {
    const r = stickSlip(strain, 1)
    strain = r.strain
    if (r.slip) {
      slips++
      assert.ok(r.slip >= 40)
    }
  }
  assert.equal(slips, 1)
})

test('every biome can be made, in the right kind of climate', () => {
  const made = new Set<string>()
  for (let h = 0; h <= 100; h += 2) for (let r = 0; r <= 100; r += 2) made.add(biomeFor(h / 100, r / 100))
  assert.deepEqual([...made].sort(), ['desert', 'forest', 'grassland', 'polar', 'rainforest', 'taiga', 'tundra'])
  assert.equal(biomeFor(1, 1), 'rainforest')
  assert.equal(biomeFor(1, 0), 'desert')
  assert.equal(biomeFor(0.4, 0.1), 'desert', 'cold deserts too')
  assert.equal(biomeFor(0.42, 0.8), 'taiga')
  assert.equal(biomeFor(0.05, 0.5), 'polar')
})

test('tall mountains take the rain and leave a desert behind', () => {
  assert.equal(rainShadow(0).behind, 1)
  assert.equal(rainShadow(1).behind, 0)
  assert.ok(rainShadow(1).front > rainShadow(0).front)
})

test('water always runs to the sea, never uphill, and hollows become lakes', () => {
  const land = newLand(48, 30)
  const check = () => {
    const w = runWater(land)
    for (let i = 0; i < land.height.length; i++) {
      let at = i
      let steps = 0
      while (w.to[at] >= 0) {
        // Downhill, or across the top of a lake.
        assert.ok(
          land.height[w.to[at]] + w.lake[w.to[at]] <= land.height[at] + w.lake[at] + 0.01,
          'water ran uphill',
        )
        at = w.to[at]
        assert.ok(++steps < 2000, 'water went in circles')
      }
      assert.ok(land.height[at] <= SEA_LEVEL || at >= 48 * 29)
    }
    return w
  }
  check()
  for (let i = 0; i < 25; i++) pushLand(land, 20, 12, 0.045)
  assert.ok(Math.max(...land.height) > 0.78, 'a mountain can be built')
  check()
  for (let i = 0; i < 6; i++) pushLand(land, 36, 8, -0.045)
  assert.ok(Math.max(...check().lake) > 0.05, 'a hole fills up')
})

test('a boat can be dragged along every river, and reaches every country it flows through', () => {
  const globe = globeDataFrom(topo('countries-110m'), topo('states-10m'))
  for (const [id, use] of Object.entries(SIM_FOR_CARD)) {
    if (use.spec.sim !== 'ride') continue
    const f = featureForCard(id)!
    assert.ok(f.line && f.line.length > 3, id)
    const us = f.key === 'mississippi' || f.key === 'appalachians'
    const ids = us ? f.states! : f.countries
    const reached = reachedAt(
      f.line!,
      ids.map((c) => {
        const fact = getFact(c)!
        const shape = us
          ? globe.states!.features.find((x) => x.properties?.name === fact.name)
          : globe.countries.find((x) => countryMatchKey(x.properties?.name ?? '') === shapeKeyForFact(fact))
        return { id: c, shape: shape as never, at: placeCoords(c) }
      }),
    )
    assert.equal(reached.length, ids.length)
    assert.ok(reached.every((r) => r.t >= 0 && r.t <= 1), id)
    // Following a finger a little at a time gets to the end.
    const c = smoothCourse(f.line!)
    const marks = courseMarks(c)
    let t = 0
    for (let k = 0; k <= 100; k++) t = followFinger(c, marks, t, alongCourse(c, marks, k / 100))
    assert.ok(t > 0.975, `${id} stops at ${t}`)
  }
  const order = (id: string) => {
    const f = featureForCard(id)!
    return reachedAt(
      f.line!,
      f.countries.map((c) => ({
        id: c,
        shape: globe.countries.find((x) => countryMatchKey(x.properties?.name ?? '') === shapeKeyForFact(getFact(c)!)) as never,
      })),
    ).map((r) => r.id)
  }
  assert.deepEqual(order('pg-nile'), ['af-uganda', 'af-south-sudan', 'af-sudan', 'af-egypt'])
  assert.deepEqual(order('pg-amazon').slice(0, 1), ['sa-peru'])
  assert.equal(order('pg-danube')[0], 'eu-germany')
  assert.equal(order('pg-ganges').at(-1), 'as-bangladesh')
})

test('every trip stays inside its map and ends where it should', () => {
  const world = topo('countries-50m')
  for (const [id, use] of Object.entries(SIM_FOR_CARD)) {
    if (use.spec.sim !== 'trip') continue
    const atlas = buildAtlas(world, 'world', use.spec.center ?? 0)
    const cam = cameraFor(boundsForBox(atlas, use.spec.box)!, 0.03)
    const pts = use.spec.stops.map((s) => atlas.project(s.at[0], s.at[1])!)
    for (let i = 1; i < pts.length; i++) {
      for (const [x, y] of arcCourse(pts[i - 1], pts[i])) {
        assert.ok(x > cam.x && x < cam.x + cam.w && y > cam.y && y < cam.y + cam.h, `${id} leaves the map`)
      }
    }
  }
})

test('the sleeping volcanoes: about three in four are on the Ring of Fire, and none are too close to tap', () => {
  assert.equal(WAKE_VOLCANOES.filter((v) => v.ring).length / WAKE_VOLCANOES.length, 0.75)
  const atlas = buildAtlas(topo('countries-50m'), 'world', -160)
  const pts = WAKE_VOLCANOES.map((v) => atlas.project(v.at[0], v.at[1])!)
  pts.forEach((a, i) =>
    pts.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 30, `${WAKE_VOLCANOES[i].name}`)),
  )
})

test('the hurricane starts over warm sea, with land to drag it to', () => {
  const land = globeDataFrom(topo('countries-110m')).land
  assert.ok(!geoContains(land as never, [-34, 13]))
  assert.ok(geoContains(land as never, [-85, 33]))
})
