import type { GeoFact } from './curriculum-types'

const province = (
  abbr: string,
  name: string,
  capital: string,
  clue: string,
  pin: { x: number; y: number },
  population: number,
): GeoFact => ({
  id: `ca-${abbr.toLowerCase()}`,
  kind: 'province',
  name,
  capital,
  population,
  region: 'Canada',
  unitId: 'canada-provinces',
  clue,
  pin,
})

/**
 * The ten provinces of Canada, from the west coast to the east coast.
 * Capitals: Government of Canada, "Discover Canada". Populations: Statistics Canada, 2021 Census.
 * The three territories (Yukon, Northwest Territories, Nunavut) are drawn and named on the
 * map but aren't lessons.
 */
export const FACTS_CANADA: GeoFact[] = [
  province('BC', 'British Columbia', 'Victoria', 'Canada’s Pacific coast, with rainforests, whales and tall mountains.', { x: 16, y: 20 }, 5_000_879),
  province('AB', 'Alberta', 'Edmonton', 'Home of cowboys, dinosaur bones and Banff in the Rocky Mountains.', { x: 18, y: 20 }, 4_262_635),
  province('SK', 'Saskatchewan', 'Regina', 'A prairie province of wide wheat fields, with four sides and almost the shape of a box.', { x: 20, y: 21 }, 1_132_505),
  province('MB', 'Manitoba', 'Winnipeg', 'The prairie province on Hudson Bay, where polar bears gather near Churchill.', { x: 23, y: 21 }, 1_342_153),
  province('ON', 'Ontario', 'Toronto', 'More Canadians live here than anywhere else. It sits along the Great Lakes.', { x: 28, y: 25 }, 14_223_942),
  province('QC', 'Quebec', 'Quebec City', 'Canada’s biggest province, where most people speak French.', { x: 30, y: 24 }, 8_501_833),
  province('NB', 'New Brunswick', 'Fredericton', 'Right next to Maine, on the Bay of Fundy with its giant tides.', { x: 31, y: 24 }, 775_610),
  province('NS', 'Nova Scotia', 'Halifax', 'Almost all the way surrounded by the Atlantic Ocean, with the lighthouse at Peggy’s Cove.', { x: 32, y: 25 }, 969_383),
  province('PE', 'Prince Edward Island', 'Charlottetown', 'Canada’s smallest province, with red sand beaches and lots of potatoes.', { x: 32, y: 24 }, 154_331),
  province('NL', 'Newfoundland and Labrador', 'St. John’s', 'Canada’s farthest east province, where icebergs float by in spring.', { x: 35, y: 23 }, 510_550),
]
