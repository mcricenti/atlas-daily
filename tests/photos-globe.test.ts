import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { geoContains, geoDistance } from 'd3-geo'
import type { Topology } from 'topojson-specification'
import { FACTS } from '../src/data/curriculum'
import { PLACE_PHOTOS } from '../src/data/placePhotos'
import { TRACK_ITEMS } from '../src/data/tracks'
import { FULL_CAMERA, buildAtlas, cameraFor, centerLonFor, mapKindFor, shapeForFact, type MapKind } from '../src/lib/geoData'
import { drawGlobe, globeDataFrom, globeTargetFor, landingZoom } from '../src/lib/globe'
import { photoFor } from '../src/lib/placePhoto'
import { PHOTO_SCENE_AT, buildTour, narrationLines, tourContextFor } from '../src/lib/tour'

const topo = (name: string) =>
  JSON.parse(readFileSync(new URL(`../public/geo/${name}.json`, import.meta.url), 'utf8')) as Topology

const world50 = topo('countries-50m')
const maps: Record<MapKind, Topology> = { us: topo('states-10m'), canada: topo('canada-provinces'), world: world50 }
const world110 = topo('countries-110m')
const globes = {
  us: globeDataFrom(world110, maps.us),
  canada: globeDataFrom(world110, maps.canada),
  world: globeDataFrom(world110),
}
const globeFor = (f: (typeof FACTS)[number]) => globes[mapKindFor(f)]

const atlasFor = (f: (typeof FACTS)[number]) =>
  buildAtlas(maps[mapKindFor(f)], mapKindFor(f), centerLonFor(f))

test('every place and every landmark has a photo, and no photo is left over', () => {
  const landmarks = TRACK_ITEMS.filter((i) => i.track === 'landmarks').map((i) => i.id)
  const want = [...FACTS.map((f) => f.id), ...landmarks].sort()
  assert.deepEqual(Object.keys(PLACE_PHOTOS).sort(), want)
})

test('photo addresses match what Wikimedia expects', () => {
  for (const [id, [file, hash, w, h]] of Object.entries(PLACE_PHOTOS)) {
    assert.ok(!file.includes(' '), `${id}: file names use underscores`)
    assert.match(file, /\.(jpe?g|png)$/i, `${id}: a photo, not a drawing`)
    assert.equal(hash, createHash('md5').update(file).digest('hex').slice(0, 2), id)
    assert.ok(w > 300 && h > 300, `${id}: big enough to look good`)
    const p = photoFor(id)!
    assert.match(p.src, /^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\//)
    assert.equal(new URL(p.src).search, '')
    if (p.src.includes('/thumb/')) assert.ok(w > (p.tall ? 500 : 960), `${id}: never asks for a bigger copy`)
  }
})

test('every photo is credited, free to use, and has a short caption', () => {
  for (const [id, row] of Object.entries(PLACE_PHOTOS)) {
    const [, , , , author, license, caption] = row
    assert.ok(author.trim(), id)
    assert.match(license, /^(CC0|CC BY(-SA)? \d\.\d( [a-z]{2})?|Public domain|FAL|GFDL( \d\.\d)?|KOGL Type 1)$/, id)
    assert.match(caption, /^[A-Z].*[.!]$/, id)
    assert.ok(caption.split(' ').length <= 17, `${id}: "${caption}" is too long to read quickly`)
  }
})

test('a tour shows the photo right after landing, and works without one', () => {
  for (const f of FACTS) {
    const ctx = tourContextFor(atlasFor(f), f)
    const plain = buildTour(f, ctx)
    const withPhoto = buildTour(f, { ...ctx, photoCaption: photoFor(f.id)!.caption })
    assert.ok(plain.every((s) => !s.showPhoto), f.id)
    assert.equal(withPhoto.length, plain.length + 1)
    assert.equal(withPhoto[PHOTO_SCENE_AT].id, 'photo', f.id)
    assert.deepEqual(withPhoto.filter((s) => s.id !== 'photo'), plain)
    // The list of lines to record in a real voice doesn't change.
    assert.equal(narrationLines(f, ctx).length, plain.length)
  }
})

test('the globe stops on the right spot for every place', () => {
  for (const f of FACTS) {
    const atlas = atlasFor(f)
    const shape = shapeForFact(atlas, f)
    const region = shape ? cameraFor(shape.bounds, 0.75, 150) : FULL_CAMERA
    const t = globeTargetFor(f, atlas, globeFor(f), region)
    assert.ok(t.center.every(Number.isFinite), f.id)
    assert.ok(Math.abs(t.center[1]) <= 90, f.id)
    assert.ok(t.reach >= 3 && t.reach <= 62, f.id)
    const zoom = landingZoom(t, 960, 600)
    assert.ok(zoom >= 1 && zoom < 60, `${f.id}: ${zoom}`)
    if (f.kind === 'state' || f.kind === 'province' || f.kind === 'continent') assert.ok(t.shapes.length > 0, `${f.id} lights up`)
    if (f.kind === 'country' && t.shapes.length) {
      // Lit country and stopping point agree (coarse outlines, so near is enough).
      const near =
        geoContains(t.shapes[0] as never, t.center) ||
        [0.5, 1, 2, 5, 9].some((d) =>
          [0, 45, 90, 135, 180, 225, 270, 315].some((a) =>
            geoContains(t.shapes[0] as never, [
              t.center[0] + d * Math.cos((a * Math.PI) / 180),
              t.center[1] + d * Math.sin((a * Math.PI) / 180),
            ]),
          ),
        )
      assert.ok(near, `${f.id}: the globe stops away from the country`)
    }
  }
})

test('famous places are where they should be on the globe', () => {
  const near = (id: string, at: [number, number], deg: number) => {
    const f = FACTS.find((x) => x.id === id)!
    const atlas = atlasFor(f)
    const t = globeTargetFor(f, atlas, globeFor(f), FULL_CAMERA)
    assert.ok((geoDistance(t.center, at) * 180) / Math.PI < deg, `${id}: ${t.center}`)
  }
  near('us-me', [-69, 45], 3)
  near('us-hi', [-157, 20.5], 5)
  near('us-ak', [-153, 64], 6)
  near('ca-ab', [-115, 54.5], 4)
  near('ca-pe', [-63.2, 46.4], 2)
  near('eu-france', [2.5, 46.5], 3)
  near('wr-fiji', [178, -17.8], 4)
  near('wr-new-zealand', [172, -42], 6)
  near('af-kenya', [38, 0.5], 3)
})

test('one frame of the globe draws for every place without breaking', () => {
  const noop = () => undefined
  const gradient = { addColorStop: noop }
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (o, k) => (k in o ? o[k as string] : String(k).startsWith('create') ? () => gradient : noop),
    set: (o, k, v) => {
      o[k as string] = v
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  for (const f of FACTS) {
    const t = globeTargetFor(f, atlasFor(f), globeFor(f), FULL_CAMERA)
    drawGlobe(ctx, 960, 600, globeFor(f), t, { lon: t.center[0], lat: t.center[1], zoom: 1 })
    drawGlobe(ctx, 960, 600, globeFor(f), t, { lon: t.center[0], lat: t.center[1], zoom: 6 })
  }
})
