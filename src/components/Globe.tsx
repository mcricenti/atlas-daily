import { useEffect, useRef, useState } from 'react'
import {
  drawGlobe,
  globeMiddle,
  landingZoom,
  type GlobeData,
  type GlobeTarget,
  type GlobeView,
} from '../lib/globe'

const SPIN_MS = 2500
const DIVE_MS = 1300
/** How far around the world the globe starts from its target */
const TURN = 215

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * A globe that turns to a place and stops. When `dive` turns true it flies down
 * and fades into whatever is behind it, then calls `onLanded`. It only draws
 * while it is moving, so it costs nothing once it has stopped.
 */
export function Globe({
  data,
  target,
  dive,
  still,
  onLanded,
}: {
  data: GlobeData
  target: GlobeTarget
  dive: boolean
  /** Reduced motion: no turning or zooming, only a soft fade */
  still: boolean
  onLanded: () => void
}) {
  const boxRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const viewRef = useRef<GlobeView | null>(null)
  const landedRef = useRef(onLanded)
  useEffect(() => {
    landedRef.current = onLanded
  })
  const [arrived, setArrived] = useState(still)

  // Tilt with the place, but never so far that north stops feeling like "up".
  const [lon, rawLat] = target.center
  const lat = Math.min(Math.max(rawLat, -62), 62)

  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!box || !canvas || !ctx) {
      landedRef.current()
      return
    }
    let raf = 0
    let size = { w: 0, h: 0 }

    const render = (view: GlobeView) => {
      viewRef.current = view
      if (!size.w) return
      const ratio = canvas.width / size.w
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      drawGlobe(ctx, size.w, size.h, data, target, view)
    }
    const fit = () => {
      const { width: w, height: h } = box.getBoundingClientRect()
      if (!w || !h) return
      size = { w, h }
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      if (viewRef.current) render(viewRef.current)
    }
    fit()
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    watch?.observe(box)

    const play = (ms: number, frame: (t: number) => void, done: () => void) => {
      let start = 0
      const tick = (now: number) => {
        start ||= now
        const t = Math.min(1, (now - start) / ms)
        frame(t)
        if (t < 1) raf = requestAnimationFrame(tick)
        else done()
      }
      raf = requestAnimationFrame(tick)
    }

    const home: GlobeView = { lon, lat, zoom: 1 }
    if (!dive) {
      canvas.style.opacity = '1'
      if (still) render(home)
      else {
        play(
          SPIN_MS,
          (t) => {
            const k = easeOut(t)
            render({ lon: mix(lon - TURN, lon, k), lat: mix(12, lat, k), zoom: 1 })
          },
          () => setArrived(true),
        )
      }
    } else {
      const from = viewRef.current ?? home
      const to = landingZoom(target, size.w || 1, size.h || 1)
      if (still) render(from)
      play(
        still ? 300 : DIVE_MS,
        (t) => {
          if (!still) {
            const k = easeInOut(t)
            render({
              lon: mix(from.lon, lon, Math.min(1, k * 1.6)),
              lat: mix(from.lat, rawLat, Math.min(1, k * 1.6)),
              zoom: Math.exp(mix(Math.log(from.zoom), Math.log(to), k)),
            })
          }
          canvas.style.opacity = String(still ? 1 - t : 1 - Math.max(0, (t - 0.72) / 0.28))
        },
        () => landedRef.current(),
      )
    }
    return () => {
      cancelAnimationFrame(raf)
      watch?.disconnect()
    }
  }, [data, target, dive, still, lon, lat, rawLat])

  // The target ends up in the middle, a little off when the tilt was held back.
  const tilt = ((rawLat - lat) * Math.PI) / 180
  return (
    <div ref={boxRef} className="absolute inset-0" role="img" aria-label={`A globe turning to ${target.label}`}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {arrived && !dive && (
        <GlobePin tilt={tilt} label={target.label} lit={target.shapes.length === 1} />
      )}
    </div>
  )
}

/** `lit`: the place itself is colored in, so ring it instead of covering it with a dot. */
function GlobePin({ tilt, label, lit }: { tilt: number; label: string; lit: boolean }) {
  const [, midY] = globeMiddle(100, 100)
  const top = midY - Math.sin(tilt) * 41
  return (
    <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ top: `${top}%` }}>
      <span className="tour-ping absolute -inset-6 rounded-full border-4 border-amber" />
      <span className="tour-ping absolute -inset-6 rounded-full border-4 border-amber [animation-delay:0.7s]" />
      <span
        className={`relative block rounded-full ${
          lit ? 'h-9 w-9 border-[3px] border-amber' : 'h-5 w-5 border-[3px] border-white bg-coral shadow-lg'
        }`}
      />
      <span className="absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-3 py-1 text-sm font-extrabold text-ocean-950 shadow-lg sm:text-base">
        {label}
      </span>
    </div>
  )
}
