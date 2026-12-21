/**
 * Where things come from: everyday foods and things traced on the map, from
 * the farms and mines where they start to the stores where families buy them.
 * Big growers are the top producers in recent years, rounded for children.
 */
import { conceptItem, type Concept } from './helpers'
import type { LonLat, TrackItem, TrackUnit, Visual } from './types'

export const WHERE_FROM_UNITS: TrackUnit[] = [
  { id: 'wf-treats', track: 'where-from', title: 'Sweet treats', subtitle: 'Chocolate, vanilla and maple syrup', icon: '🍫' },
  { id: 'wf-food', track: 'where-from', title: 'Food and drinks', subtitle: 'Bananas, oranges, rice, coffee and tea', icon: '🍌' },
  { id: 'wf-things', track: 'where-from', title: 'Things we use', subtitle: 'T-shirts, wool and phones', icon: '📱' },
]

/** Roughly the middle of the United States, where the dashed trips end. */
const USA: LonLat = [-90, 38]

/** A world map with the growers shaded and a dashed trip from the first one to the United States. */
function trip(
  from: LonLat,
  fills: string[],
  box: [number, number, number, number] = [-130, 60, 60, -40],
  center = 0,
): Visual {
  return { type: 'world', box, line: [from, USA], fills, style: 'route', at: from, center }
}

/** Trips from Asia and Oceania cross the Pacific, so those maps are centered on it. */
const PACIFIC = -160

const FAR_COLD = ['Iceland', 'Norway', 'Finland', 'Mongolia']
const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Australia']

const CONCEPTS: Concept[] = [
  // ── Sweet treats ───────────────────────────────────────────────
  {
    id: 'wf-chocolate',
    unitId: 'wf-treats',
    title: 'Chocolate',
    teach: [
      'Chocolate is made from cacao beans, which grow in big pods on cacao trees.',
      'Cacao trees only grow in hot, rainy places near the equator.',
      'About half of the world’s cacao comes from two countries in West Africa: Ivory Coast and Ghana.',
    ],
    visual: trip([-5.5, 7.5], ['af-ivory-coast', 'af-ghana']),
    asks: [
      [
        {
          prompt: 'Chocolate is made from the beans of which tree?',
          answer: 'The cacao tree',
          wrong: ['The pine tree', 'The apple tree', 'The maple tree'],
          visual: { type: 'scene', items: ['🌳', '🫘', '🍫'], sky: '#b8e0c8', ground: '#7a4f2a' },
        },
      ],
      [{ prompt: 'Which continent grows the most cacao for chocolate?', answer: 'Africa', wrong: CONTINENTS }],
      [
        {
          prompt: 'Which country grows the most cacao in the world?',
          answer: 'Ivory Coast',
          wrong: ['Canada', ...FAR_COLD],
        },
      ],
    ],
  },
  {
    id: 'wf-vanilla',
    unitId: 'wf-treats',
    title: 'Vanilla',
    teach: [
      'Vanilla comes from the long, thin pods of an orchid flower.',
      'Most of the world’s vanilla grows on Madagascar, a big island off the coast of Africa.',
    ],
    visual: trip([47, -19], ['af-madagascar'], [-130, 60, 70, -40]),
    asks: [
      [{ prompt: 'Vanilla comes from the pods of which flower?', answer: 'An orchid', wrong: ['A rose', 'A daisy', 'A sunflower'] }],
      [
        {
          prompt: 'Which island country grows most of the world’s vanilla?',
          answer: 'Madagascar',
          wrong: ['Iceland', 'Cuba', 'Japan'],
        },
      ],
      [{ prompt: 'Madagascar, where vanilla grows, is off the coast of which continent?', answer: 'Africa', wrong: CONTINENTS }],
    ],
  },
  {
    id: 'wf-maple',
    unitId: 'wf-treats',
    title: 'Maple syrup',
    teach: [
      'Maple syrup is made from the sap of maple trees, boiled until it is thick and sweet.',
      'Canada makes most of the world’s maple syrup. In the United States, Vermont makes the most.',
      'It takes about 40 buckets of sap to make just one bucket of syrup!',
    ],
    visual: { type: 'world', box: [-95, 52, -60, 38], fills: ['na-canada', 'us-vt'], at: [-72.6, 44.3], style: 'point' },
    asks: [
      [{ prompt: 'Maple syrup is made from what?', answer: 'The sap of maple trees', wrong: ['Honey from bees', 'Sugar cane', 'Cow’s milk'] }],
      [{ prompt: 'Which country makes the most maple syrup?', answer: 'Canada', wrong: ['Brazil', 'Egypt', 'India'] }],
      [
        {
          prompt: 'Which state makes the most maple syrup in the United States?',
          answer: 'Vermont',
          wrong: ['Florida', 'Arizona', 'Texas'],
        },
      ],
    ],
  },

  // ── Food and drinks ────────────────────────────────────────────
  {
    id: 'wf-banana',
    unitId: 'wf-food',
    title: 'Bananas',
    teach: [
      'Bananas grow on big plants in warm, rainy places.',
      'Most bananas in U.S. stores come from Central and South America, from countries like Guatemala, Ecuador and Costa Rica.',
      'They are picked green and ride north on ships, getting ripe on the way.',
    ],
    visual: trip([-90.5, 15.5], ['na-guatemala', 'sa-ecuador', 'na-costa-rica', 'na-honduras', 'sa-colombia'], [-120, 45, -60, -10]),
    asks: [
      [
        {
          prompt: 'What kind of place do bananas grow in?',
          answer: 'Warm and rainy',
          wrong: ['Cold and snowy', 'A dry desert', 'High on icy mountains'],
          visual: { type: 'scene', items: ['🍌', '🌴', '🌧️', '🚢'], sky: '#b8e0c8', ground: '#2f7d4f' },
        },
      ],
      [
        {
          prompt: 'Most bananas in U.S. stores come from which part of the world?',
          answer: 'Central and South America',
          wrong: ['Europe', 'Antarctica', 'Russia'],
        },
      ],
      [
        {
          prompt: 'Which of these countries grows lots of bananas?',
          answer: ['Ecuador', 'Guatemala', 'Costa Rica'],
          wrong: ['Canada', ...FAR_COLD],
        },
      ],
    ],
  },
  {
    id: 'wf-oranges',
    unitId: 'wf-food',
    title: 'Oranges',
    teach: [
      'Oranges grow on trees in sunny, warm places.',
      'Brazil grows the most oranges in the world, and much of the world’s orange juice is made there.',
      'In the United States, most oranges grow in Florida and California.',
    ],
    visual: trip([-48, -21], ['sa-brazil', 'us-fl', 'us-ca']),
    asks: [
      [{ prompt: 'What kind of place do orange trees grow in?', answer: 'Sunny and warm', wrong: ['Cold and icy', 'Dark caves', 'Under the sea'] }],
      [{ prompt: 'Which country grows the most oranges?', answer: 'Brazil', wrong: ['Canada', ...FAR_COLD] }],
      [
        {
          prompt: 'Which two U.S. states grow the most oranges?',
          answer: 'Florida and California',
          wrong: ['Alaska and Maine', 'Montana and Wyoming', 'Minnesota and Vermont'],
        },
      ],
    ],
  },
  {
    id: 'wf-avocado',
    unitId: 'wf-food',
    title: 'Avocados',
    teach: [
      'Avocados grow on trees.',
      'Mexico grows more avocados than any other country.',
      'Most avocados in U.S. stores come from Mexico, just across the border.',
    ],
    visual: trip([-102, 19.5], ['na-mexico'], [-125, 45, -80, 12]),
    asks: [
      [{ prompt: 'Which country grows the most avocados?', answer: 'Mexico', wrong: ['Canada', 'Iceland', 'Russia'] }],
      [{ prompt: 'What do avocados grow on?', answer: 'Trees', wrong: ['Underground roots', 'Bushes in the snow', 'Seaweed'] }],
      [{ prompt: 'Mexico, the top avocado grower, is on which continent?', answer: 'North America', wrong: CONTINENTS }],
    ],
  },
  {
    id: 'wf-rice',
    unitId: 'wf-food',
    title: 'Rice',
    teach: [
      'Rice grows in flooded fields called paddies.',
      'China and India grow the most rice.',
      'More than half the people on Earth eat rice almost every day.',
    ],
    visual: { type: 'world', box: [65, 50, 125, 5], fills: ['as-china', 'as-india'], at: [113, 28], style: 'point' },
    asks: [
      [
        {
          prompt: 'Rice grows in what kind of field?',
          answer: 'Flooded fields called paddies',
          wrong: ['Sand dunes', 'Snowy fields', 'Rocky mountaintops'],
          visual: { type: 'scene', items: ['🌾', '💧', '🍚', '🥢'], sky: '#cfe9ff', ground: '#7fb8a4' },
        },
      ],
      [
        {
          prompt: 'Which two countries grow the most rice?',
          answer: 'China and India',
          wrong: ['Canada and Norway', 'Egypt and Libya', 'Iceland and Finland'],
        },
      ],
      [{ prompt: 'Which continent grows the most rice?', answer: 'Asia', wrong: CONTINENTS }],
    ],
  },
  {
    id: 'wf-coffee',
    unitId: 'wf-food',
    title: 'Coffee',
    teach: [
      'Coffee beans are really the seeds of a little red berry.',
      'Brazil grows more coffee than any other country.',
      'The beans are dried, roasted until they are brown, and shipped around the world.',
    ],
    visual: trip([-45, -19], ['sa-brazil']),
    asks: [
      [{ prompt: 'Coffee beans are the seeds of what?', answer: 'A red berry', wrong: ['A pine cone', 'A potato', 'A flower petal'] }],
      [{ prompt: 'Which country grows the most coffee?', answer: 'Brazil', wrong: ['Canada', ...FAR_COLD] }],
      [{ prompt: 'Brazil, the top coffee grower, is on which continent?', answer: 'South America', wrong: CONTINENTS }],
    ],
  },
  {
    id: 'wf-tea',
    unitId: 'wf-food',
    title: 'Tea',
    teach: [
      'Tea is made from the dried leaves of the tea plant.',
      'China grows the most tea, and India grows the second most.',
      'In the United Kingdom, many people drink tea every day.',
    ],
    visual: { type: 'world', box: [65, 50, 125, 5], fills: ['as-china', 'as-india'], at: [118, 28], style: 'point' },
    asks: [
      [{ prompt: 'Tea is made from which part of the tea plant?', answer: 'Its leaves', wrong: ['Its roots', 'Its flowers', 'Its seeds'] }],
      [{ prompt: 'Which country grows the most tea?', answer: 'China', wrong: ['Canada', ...FAR_COLD] }],
      [{ prompt: 'Which country grows the second most tea?', answer: 'India', wrong: ['Canada', ...FAR_COLD] }],
    ],
  },

  // ── Things we use ──────────────────────────────────────────────
  {
    id: 'wf-tshirt',
    unitId: 'wf-things',
    title: 'A cotton T-shirt',
    teach: [
      'A cotton T-shirt starts as fluffy white cotton growing on a plant.',
      'Cotton is grown in places like India, China and the United States.',
      'It is spun into thread, woven into cloth, and often sewn in factories in countries like Bangladesh.',
    ],
    visual: trip([90.4, 23.7], ['as-india', 'as-china', 'na-usa', 'as-bangladesh'], [65, 55, -65, -5], PACIFIC),
    asks: [
      [
        {
          prompt: 'What is a cotton T-shirt made from?',
          answer: 'A fluffy plant called cotton',
          wrong: ['Sheep’s wool', 'Wood', 'Glass'],
          visual: { type: 'scene', items: ['🌱', '☁️', '🧵', '👕'], sky: '#e3f1fb', ground: '#c9d46a' },
        },
      ],
      [
        {
          prompt: 'Which country sews lots of the world’s clothes in factories?',
          answer: 'Bangladesh',
          wrong: ['Iceland', 'Mongolia', 'Norway'],
        },
      ],
      [
        {
          prompt: 'Which of these countries grows lots of cotton?',
          answer: ['India', 'China', 'United States'],
          wrong: FAR_COLD,
        },
      ],
    ],
  },
  {
    id: 'wf-wool',
    unitId: 'wf-things',
    title: 'Wool',
    teach: [
      'Wool comes from the fluffy coats of sheep. Every spring the sheep get a haircut called shearing.',
      'Australia and New Zealand raise lots of sheep for wool.',
      'New Zealand has more sheep than people!',
    ],
    visual: trip([147, -33], ['wr-australia', 'wr-new-zealand'], [110, 55, -70, -50], PACIFIC),
    asks: [
      [{ prompt: 'Where does wool come from?', answer: 'Sheep', wrong: ['Cows', 'Chickens', 'Fish'] }],
      [{ prompt: 'Which country has more sheep than people?', answer: 'New Zealand', wrong: ['Japan', 'India', 'Egypt'] }],
      [
        {
          prompt: 'Which two neighbor countries raise lots of sheep for wool?',
          answer: 'Australia and New Zealand',
          wrong: ['Japan and South Korea', 'Egypt and Libya', 'Iceland and Norway'],
        },
      ],
    ],
  },
  {
    id: 'wf-phone',
    unitId: 'wf-things',
    title: 'A phone',
    teach: [
      'A phone is made from parts and metals from all over the world.',
      'The metals are dug out of mines in places like Chile, Australia and the Democratic Republic of the Congo.',
      'Many phones are put together in factories in China and India, then shipped everywhere.',
    ],
    visual: trip([114, 23], ['sa-chile', 'wr-australia', 'af-dr-congo', 'as-china', 'as-india'], [25, 60, -60, -45], PACIFIC),
    asks: [
      [
        {
          prompt: 'Where do the parts of a phone come from?',
          answer: 'Lots of countries around the world',
          wrong: ['One small town', 'The bottom of the ocean', 'The moon'],
        },
      ],
      [{ prompt: 'The metals in a phone are dug out of what?', answer: 'Mines', wrong: ['Trees', 'Lakes', 'Gardens'] }],
      [
        {
          prompt: 'In which country are many phones put together in factories?',
          answer: 'China',
          wrong: ['Iceland', 'Mongolia', 'Fiji'],
        },
      ],
    ],
  },
]

export const WHERE_FROM_CONCEPTS = CONCEPTS
export const WHERE_FROM_ITEMS: TrackItem[] = CONCEPTS.map((c) => conceptItem('where-from', c))
