/**
 * Earth in space: day and night, the trip around the sun, the moon, seasons
 * and time zones. Written for children and rounded on purpose.
 */
import { getFact } from '../curriculum'
import type { Explorer } from '../../lib/storage'
import { conceptItem, knownPlaces, pick, withChoices, type Concept } from './helpers'
import type { Tier, TrackItem, TrackQuestion, TrackUnit } from './types'

export const EARTH_SPACE_UNITS: TrackUnit[] = [
  {
    id: 'sp-day-night',
    track: 'earth-space',
    title: 'Day and night',
    subtitle: 'Why the sun rises and sets',
    icon: '🌗',
  },
  {
    id: 'sp-sun-moon',
    track: 'earth-space',
    title: 'Sun and moon',
    subtitle: 'A year around the sun, a month around Earth',
    icon: '🌞',
  },
  {
    id: 'sp-seasons',
    track: 'earth-space',
    title: 'Seasons',
    subtitle: 'Why summer is hot and winter is cold',
    icon: '🍂',
  },
  {
    id: 'sp-time-zones',
    track: 'earth-space',
    title: 'Time zones',
    subtitle: 'Why clocks say different times',
    icon: '🕒',
    standardOnly: true,
  },
]

const SEASONS = ['Summer', 'Winter', 'Spring', 'Fall']
const ZONES = ['Eastern', 'Central', 'Mountain', 'Pacific']

/**
 * States that sit wholly (or as near as matters for a child) in one time zone.
 * States split between two zones are left out, so a question never has two fair answers.
 */
export const STATE_ZONE: Record<string, (typeof ZONES)[number]> = {
  'us-ct': 'Eastern', 'us-de': 'Eastern', 'us-ga': 'Eastern', 'us-me': 'Eastern', 'us-md': 'Eastern',
  'us-ma': 'Eastern', 'us-nh': 'Eastern', 'us-nj': 'Eastern', 'us-ny': 'Eastern', 'us-nc': 'Eastern',
  'us-oh': 'Eastern', 'us-pa': 'Eastern', 'us-ri': 'Eastern', 'us-sc': 'Eastern', 'us-vt': 'Eastern',
  'us-va': 'Eastern', 'us-wv': 'Eastern',
  'us-al': 'Central', 'us-ar': 'Central', 'us-il': 'Central', 'us-ia': 'Central', 'us-la': 'Central',
  'us-mn': 'Central', 'us-ms': 'Central', 'us-mo': 'Central', 'us-ok': 'Central', 'us-wi': 'Central',
  'us-az': 'Mountain', 'us-co': 'Mountain', 'us-mt': 'Mountain', 'us-nm': 'Mountain', 'us-ut': 'Mountain',
  'us-wy': 'Mountain',
  'us-ca': 'Pacific', 'us-wa': 'Pacific',
}

const DAY_NIGHT = { type: 'earth', scene: 'daynight' } as const

const CONCEPTS: Concept[] = [
  // ── Day and night ──────────────────────────────────────────────
  {
    id: 'sp-spin',
    unitId: 'sp-day-night',
    title: 'Earth spins',
    teach: [
      'Earth is always spinning, like a top.',
      'It takes one whole day, 24 hours, to spin around once.',
    ],
    visual: DAY_NIGHT,
    asks: [
      [{ prompt: 'How long does Earth take to spin around once?', answer: 'One day', wrong: ['One hour', 'One week', 'One year'] }],
      [{ prompt: 'What does Earth do all the time, like a top?', answer: 'It spins', wrong: ['It stands still', 'It bounces', 'It shrinks'] }],
      [{ prompt: 'How many hours does one spin of Earth take?', answer: '24 hours', wrong: ['12 hours', '7 hours', '100 hours'] }],
    ],
  },
  {
    id: 'sp-day-side',
    unitId: 'sp-day-night',
    title: 'Day and night',
    teach: [
      'The sun can only light up one half of Earth at a time.',
      'On the sunny half it is day. On the other half it is night.',
      'When it is day for you, it is night on the other side of the world.',
    ],
    visual: DAY_NIGHT,
    asks: [
      [
        {
          prompt: 'Which half of Earth has daytime?',
          answer: 'The half facing the sun',
          wrong: ['The half facing away from the sun', 'Only the top half', 'Neither half'],
          visual: DAY_NIGHT,
        },
      ],
      [
        {
          prompt: 'When it is daytime for you, what is it on the other side of the world?',
          answer: 'Nighttime',
          wrong: ['Daytime too', 'Noon', 'Lunchtime'],
        },
      ],
      [
        {
          prompt: 'Australia is on the other side of the world. When it is lunchtime in New York, what are most kids in Australia doing?',
          answer: 'Sleeping',
          wrong: ['Eating lunch', 'Playing at recess', 'Eating breakfast'],
          explain: 'Lunchtime in New York is the middle of the night in Australia.',
        },
      ],
    ],
  },
  {
    id: 'sp-sunrise',
    unitId: 'sp-day-night',
    title: 'Sunrise and sunset',
    teach: [
      'Earth spins toward the east.',
      'So every morning the sun seems to rise in the east, and every evening it sets in the west.',
      'The sun is not really moving across the sky. We are spinning!',
    ],
    visual: { type: 'earth', scene: 'sunrise' },
    asks: [
      [{ prompt: 'Where does the sun rise in the morning?', answer: 'In the east', wrong: ['In the west', 'In the north', 'In the south'] }],
      [{ prompt: 'Where does the sun set in the evening?', answer: 'In the west', wrong: ['In the east', 'In the north', 'In the south'] }],
      [
        {
          prompt: 'Why does the sun seem to move across the sky?',
          answer: 'Earth is spinning',
          wrong: ['The sun goes around Earth every day', 'The wind pushes it', 'The clouds carry it'],
        },
      ],
    ],
  },

  // ── Sun and moon ───────────────────────────────────────────────
  {
    id: 'sp-orbit',
    unitId: 'sp-sun-moon',
    title: 'A trip around the sun',
    teach: [
      'Earth travels around the sun in a giant loop called an orbit.',
      'One whole trip takes one year, about 365 days.',
      'So on every birthday, you have been all the way around the sun once more!',
    ],
    visual: { type: 'earth', scene: 'orbit' },
    asks: [
      [{ prompt: 'How long does Earth take to go around the sun once?', answer: 'One year', wrong: ['One day', 'One week', 'One hour'] }],
      [{ prompt: "What is Earth's path around the sun called?", answer: 'An orbit', wrong: ['A spin', 'An equator', 'A season'] }],
      [{ prompt: 'About how many days does one trip around the sun take?', answer: '365 days', wrong: ['24 days', '30 days', '100 days'] }],
    ],
  },
  {
    id: 'sp-sun-star',
    unitId: 'sp-sun-moon',
    title: 'The sun is a star',
    teach: [
      'The sun is a star, a giant ball of very hot gas.',
      'It looks much bigger than the other stars because it is much closer to us.',
      'Earth is the third planet from the sun.',
    ],
    visual: { type: 'earth', scene: 'orbit' },
    asks: [
      [{ prompt: 'What is the sun?', answer: 'A star', wrong: ['A planet', 'A moon', 'A cloud'] }],
      [
        {
          prompt: 'Why does the sun look bigger than the other stars?',
          answer: 'It is much closer to us',
          wrong: ['It is the only real star', 'It is made of fire', 'It is next to the moon'],
        },
      ],
      [{ prompt: 'Which planet from the sun is Earth?', answer: 'The third', wrong: ['The first', 'The fifth', 'The tenth'] }],
    ],
  },
  {
    id: 'sp-moon',
    unitId: 'sp-sun-moon',
    title: 'The moon',
    teach: [
      'The moon travels around Earth, just like Earth travels around the sun.',
      'One trip takes about a month.',
      'The moon has no light of its own. It shines because sunlight bounces off it.',
    ],
    visual: { type: 'earth', scene: 'moon' },
    asks: [
      [{ prompt: 'What does the moon travel around?', answer: 'Earth', wrong: ['Mars', 'Jupiter', 'The North Star'] }],
      [
        {
          prompt: 'Why does the moon shine at night?',
          answer: 'Sunlight bounces off it',
          wrong: ['It is on fire', 'It has lights inside', 'It is a star'],
        },
      ],
      [
        {
          prompt: 'About how long does the moon take to go around Earth?',
          answer: 'About a month',
          wrong: ['About a day', 'About a year', 'About an hour'],
        },
      ],
    ],
  },

  // ── Seasons ────────────────────────────────────────────────────
  {
    id: 'sp-tilt',
    unitId: 'sp-seasons',
    title: 'Earth is tilted',
    teach: [
      'Earth is tilted a little, like a spinning top leaning to one side.',
      'As Earth goes around the sun, first the top half leans toward the sun, then the bottom half does.',
      'That lean is what makes the seasons.',
    ],
    visual: { type: 'earth', scene: 'tilt-june' },
    asks: [
      [
        {
          prompt: 'What makes the seasons?',
          answer: "Earth's tilt",
          wrong: ['Clouds', 'The moon', 'The wind'],
          explain: 'As Earth goes around the sun, its tilt makes each half lean toward the sun, then away.',
        },
      ],
      [
        {
          prompt: 'When your half of Earth leans toward the sun, what season is it?',
          answer: 'Summer',
          wrong: SEASONS,
          visual: { type: 'earth', scene: 'tilt-june' },
        },
      ],
      [
        {
          prompt: 'When your half of Earth leans away from the sun, what season is it?',
          answer: 'Winter',
          wrong: SEASONS,
        },
      ],
    ],
  },
  {
    id: 'sp-opposite',
    unitId: 'sp-seasons',
    title: 'Opposite seasons',
    teach: [
      'The top half of Earth is the Northern Hemisphere. The bottom half is the Southern Hemisphere.',
      'When it is summer in the north, it is winter in the south.',
      'So in Australia, Christmas comes in summer, and families can go to the beach!',
    ],
    visual: { type: 'earth', scene: 'tilt-december' },
    asks: [
      [
        {
          prompt: 'In December it is winter in the United States. What season is it in Australia?',
          answer: 'Summer',
          wrong: SEASONS,
          visual: { type: 'earth', scene: 'tilt-december' },
        },
      ],
      [
        {
          prompt: 'In July it is summer in Canada. What season is it in Argentina?',
          answer: 'Winter',
          wrong: SEASONS,
        },
      ],
      [
        {
          prompt: 'Which of these countries has summer in January?',
          answer: ['Australia', 'Argentina', 'South Africa', 'New Zealand', 'Chile'],
          wrong: ['Canada', 'Japan', 'France', 'Norway', 'Russia', 'United Kingdom'],
          explain: 'Countries in the Southern Hemisphere have summer in December, January and February.',
        },
      ],
    ],
  },
  {
    id: 'sp-equator',
    unitId: 'sp-seasons',
    title: 'Warm near the equator',
    teach: [
      'Near the equator, the sun shines almost straight down all year.',
      'So it stays warm there all year, with no cold winter.',
      'Near the poles, sunlight comes in low and weak, so it is cold.',
    ],
    visual: { type: 'grid', mark: 'equator' },
    asks: [
      [
        {
          prompt: 'Where is it warm all year?',
          answer: 'Near the equator',
          wrong: ['Near the North Pole', 'Near the South Pole', 'On top of tall mountains'],
          visual: { type: 'grid', mark: 'equator' },
        },
      ],
      [
        {
          prompt: 'Why is it cold near the poles?',
          answer: 'Sunlight comes in low and weak',
          wrong: ['The moon blocks the sun', 'The wind blows the sunshine away', 'They are next to space'],
        },
      ],
      [
        {
          prompt: 'Which of these countries is warm all year?',
          answer: ['Indonesia', 'Singapore', 'Philippines', 'Malaysia'],
          wrong: ['Norway', 'Iceland', 'Finland', 'Canada', 'Russia', 'Mongolia'],
          explain: 'Places near the equator stay warm all year.',
        },
      ],
    ],
  },
  {
    id: 'sp-midnight-sun',
    unitId: 'sp-seasons',
    title: 'The midnight sun',
    teach: [
      'Near the North Pole, the sun stays up all day and all night for weeks in summer.',
      'People in the far north call it the midnight sun.',
      'In winter it is the other way around: the sun hardly rises, so it stays dark.',
    ],
    visual: { type: 'scene', items: ['🌞', '🌙', '🏔️', '🐻‍❄️', '❄️'], sky: '#ffd8a8', ground: '#f4f7fa' },
    asks: [
      [
        {
          prompt: 'Near the North Pole in summer, what does the sun do?',
          answer: 'It stays up all night',
          wrong: ['It never rises', 'It rises in the west', 'It turns blue'],
        },
      ],
      [
        {
          prompt: 'What do people call the sun staying up all night in the far north?',
          answer: 'The midnight sun',
          wrong: ['The moon sun', 'A sunset', 'A rainbow'],
        },
      ],
      [
        {
          prompt: 'Near the North Pole in winter, what is the sky like?',
          answer: 'Dark almost all day',
          wrong: ['Sunny all night', 'Bright red', 'The same as summer'],
        },
      ],
    ],
  },

  // ── Time zones ─────────────────────────────────────────────────
  {
    id: 'sp-zones',
    unitId: 'sp-time-zones',
    title: 'Time zones',
    teach: [
      'Because Earth spins, morning comes to different places at different times.',
      'So the world is split into time zones, and each one sets its clocks to its own time.',
      'Places to the east get morning first, so their clocks are ahead.',
    ],
    visual: {
      type: 'clocks',
      clocks: [
        { label: 'California', hour: 9 },
        { label: 'New York', hour: 12 },
        { label: 'London', hour: 17 },
      ],
    },
    asks: [
      [
        {
          prompt: 'Why do we have time zones?',
          answer: 'Morning comes at different times in different places',
          wrong: ['So clocks can be different colors', 'Because the moon is round', 'Because of the seasons'],
        },
      ],
      [
        {
          prompt: 'Which gets morning first, New York or California?',
          answer: 'New York',
          wrong: ['California', 'They get it at the same time'],
          explain: 'New York is farther east, and morning comes from the east.',
        },
      ],
      [
        {
          prompt: 'When it is 12 o’clock noon in New York, what time is it in California?',
          answer: '9 in the morning',
          wrong: ['3 in the afternoon', '12 noon', '6 in the evening'],
          explain: 'California is three time zones west of New York, so its clocks are three hours behind.',
        },
      ],
    ],
  },
  {
    id: 'sp-us-zones',
    unitId: 'sp-time-zones',
    title: 'U.S. time zones',
    teach: [
      'Most of the United States uses four time zones: Eastern, Central, Mountain and Pacific.',
      'Each one going west is one hour earlier.',
      'Alaska and Hawaii have their own time zones too.',
    ],
    visual: {
      type: 'clocks',
      clocks: [
        { label: 'Pacific', hour: 9 },
        { label: 'Mountain', hour: 10 },
        { label: 'Central', hour: 11 },
        { label: 'Eastern', hour: 12 },
      ],
    },
    asks: [
      [
        {
          prompt: 'How many main time zones does most of the United States use?',
          answer: 'Four',
          wrong: ['One', 'Two', 'Ten'],
        },
      ],
      [
        {
          prompt: 'Which U.S. time zone is farthest east?',
          answer: 'Eastern',
          wrong: ZONES,
        },
      ],
      [
        {
          prompt: 'When it is 3 o’clock in the Eastern time zone, what time is it in the Central time zone?',
          answer: '2 o’clock',
          wrong: ['4 o’clock', '3 o’clock', '12 o’clock'],
        },
      ],
    ],
    dynamic: zoneQuestion,
  },
]

/** At level 3: the home state's time zone, or a known state's, when that state sits in one zone. */
function zoneQuestion(tier: Tier, explorer: Explorer | null): TrackQuestion | null {
  if (tier < 3 || Math.random() < 0.4) return null
  const home = explorer?.homeState ? getFact(explorer.homeState) : undefined
  if (home && STATE_ZONE[home.id]) {
    return {
      prompt: `Which time zone is your home state, ${home.name}, in?`,
      answer: STATE_ZONE[home.id],
      choices: withChoices(STATE_ZONE[home.id], ZONES),
      explain: `${home.name} uses ${STATE_ZONE[home.id]} time.`,
    }
  }
  const known = knownPlaces(explorer, ['state']).filter((f) => STATE_ZONE[f.id])
  if (!known.length) return null
  const state = pick(known)
  return {
    prompt: `Which time zone is ${state.name} in?`,
    answer: STATE_ZONE[state.id],
    choices: withChoices(STATE_ZONE[state.id], ZONES),
    explain: `${state.name} uses ${STATE_ZONE[state.id]} time.`,
  }
}

export const EARTH_SPACE_CONCEPTS = CONCEPTS
export const EARTH_SPACE_ITEMS: TrackItem[] = CONCEPTS.map((c) => conceptItem('earth-space', c))
