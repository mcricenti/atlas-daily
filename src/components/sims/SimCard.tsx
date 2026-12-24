/** A simulation with what to try, a star when it's done, and what it showed. */
import { Component, useCallback, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'
import type { SimSpec, SimUse } from '../../data/tracks/sims'
import { canSpeak, pronounce, speakLines } from '../../lib/narrator'
import { playFanfare } from '../../lib/sfx'
import type { Explorer } from '../../lib/storage'
import { DrillSim, PlatesSim, RingSim, SafeSim, ShakeTableSim, TsunamiSim, VolcanoSim } from './earthSims'
import { BiomeSim, CompassSim, GridSim, MapMakerSim, RainShadowSim, RideSim, RiverMakerSim, TripSim } from './mapSims'
import { MoonSim, SpinSim, StarSim, SunAngleSim, YearSim, ZonesSim } from './spaceSims'
import { ClimateSim, ClimbSim, HurricaneSim, ThunderSim, ToolsSim, TornadoSim, WaterSim } from './weatherSims'
import type { SimProps } from './kit'

function Sim({ spec, ...p }: SimProps & { spec: SimSpec }) {
  switch (spec.sim) {
    case 'spin': return <SpinSim spec={spec} {...p} />
    case 'year': return <YearSim spec={spec} {...p} />
    case 'star': return <StarSim {...p} />
    case 'moon': return <MoonSim {...p} />
    case 'sun-angle': return <SunAngleSim spec={spec} {...p} />
    case 'zones': return <ZonesSim spec={spec} {...p} />
    case 'climate': return <ClimateSim spec={spec} {...p} />
    case 'tools': return <ToolsSim {...p} />
    case 'water': return <WaterSim spec={spec} {...p} />
    case 'climb': return <ClimbSim {...p} />
    case 'thunder': return <ThunderSim {...p} />
    case 'hurricane': return <HurricaneSim {...p} />
    case 'tornado': return <TornadoSim {...p} />
    case 'drill': return <DrillSim {...p} />
    case 'plates': return <PlatesSim spec={spec} {...p} />
    case 'volcano': return <VolcanoSim spec={spec} {...p} />
    case 'ring': return <RingSim {...p} />
    case 'shake-table': return <ShakeTableSim {...p} />
    case 'tsunami': return <TsunamiSim {...p} />
    case 'safe': return <SafeSim {...p} />
    case 'compass': return <CompassSim spec={spec} {...p} />
    case 'map-maker': return <MapMakerSim spec={spec} {...p} />
    case 'grid': return <GridSim spec={spec} {...p} />
    case 'river-maker': return <RiverMakerSim {...p} />
    case 'ride': return <RideSim spec={spec} {...p} />
    case 'trip': return <TripSim spec={spec} {...p} />
    case 'rain-shadow': return <RainShadowSim {...p} />
    case 'biome': return <BiomeSim spec={spec} {...p} />
  }
}

/** If a simulation ever breaks, the lesson goes on with its ordinary picture. */
class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  render() {
    return this.state.broken ? this.props.fallback : this.props.children
  }
}

export function SimCard({
  use,
  explorer,
  narrate,
  onWon,
  fallback = null,
}: {
  use: SimUse
  explorer: Explorer | null
  narrate: boolean
  onWon?: () => void
  fallback?: ReactNode
}) {
  const [won, setWon] = useState(false)
  const still = Boolean(useReducedMotion())
  const say = useCallback(
    (text: string) => {
      if (narrate && canSpeak()) pronounce(text)
    },
    [narrate],
  )
  const onWin = useCallback(() => {
    setWon(true)
    playFanfare()
    say(use.done)
    onWon?.()
    // `onWon` only marks the win; a new function each time shouldn't restart the simulation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [say, use.done])
  return (
    <Guard fallback={fallback}>
      <section className="mt-5 rounded-3xl border-4 border-sea-200 bg-white p-3 sm:p-4" aria-label="Try it yourself">
        <div className={`mb-3 flex min-h-[4.6rem] items-center gap-3 rounded-2xl px-3 py-2.5 ${won ? 'bg-sea-200/70' : 'bg-amber/20'}`} aria-live="polite">
          <span className={`text-3xl leading-none ${won ? 'animate-pop' : ''}`} aria-hidden>{won ? '⭐' : '👆'}</span>
          <p className="flex-1 text-lg font-extrabold leading-snug text-ocean-950">{won ? use.done : use.goal}</p>
          {canSpeak() && (
            <button
              type="button"
              onClick={() => speakLines([won ? use.done : use.goal])}
              aria-label="Hear it"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-lg shadow-sm"
            >
              🔊
            </button>
          )}
        </div>
        <Sim spec={use.spec} explorer={explorer} onWin={onWin} say={say} still={still} />
      </section>
    </Guard>
  )
}
