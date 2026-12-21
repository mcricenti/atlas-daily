/**
 * Weather and climate: today's weather versus a place's climate, the water
 * cycle, climate zones (tied to the biomes in Rivers, mountains & biomes) and
 * big storms. Written for children and rounded on purpose.
 */
import { conceptItem, type Concept } from './helpers'
import type { TrackItem, TrackUnit } from './types'

export const WEATHER_UNITS: TrackUnit[] = [
  {
    id: 'wc-weather',
    track: 'weather',
    title: 'Weather',
    subtitle: 'Sun, wind, rain and snow',
    icon: '⛅',
  },
  {
    id: 'wc-water',
    track: 'weather',
    title: 'The water cycle',
    subtitle: 'Where rain and snow come from',
    icon: '💧',
  },
  {
    id: 'wc-climate',
    track: 'weather',
    title: 'Climate zones',
    subtitle: 'Why some places are hot, rainy or snowy',
    icon: '🌡️',
  },
  {
    id: 'wc-storms',
    track: 'weather',
    title: 'Big storms',
    subtitle: 'Thunderstorms, hurricanes and tornadoes',
    icon: '🌪️',
  },
]

const BIOME_NAMES = ['Rainforest', 'Desert', 'Grassland', 'Tundra', 'Taiga', 'Polar ice']
const CLIMATES = ['Tropical', 'Dry', 'Temperate', 'Polar']
const COLD_COUNTRIES = ['Norway', 'Iceland', 'Finland', 'Canada', 'Mongolia']
const TROPICAL_COUNTRIES = ['Indonesia', 'Singapore', 'Philippines', 'Malaysia']

const CONCEPTS: Concept[] = [
  // ── Weather ────────────────────────────────────────────────────
  {
    id: 'wc-weather-climate',
    unitId: 'wc-weather',
    title: 'Weather and climate',
    teach: [
      'Weather is what the sky and air are like today: sunny, rainy, windy or snowy.',
      'Climate is what the weather is usually like in a place, year after year.',
      'So rain today is weather. A place that is rainy most of the year has a rainy climate.',
    ],
    visual: { type: 'scene', items: ['☀️', '🌧️', '💨', '❄️', '🌈'], sky: '#cfe9ff', ground: '#b8e0c8' },
    asks: [
      [{ prompt: 'It is sunny and windy today. Is that weather or climate?', answer: 'Weather', wrong: ['Climate'] }],
      [{ prompt: 'A place is hot and dry almost every year. Is that weather or climate?', answer: 'Climate', wrong: ['Weather'] }],
      [
        {
          prompt: 'Which one is about climate, not weather?',
          answer: 'The Sahara is dry most of the year',
          wrong: ['It is raining right now', 'It might snow tomorrow', 'It was windy this morning'],
        },
      ],
    ],
  },
  {
    id: 'wc-tools',
    unitId: 'wc-weather',
    title: 'Weather tools',
    teach: [
      'A thermometer measures how hot or cold the air is. That is called the temperature.',
      'A rain gauge measures how much rain fell.',
      'A wind vane points to show which way the wind is blowing.',
    ],
    visual: { type: 'scene', items: ['🌡️', '☔', '💨', '🧭'], sky: '#e3f1fb', ground: '#cfe7d6' },
    asks: [
      [
        {
          prompt: 'What does a thermometer measure?',
          answer: 'How hot or cold it is',
          wrong: ['How much it rained', 'Which way the wind blows', 'How tall the clouds are'],
        },
      ],
      [
        {
          prompt: 'Which tool shows which way the wind is blowing?',
          answer: 'A wind vane',
          wrong: ['A thermometer', 'A rain gauge', 'A ruler'],
        },
      ],
      [
        {
          prompt: 'Which tool measures how much rain fell?',
          answer: 'A rain gauge',
          wrong: ['A thermometer', 'A wind vane', 'A ruler'],
        },
      ],
    ],
  },

  // ── The water cycle ────────────────────────────────────────────
  {
    id: 'wc-water-cycle',
    unitId: 'wc-water',
    title: 'The water cycle',
    teach: [
      'The sun warms water in oceans, lakes and puddles, and some of it rises into the air. That is called evaporation.',
      'High up, the air is cold, so the water turns into tiny drops that make clouds.',
      'When the drops get big and heavy, they fall as rain or snow, and the water flows back to the sea.',
    ],
    visual: { type: 'earth', scene: 'water-cycle' },
    asks: [
      [
        {
          prompt: 'Where does rain fall from?',
          answer: 'Clouds',
          wrong: ['The sun', 'Rainbows', 'The moon'],
          visual: { type: 'earth', scene: 'water-cycle' },
        },
      ],
      [
        {
          prompt: 'What is it called when the sun warms water and it rises into the air?',
          answer: 'Evaporation',
          wrong: ['Thunder', 'A rainbow', 'An orbit'],
        },
      ],
      [
        {
          prompt: 'What are clouds made of?',
          answer: 'Tiny drops of water or ice',
          wrong: ['Smoke', 'Cotton', 'Dust and nothing else'],
        },
      ],
    ],
  },
  {
    id: 'wc-snow',
    unitId: 'wc-water',
    title: 'Snow',
    teach: [
      'When the air in a cloud is below freezing, the water turns into tiny ice crystals.',
      'They stick together and fall as snowflakes.',
      'Every snowflake has six sides, and no two look exactly the same.',
    ],
    visual: { type: 'scene', items: ['☁️', '❄️', '❄️', '⛄', '❄️'], sky: '#dde8f0', ground: '#ffffff' },
    asks: [
      [{ prompt: 'What is snow made of?', answer: 'Ice crystals', wrong: ['Cotton', 'Frozen milk', 'Salt'] }],
      [{ prompt: 'How many sides does a snowflake have?', answer: 'Six', wrong: ['Three', 'Four', 'Ten'] }],
      [
        {
          prompt: 'When does water in clouds fall as snow instead of rain?',
          answer: 'When the air is below freezing',
          wrong: ['When it is very hot', 'When it is windy', 'When the sun is out'],
        },
      ],
    ],
  },

  // ── Climate zones ──────────────────────────────────────────────
  {
    id: 'wc-tropical',
    unitId: 'wc-climate',
    title: 'Tropical climate',
    teach: [
      'Places near the equator have a tropical climate: hot all year, and often very rainy.',
      'That heat and rain is why rainforests grow there.',
    ],
    visual: { type: 'biome', biome: 'rainforest' },
    asks: [
      [{ prompt: 'What is a tropical climate like?', answer: 'Hot all year', wrong: ['Cold all year', 'Snowy every winter', 'Dry with almost no rain'] }],
      [{ prompt: 'Which biome grows in a hot, rainy tropical climate?', answer: 'Rainforest', wrong: BIOME_NAMES }],
      [
        {
          prompt: 'Which of these countries has a tropical climate?',
          answer: TROPICAL_COUNTRIES,
          wrong: COLD_COUNTRIES,
        },
      ],
    ],
  },
  {
    id: 'wc-dry',
    unitId: 'wc-climate',
    title: 'Dry climate',
    teach: [
      'A dry climate gets very little rain.',
      'Deserts have a dry climate. Some are hot, like the Sahara, and some are cold, like the Gobi in Mongolia.',
    ],
    visual: { type: 'biome', biome: 'desert' },
    asks: [
      [{ prompt: 'What is a dry climate like?', answer: 'Very little rain', wrong: ['Rain every day', 'Snow all year', 'Fog all the time'] }],
      [{ prompt: 'Which biome has a dry climate?', answer: 'Desert', wrong: BIOME_NAMES }],
      [
        {
          prompt: 'Which of these countries is mostly dry desert?',
          answer: ['Egypt', 'Saudi Arabia', 'Libya'],
          wrong: ['Ireland', 'Indonesia', 'Norway', 'New Zealand'],
        },
      ],
    ],
  },
  {
    id: 'wc-temperate',
    unitId: 'wc-climate',
    title: 'Temperate climate',
    teach: [
      'In between the hot tropics and the cold poles, many places have a temperate climate.',
      'They have four seasons: a warm summer, a cool fall, a cold winter and a mild spring.',
      'Most of the United States and Europe have this kind of climate.',
    ],
    visual: { type: 'scene', items: ['🌷', '☀️', '🍂', '❄️'], sky: '#d6ecff', ground: '#c7dfa5' },
    asks: [
      [{ prompt: 'Which climate has four seasons?', answer: 'Temperate', wrong: CLIMATES }],
      [{ prompt: 'Which season comes after winter?', answer: 'Spring', wrong: ['Summer', 'Fall'] }],
      [
        {
          prompt: 'Which of these countries has a temperate climate with four seasons?',
          answer: ['France', 'Germany', 'Japan', 'South Korea'],
          wrong: TROPICAL_COUNTRIES,
        },
      ],
    ],
  },
  {
    id: 'wc-polar',
    unitId: 'wc-climate',
    title: 'Polar climate',
    teach: [
      'Near the North and South Poles, the climate is polar: freezing cold for most of the year.',
      'Not much can grow there. The tundra and polar ice biomes are found here.',
    ],
    visual: { type: 'biome', biome: 'polar' },
    asks: [
      [
        {
          prompt: 'What is a polar climate like?',
          answer: 'Freezing cold most of the year',
          wrong: ['Hot and rainy', 'Warm all year', 'Hot and dry'],
        },
      ],
      [{ prompt: 'Which biome is found in a polar climate?', answer: 'Polar ice', wrong: ['Rainforest', 'Desert', 'Grassland'] }],
      [
        {
          prompt: 'Which of these places has a polar climate?',
          answer: ['Antarctica', 'Greenland'],
          wrong: ['Brazil', 'Egypt', 'India', 'Mexico'],
        },
      ],
    ],
  },
  {
    id: 'wc-mountain',
    unitId: 'wc-climate',
    title: 'Colder up high',
    teach: [
      'The higher you go up a mountain, the colder the air gets.',
      'That is why some mountains have snow on top, even near the equator.',
      'Mount Kilimanjaro in Tanzania is close to the equator, and it has snow on its top.',
    ],
    visual: { type: 'scene', items: ['🏔️', '❄️', '🌳', '🦒'], sky: '#cfe9ff', ground: '#c9d46a' },
    asks: [
      [
        {
          prompt: 'As you climb up a tall mountain, what happens to the air?',
          answer: 'It gets colder',
          wrong: ['It gets hotter', 'It stays the same', 'It turns into water'],
        },
      ],
      [
        {
          prompt: 'Why can a mountain near the equator have snow on top?',
          answer: 'It is colder higher up',
          wrong: ['Trucks bring the snow', 'The sun never shines there', 'It is closer to the moon'],
        },
      ],
      [
        {
          prompt: 'Which mountain in Tanzania has snow on top, near the equator?',
          answer: 'Mount Kilimanjaro',
          wrong: ['Mount Everest', 'Mount Fuji', 'Denali'],
        },
      ],
    ],
  },

  // ── Big storms ─────────────────────────────────────────────────
  {
    id: 'wc-thunder',
    unitId: 'wc-storms',
    title: 'Thunder and lightning',
    teach: [
      'Lightning is a giant spark of electricity from a storm cloud.',
      'Thunder is the sound lightning makes. Light travels faster than sound, so you see the flash before you hear the boom.',
      'When thunder roars, go indoors!',
    ],
    visual: { type: 'scene', items: ['⛈️', '⚡', '🌧️', '🏠'], sky: '#9aa9b8', ground: '#6f8f6f' },
    asks: [
      [
        {
          prompt: 'What is lightning?',
          answer: 'A giant spark of electricity',
          wrong: ['A falling star', 'Fire from the sun', 'A flash from a camera'],
        },
      ],
      [
        {
          prompt: 'Why do you see lightning before you hear thunder?',
          answer: 'Light travels faster than sound',
          wrong: ['Thunder is shy', 'Lightning happens first', 'Your ears are asleep'],
        },
      ],
      [
        {
          prompt: 'What should you do when you hear thunder?',
          answer: 'Go indoors',
          wrong: ['Stand under a tall tree', 'Go swimming', 'Fly a kite'],
        },
      ],
    ],
  },
  {
    id: 'wc-hurricane',
    unitId: 'wc-storms',
    title: 'Hurricanes',
    teach: [
      'A hurricane is a giant spinning storm with strong winds and heavy rain.',
      'Hurricanes start over warm ocean water. They often hit Florida and the coast of the Gulf of Mexico.',
      'In Asia, the same kind of storm is called a typhoon.',
    ],
    visual: { type: 'scene', items: ['🌀', '🌊', '🌴', '💨'], sky: '#8fa7bd', ground: '#e9d8a6' },
    asks: [
      [
        {
          prompt: 'Where do hurricanes start?',
          answer: 'Over warm ocean water',
          wrong: ['Over cold mountains', 'In deserts', 'At the North Pole'],
        },
      ],
      [{ prompt: 'What is a hurricane called in Asia?', answer: 'A typhoon', wrong: ['A tornado', 'A blizzard', 'A tsunami'] }],
      [
        {
          prompt: 'Which U.S. state is hit by hurricanes most often?',
          answer: 'Florida',
          wrong: ['Montana', 'Colorado', 'Minnesota'],
        },
      ],
    ],
  },
  {
    id: 'wc-tornado',
    unitId: 'wc-storms',
    title: 'Tornadoes',
    teach: [
      'A tornado is a spinning column of air that reaches down from a thunderstorm to the ground.',
      'The middle of the United States has more tornadoes than anywhere else on Earth.',
      'People call that part of the country Tornado Alley.',
    ],
    visual: { type: 'scene', items: ['🌪️', '⛈️', '🌾', '🏠'], sky: '#9aa9b8', ground: '#c9d46a' },
    asks: [
      [{ prompt: 'What is a tornado?', answer: 'A spinning column of air', wrong: ['A giant wave', 'A snowstorm', 'A volcano'] }],
      [
        {
          prompt: 'What do people call the part of the United States with lots of tornadoes?',
          answer: 'Tornado Alley',
          wrong: ['The Ring of Fire', 'Storm Street', 'The Great Divide'],
        },
      ],
      [
        {
          prompt: 'Which country has the most tornadoes in the world?',
          answer: 'The United States',
          wrong: ['Egypt', 'Iceland', 'Chile'],
        },
      ],
    ],
  },
]

export const WEATHER_CONCEPTS = CONCEPTS
export const WEATHER_ITEMS: TrackItem[] = CONCEPTS.map((c) => conceptItem('weather', c))
