/**
 * Small steps: a teaching card shows one idea, lets the child try it, then adds
 * the next. Each step below is `lines:level`: how many of the card's lines to
 * show, then which level of question to try. A `*` marks the step that has the
 * simulation. Cards that aren't listed hold one idea, so they are one step.
 */
import type { Tier } from './types'

export type SmallStep = { from: number; to: number; ask: Tier; sim: boolean }

const STEPS: Record<string, string> = {
  // Map skills
  'ms-dir-n': '2:2* 1:1',
  'ms-dir-e': '1:2* 2:1',
  'ms-dir-s': '1:2* 2:1',
  'ms-dir-w': '1:2* 2:1',
  'ms-dir-ne': '1:2* 1:1',
  'ms-dir-se': '1:2* 1:1',
  'ms-dir-sw': '1:2* 1:1',
  'ms-dir-nw': '1:2* 1:1',
  'ms-key-river': '1:1 1:3*',
  'ms-key-capital': '1:1* 1:3',
  'ms-key-border': '1:1* 1:3',
  'ms-ll-equator': '1:1* 2:2',
  'ms-ll-prime': '1:1* 2:2',
  'ms-ll-latitude': '1:1* 2:2',
  'ms-ll-longitude': '1:1* 2:2',

  // Rivers, ranges and deserts whose places are named on the card
  'pg-nile': '1:1* 2:2',
  'pg-amazon': '1:1* 1:2',
  'pg-mississippi': '1:1* 1:2',
  'pg-yangtze': '1:1* 1:2',
  'pg-ganges': '1:1* 1:2',
  'pg-danube': '1:1* 2:2',
  'pg-volga': '1:1* 1:2',
  'pg-rockies': '1:1* 1:2',
  'pg-alps': '1:1* 1:2',
  'pg-himalayas': '1:1* 1:2',
  'pg-atlas': '1:1* 1:2',
  'pg-sahara': '1:1* 1:2',
  'pg-arabian': '1:1* 1:2',
  'pg-gobi': '1:1* 1:2',
  'pg-kalahari': '1:1* 1:2',
  'pg-atacama': '1:1* 1:2',
  'pg-mojave': '1:1* 1:2',
  'pg-biome-rainforest': '2:1* 1:3',
  'pg-biome-desert': '1:1* 2:2',
  'pg-biome-grassland': '1:2* 2:1',
  'pg-biome-tundra': '1:1* 1:3',
  'pg-biome-taiga': '1:1* 1:3',
  'pg-biome-polar': '1:1* 1:3',

  // Earth in space
  'sp-spin': '1:2 1:1*',
  'sp-day-side': '2:1* 1:2',
  'sp-sunrise': '2:1* 1:3',
  'sp-orbit': '1:2 2:1*',
  'sp-sun-star': '1:1 1:2* 1:3',
  'sp-moon': '1:1 1:3 1:2*',
  'sp-opposite': '2:1* 1:3',
  'sp-equator': '2:1* 1:2',
  'sp-midnight-sun': '2:1* 1:3',
  'sp-zones': '2:1 1:2*',
  'sp-us-zones': '1:1 2:2*',

  // Weather & climate
  'wc-weather-climate': '1:1 2:2*',
  'wc-tools': '1:1 1:3 1:2*',
  'wc-water-cycle': '1:2 1:3 1:1*',
  'wc-snow': '1:1* 2:2',
  'wc-tropical': '1:1* 1:2',
  'wc-dry': '1:1* 1:2',
  'wc-polar': '1:1* 1:2',
  'wc-mountain': '1:1* 2:2',
  'wc-thunder': '1:1 1:2* 1:3',
  'wc-hurricane': '2:1* 1:2',
  'wc-tornado': '1:1* 2:2',

  // Volcanoes & earthquakes
  'vq-layers': '2:1 1:2*',
  'vq-plates': '1:1 1:2 1:3*',
  'vq-plate-moves': '1:1 2:2*',
  'vq-volcano': '1:3 2:1*',
  'vq-ring': '1:1* 2:2',
  'vq-hawaii': '2:1* 1:3',
  'vq-iceland': '1:1* 2:3',
  'vq-st-helens': '1:1 1:2 1:3',
  'vq-vesuvius': '1:1 2:2',
  'vq-quake': '1:2* 2:3',
  'vq-san-andreas': '1:1* 2:3',
  'vq-japan': '1:1 1:3* 1:2',
  'vq-tsunami': '1:1 1:2*',
  'vq-drop-cover': '1:1 1:2*',

  // Where things come from
  'wf-chocolate': '1:1 2:3*',
  'wf-vanilla': '1:1 1:2*',
  'wf-maple': '1:1 2:2*',
  'wf-banana': '1:1 2:2*',
  'wf-oranges': '1:1 2:2*',
  'wf-avocado': '1:2 2:1*',
  'wf-rice': '1:1 2:2*',
  'wf-coffee': '1:1 2:2*',
  'wf-tea': '1:1 2:2*',
  'wf-tshirt': '1:1 2:2*',
  'wf-wool': '1:1 2:2*',
  'wf-phone': '1:1 1:2 1:3*',

  // Countries that don't follow "language, then food and festivals"
  'pc-na-canada': '1:1 2:3',
  'pc-af-nigeria': '1:1 2:2',

  // Landmarks whose second question is about the first line
  'fl-eiffel-tower': '2:1',
  'fl-parthenon': '2:1',
  'fl-pyramids': '1:1 2:3',
}

const wholeCard = (lines: number): SmallStep[] => [{ from: 0, to: lines, ask: 1, sim: true }]

/** The small steps for a card with this many teaching lines. */
export function smallSteps(cardId: string, lines: number): SmallStep[] {
  const plan =
    STEPS[cardId] ?? (cardId.startsWith('pc-') ? '1:2 2:1' : cardId.startsWith('fl-') ? '1:1 1:3' : null)
  if (!plan) return wholeCard(lines)
  const steps: SmallStep[] = []
  let from = 0
  for (const part of plan.split(' ')) {
    const [count, ask] = part.replace('*', '').split(':').map(Number)
    steps.push({ from, to: from + count, ask: ask as Tier, sim: part.endsWith('*') })
    from += count
  }
  // A card whose words changed since its steps were written is taught whole.
  if (from !== lines) return wholeCard(lines)
  return steps
}

/** Cards with a plan above, for tests. */
export const PLANNED_CARDS = Object.keys(STEPS)
