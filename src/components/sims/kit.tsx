/** Shared parts of the simulations: dragging, sliders, the frame loop and the map underneath. */
import { memo, useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import type { Explorer } from '../../lib/storage'
import { cameraToViewBox, type Atlas, type Camera } from '../../lib/geoData'
import { COLORS } from '../games/gameKit'

export type SimProps = {
  explorer: Explorer | null
  /** Call when the child has done what was asked (once is enough) */
  onWin: () => void
  /** Say a word aloud, when this child has read-aloud on */
  say: (text: string) => void
  /** Reduced motion: no shaking or flashing */
  still: boolean
}

export const INK = '#06262f'
export const CORAL = '#e07a5f'
export const ORANGE = '#f4a261'
export const SUN = '#ffd166'
export const SEA = '#3a86ff'
export const LAND = '#52b788'
export const ROCK = '#8d6e63'
export const MAGMA = '#e8512f'

/** Runs `step` every frame while `on` is true, with the seconds since the last one. */
export function useFrames(on: boolean, step: (dt: number) => void) {
  const ref = useRef(step)
  useEffect(() => {
    ref.current = step
  })
  useEffect(() => {
    if (!on) return
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      // After a pause (another tab, a slow frame) carry on gently instead of jumping.
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0
      last = now
      if (dt) ref.current(dt)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [on])
}

/** Set once, true from then on; calls `then` the first time. */
export function useOnce(then: () => void): [boolean, () => void] {
  const [hit, setHit] = useState(false)
  const ref = useRef(false)
  const fire = useCallback(() => {
    if (ref.current) return
    ref.current = true
    setHit(true)
    then()
  }, [then])
  return [hit, fire]
}

type Phase = 'start' | 'move' | 'end'

/** Finger or mouse dragging inside a drawing, in the drawing's own units. */
export function useDrag<T extends SVGSVGElement | HTMLCanvasElement>(
  onDrag: (p: [number, number], phase: Phase, step: [number, number]) => void,
): { ref: RefObject<T | null>; on: Record<string, (e: PointerEvent<T>) => void> } {
  const ref = useRef<T | null>(null)
  const last = useRef<[number, number] | null>(null)
  const at = (e: PointerEvent<T>): [number, number] => {
    const el = ref.current!
    if (el instanceof SVGSVGElement) {
      const m = el.getScreenCTM()
      if (!m) return [0, 0]
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
      return [p.x, p.y]
    }
    const r = el.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const send = (e: PointerEvent<T>, phase: Phase) => {
    const p = at(e)
    const from = last.current ?? p
    last.current = phase === 'end' ? null : p
    onDrag(p, phase, [p[0] - from[0], p[1] - from[1]])
  }
  return {
    ref,
    on: {
      onPointerDown: (e) => {
        if (last.current || !e.isPrimary) return
        // Capture keeps the drag going when the finger slides off the picture.
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          /* already lifted */
        }
        send(e, 'start')
      },
      onPointerMove: (e) => last.current && e.isPrimary && send(e, 'move'),
      onPointerUp: (e) => last.current && e.isPrimary && send(e, 'end'),
      onPointerCancel: (e) => last.current && e.isPrimary && send(e, 'end'),
    },
  }
}

/** The page must not scroll while a finger drags inside the picture. */
export const NO_SCROLL = { touchAction: 'none', WebkitUserSelect: 'none', userSelect: 'none' } as const

export function Stage({ children, className = '' }: { children: ReactNode; className?: string }) {
  const back = className.includes('bg-') ? '' : 'bg-[#eaf4f4]'
  return <div className={`relative overflow-hidden rounded-2xl ${back} ${className}`}>{children}</div>
}

/** A fat slider with a picture at each end, easy for small fingers. */
export function Slide({
  label,
  value,
  onChange,
  from,
  to,
  max = 100,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  from: ReactNode
  to: ReactNode
  max?: number
}) {
  return (
    <label className="mt-3 flex items-center gap-3 rounded-2xl bg-sand-100 px-4 py-2 text-3xl">
      <span aria-hidden>{from}</span>
      <input
        type="range"
        min={0}
        max={max}
        step={max / 200}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="sim-slider flex-1"
      />
      <span aria-hidden>{to}</span>
    </label>
  )
}

export function Btn({
  children,
  onClick,
  on = false,
  disabled = false,
  main = false,
  className = '',
}: {
  children: ReactNode
  onClick: () => void
  on?: boolean
  disabled?: boolean
  main?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on || undefined}
      className={`min-h-12 rounded-2xl px-4 py-2.5 text-base font-extrabold shadow-sm transition disabled:opacity-40 ${
        main ? 'bg-coral text-white' : on ? 'bg-ocean-900 text-sand-100' : 'bg-sand-100 text-ocean-900'
      } ${className}`}
    >
      {children}
    </button>
  )
}

/** A button that works while it is held down (finger, mouse, or the space bar). */
export function HoldBtn({ children, onHold, disabled }: { children: ReactNode; onHold: (down: boolean) => void; disabled?: boolean }) {
  const up = () => onHold(false)
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        onHold(true)
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && onHold(true)}
      onKeyUp={up}
      onBlur={up}
      onContextMenu={(e) => e.preventDefault()}
      style={NO_SCROLL}
      className="min-h-14 w-full rounded-2xl bg-coral px-5 py-3 text-lg font-extrabold text-white shadow-md active:scale-[0.98] disabled:opacity-40"
    >
      {children}
    </button>
  )
}

/** One line on what is happening right now. */
export function Now({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 min-h-7 text-center text-lg font-extrabold leading-snug text-ocean-950" aria-live="polite">
      {children}
    </p>
  )
}

export function Txt({
  x,
  y,
  children,
  size = 14,
  color = INK,
  halo = '#ffffffcc',
  anchor = 'middle',
}: {
  x: number
  y: number
  children: ReactNode
  size?: number
  color?: string
  halo?: string
  anchor?: 'start' | 'middle' | 'end'
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={size}
      fontWeight="800"
      fill={color}
      style={{ paintOrder: 'stroke', stroke: halo, strokeWidth: size / 4.5, strokeLinejoin: 'round' }}
    >
      {children}
    </text>
  )
}

/** A picture (emoji) centred on a spot. */
export function Pic({ x, y, size, children, spin = 0, flip = false }: { x: number; y: number; size: number; children: ReactNode; spin?: number; flip?: boolean }) {
  return (
    <text
      transform={`translate(${x} ${y}) rotate(${spin})${flip ? ' scale(-1 1)' : ''}`}
      fontSize={size}
      textAnchor="middle"
      dominantBaseline="central"
      style={{ pointerEvents: 'none' }}
    >
      {children}
    </text>
  )
}

export function SunPic({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      {Array.from({ length: 12 }, (_, k) => {
        const t = (k * Math.PI) / 6
        return (
          <line
            key={k}
            x1={x + Math.cos(t) * r * 1.18}
            y1={y + Math.sin(t) * r * 1.18}
            x2={x + Math.cos(t) * r * 1.45}
            y2={y + Math.sin(t) * r * 1.45}
            stroke={ORANGE}
            strokeWidth={r * 0.13}
            strokeLinecap="round"
          />
        )
      })}
      <circle cx={x} cy={y} r={r} fill={SUN} stroke={ORANGE} strokeWidth={r * 0.08} />
    </g>
  )
}

/** A round thing to grab: pulses until it is first touched. */
export function Grip({ x, y, r, hint }: { x: number; y: number; r: number; hint: boolean }) {
  return hint ? <circle className="game-ring" cx={x} cy={y} r={r} fill="none" stroke={ORANGE} strokeWidth={r * 0.16} style={{ pointerEvents: 'none' }} /> : null
}

/**
 * The land, in its own layer: it has thousands of points, and nothing that
 * moves on top should make the tablet draw them again.
 */
export const MapUnder = memo(function MapUnder({
  atlas,
  camera,
  fills,
  sea,
}: {
  atlas: Atlas
  camera: Camera
  fills?: Record<string, string>
  sea?: ReactNode
}) {
  const scale = camera.w / 960
  return (
    <svg viewBox={cameraToViewBox(camera)} className="absolute inset-0 h-full w-full" style={{ willChange: 'transform' }} aria-hidden>
      {sea}
      {atlas.shapes.map((s) => (
        <path key={s.key} d={s.d} fill={fills?.[s.key] ?? COLORS.land} stroke="#0f536366" strokeWidth={0.8 * scale} />
      ))}
    </svg>
  )
})
