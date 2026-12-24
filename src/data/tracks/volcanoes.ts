/**
 * Volcanoes and earthquakes: Earth's layers, moving plates, the Ring of Fire,
 * famous volcanoes, earthquakes, tsunamis and staying safe. Written for
 * children and rounded on purpose.
 */
import { conceptItem, type Concept } from './helpers'
import type { LonLat, TrackItem, TrackUnit, Visual } from './types'

export const VOLCANO_UNITS: TrackUnit[] = [
  {
    id: 'vq-inside',
    track: 'volcanoes',
    title: 'Inside Earth',
    subtitle: 'Layers and moving plates',
    icon: '🌍',
  },
  {
    id: 'vq-volcanoes',
    track: 'volcanoes',
    title: 'Volcanoes',
    subtitle: 'Magma, lava and the Ring of Fire',
    icon: '🌋',
  },
  {
    id: 'vq-quakes',
    track: 'volcanoes',
    title: 'Earthquakes',
    subtitle: 'Shaking ground, tsunamis and staying safe',
    icon: '🏚️',
  },
]

/** The Ring of Fire, roughly: New Zealand, up through Asia, across to Alaska and down the Americas. */
export const RING_OF_FIRE: LonLat[] = [
  [176, -39], [178, -30], [-175, -20], [168, -16], [160, -9], [150, -6], [140, -3],
  [128, 1], [125, 10], [122, 16], [125, 25], [131, 32], [138, 36], [142, 42], [148, 46],
  [158, 53], [165, 56], [-178, 52], [-165, 54], [-152, 59], [-140, 60], [-130, 54],
  [-123, 47], [-121.5, 40], [-118, 34], [-110, 27], [-104, 19], [-92, 14], [-85, 11],
  [-80, 3], [-78, -2], [-76, -12], [-71, -20], [-70, -30], [-72, -40], [-74, -50],
]

/** Sleeping volcanoes to wake in the Ring of Fire simulation: 12 on the ring, 4 elsewhere (about 3 in 4, like the real world). */
export const WAKE_VOLCANOES: { name: string; at: LonLat; ring: boolean }[] = [
  { name: 'Mount Fuji, Japan', at: [138.7, 35.4], ring: true },
  { name: 'Pinatubo, Philippines', at: [120.4, 15.1], ring: true },
  { name: 'Dukono, Indonesia', at: [127.9, 1.7], ring: true },
  { name: 'Ruapehu, New Zealand', at: [175.6, -39.3], ring: true },
  { name: 'Yasur, Vanuatu', at: [169.4, -19.5], ring: true },
  { name: 'Klyuchevskoy, Russia', at: [160.6, 56.1], ring: true },
  { name: 'Redoubt, Alaska', at: [-152.7, 60.5], ring: true },
  { name: 'Mount St. Helens, Washington', at: [-122.2, 46.2], ring: true },
  { name: 'Popocatépetl, Mexico', at: [-98.6, 19], ring: true },
  { name: 'Cotopaxi, Ecuador', at: [-78.4, -0.7], ring: true },
  { name: 'Lascar, Chile', at: [-67.7, -23.4], ring: true },
  { name: 'Villarrica, Chile', at: [-71.9, -39.4], ring: true },
  { name: 'Kilauea, Hawaii', at: [-155.3, 19.4], ring: false },
  { name: 'Hekla, Iceland', at: [-19.7, 64], ring: false },
  { name: 'Mount Etna, Italy', at: [15, 37.8], ring: false },
  { name: 'Nyiragongo, DR Congo', at: [29.3, -1.5], ring: false },
]

const RING_VOLCANOES: LonLat[] = [
  [138.7, 35.4], [-122.2, 46.2], [-121.8, 46.9], [-98.6, 19.0], [110.4, -7.5], [120.4, 15.1],
  [175.6, -39.2], [-71.4, -16.4], [-67.7, -23.4], [-153.1, 60.0], [-90.9, 14.5], [160.6, 56.1],
]

const RING_VISUAL: Visual = {
  type: 'world',
  box: [100, 65, -60, -55],
  line: RING_OF_FIRE,
  points: RING_VOLCANOES,
  style: 'ring',
  center: -160,
}

const PLATE_SCENES = [
  { scene: 'plates-apart', answer: 'Pulling apart' },
  { scene: 'plates-together', answer: 'Pushing together' },
  { scene: 'plates-slide', answer: 'Sliding past each other' },
] as const
const PLATE_MOVES = PLATE_SCENES.map((p) => p.answer)

const RING_COUNTRIES = ['Japan', 'Indonesia', 'Chile', 'Philippines', 'New Zealand', 'Mexico', 'Peru']
const NOT_RING = ['Brazil', 'Egypt', 'Germany', 'Poland', 'Saudi Arabia', 'India']

const CONCEPTS: Concept[] = [
  // ── Inside Earth ───────────────────────────────────────────────
  {
    id: 'vq-layers',
    unitId: 'vq-inside',
    title: "Earth's layers",
    teach: [
      'Earth is made of layers, a bit like a peach.',
      'We live on the crust, a thin skin of rock. Under it is the mantle, hot rock that moves very slowly.',
      'In the very middle is the core, the hottest part of all.',
    ],
    visual: { type: 'earth', scene: 'layers' },
    asks: [
      [
        {
          prompt: 'Which layer of Earth do we live on?',
          answer: 'The crust',
          wrong: ['The core', 'The mantle'],
          visual: { type: 'earth', scene: 'layers' },
        },
      ],
      [{ prompt: 'Which layer is in the very middle of Earth?', answer: 'The core', wrong: ['The crust', 'The mantle'] }],
      [
        {
          prompt: 'Which layer is hot rock under the crust that moves very slowly?',
          answer: 'The mantle',
          wrong: ['The core', 'The crust'],
        },
      ],
    ],
  },
  {
    id: 'vq-plates',
    unitId: 'vq-inside',
    title: 'Plates',
    teach: [
      "Earth's crust is cracked into giant pieces called plates.",
      'The plates sit on the hot mantle and move very slowly, about as fast as your fingernails grow.',
      'Where plates meet, we find most volcanoes and earthquakes.',
    ],
    visual: { type: 'earth', scene: 'plates-slide' },
    asks: [
      [
        {
          prompt: "What are the giant pieces of Earth's crust called?",
          answer: 'Plates',
          wrong: ['Bowls', 'Bricks', 'Tiles'],
        },
      ],
      [
        {
          prompt: 'About how fast do the plates move?',
          answer: 'As fast as your fingernails grow',
          wrong: ['As fast as a car', 'As fast as a running dog', 'They never move'],
        },
      ],
      [
        {
          prompt: 'Where do most volcanoes and earthquakes happen?',
          answer: 'Where plates meet',
          wrong: ['In the middle of plates', 'Only in deserts', 'Only near the North Pole'],
        },
      ],
    ],
  },
  {
    id: 'vq-plate-moves',
    unitId: 'vq-inside',
    title: 'How plates move',
    teach: [
      'Plates can pull apart, push together, or slide past each other.',
      'When they push together, the land crumples up into mountains. That is how the Himalayas were made.',
      'When they pull apart, melted rock rises up to fill the gap.',
    ],
    visual: { type: 'earth', scene: 'plates-together' },
    asks: [
      PLATE_SCENES.map((p) => ({
        prompt: 'What are these two plates doing?',
        answer: p.answer,
        wrong: PLATE_MOVES,
        visual: { type: 'earth', scene: p.scene } as Visual,
      })),
      [
        {
          prompt: 'What can happen when two plates push together?',
          answer: 'Mountains form',
          wrong: ['A lake dries up', 'The rain stops', 'The moon gets bigger'],
        },
      ],
      [
        {
          prompt: 'Which mountains were made by India pushing into the rest of Asia?',
          answer: 'The Himalayas',
          wrong: ['The Andes', 'The Alps', 'The Appalachians'],
        },
      ],
    ],
  },

  // ── Volcanoes ──────────────────────────────────────────────────
  {
    id: 'vq-volcano',
    unitId: 'vq-volcanoes',
    title: 'Volcanoes',
    teach: [
      "A volcano is an opening in Earth's crust where melted rock comes out.",
      'Under the ground, melted rock is called magma. When it pours out, it is called lava.',
      'Lava is hotter than any oven, over 1,000 degrees!',
    ],
    visual: { type: 'earth', scene: 'volcano' },
    asks: [
      [
        {
          prompt: 'What is melted rock called when it pours out of a volcano?',
          answer: 'Lava',
          wrong: ['Magma', 'Mud', 'Ice'],
          visual: { type: 'earth', scene: 'volcano' },
        },
      ],
      [
        {
          prompt: 'What is melted rock called while it is still under the ground?',
          answer: 'Magma',
          wrong: ['Lava', 'Sand', 'Crust'],
        },
      ],
      [
        {
          prompt: 'What is a volcano?',
          answer: 'An opening where melted rock comes out',
          wrong: ['A mountain made of ice', 'A very deep lake', 'A giant cave for bats'],
        },
      ],
    ],
  },
  {
    id: 'vq-ring',
    unitId: 'vq-volcanoes',
    title: 'The Ring of Fire',
    teach: [
      'The Ring of Fire is a giant horseshoe of volcanoes around the Pacific Ocean.',
      "About three out of every four of the world's volcanoes are on it, and most big earthquakes happen there too.",
      'Japan, Indonesia, Chile and the west coast of the United States are on the Ring of Fire.',
    ],
    visual: RING_VISUAL,
    asks: [
      [
        {
          prompt: 'Which ocean does the Ring of Fire go around?',
          answer: 'The Pacific Ocean',
          wrong: ['The Atlantic Ocean', 'The Indian Ocean', 'The Arctic Ocean'],
          visual: RING_VISUAL,
        },
      ],
      [
        {
          prompt: 'Which of these countries is on the Ring of Fire?',
          answer: RING_COUNTRIES,
          wrong: NOT_RING,
        },
      ],
      [
        {
          prompt: 'Where do most of the biggest earthquakes happen?',
          answer: 'On the Ring of Fire',
          wrong: ['In the Sahara', 'At the North Pole', 'In the middle of Australia'],
        },
        {
          prompt: 'Which of these countries is on the Ring of Fire?',
          answer: RING_COUNTRIES,
          wrong: NOT_RING,
        },
      ],
    ],
  },
  {
    id: 'vq-hawaii',
    unitId: 'vq-volcanoes',
    title: 'Hawaii',
    teach: [
      'The islands of Hawaii were made by volcanoes, one eruption at a time.',
      'Lava piled up on the ocean floor until it grew tall enough to poke out of the sea.',
      'Kilauea, on the Big Island, is one of the most active volcanoes on Earth.',
    ],
    visual: { type: 'world', box: [-161, 23, -154, 18], at: [-155.3, 19.4], style: 'point', center: -160 },
    asks: [
      [{ prompt: 'How were the islands of Hawaii made?', answer: 'By volcanoes', wrong: ['By glaciers', 'By rivers', 'By people'] }],
      [{ prompt: 'Which U.S. state is made of volcanic islands?', answer: 'Hawaii', wrong: ['Florida', 'Kansas', 'Ohio'] }],
      [
        {
          prompt: 'Kilauea is one of the most active volcanoes on Earth. Which state is it in?',
          answer: 'Hawaii',
          wrong: ['Alaska', 'Washington', 'California'],
        },
      ],
    ],
  },
  {
    id: 'vq-iceland',
    unitId: 'vq-volcanoes',
    title: 'Iceland',
    teach: [
      'Iceland sits right on a crack where two plates are pulling apart.',
      'It has many volcanoes, and hot water bubbles up out of the ground.',
      'People there use that heat from under the ground to warm their homes.',
    ],
    visual: { type: 'world', box: [-26, 67, -12, 62], at: [-19, 64.9], style: 'point' },
    asks: [
      [
        {
          prompt: 'Why does Iceland have so many volcanoes?',
          answer: 'Two plates are pulling apart under it',
          wrong: ['It is near the equator', 'It is very flat', 'It gets lots of rain'],
        },
      ],
      [
        {
          prompt: 'Which island country in the Atlantic has many volcanoes and hot springs?',
          answer: 'Iceland',
          wrong: ['Ireland', 'Madagascar', 'Cuba'],
        },
      ],
      [
        {
          prompt: 'How do people in Iceland use the heat from under the ground?',
          answer: 'To warm their homes',
          wrong: ['To make ice', 'To make snow', 'To light the stars'],
        },
      ],
    ],
  },
  {
    id: 'vq-st-helens',
    unitId: 'vq-volcanoes',
    title: 'Mount St. Helens',
    teach: [
      'Mount St. Helens is a volcano in Washington state.',
      'In 1980 it erupted so hard that the top of the mountain blew away.',
      'It is part of the Ring of Fire.',
    ],
    visual: { type: 'world', box: [-126, 49.5, -116, 44], at: [-122.18, 46.2], style: 'point' },
    asks: [
      [{ prompt: 'Mount St. Helens is a volcano in which state?', answer: 'Washington', wrong: ['Texas', 'Florida', 'Ohio'] }],
      [
        {
          prompt: 'What happened when Mount St. Helens erupted in 1980?',
          answer: 'The top of the mountain blew away',
          wrong: ['It turned into a lake', 'It grew twice as tall', 'Nothing at all'],
        },
      ],
      [
        {
          prompt: 'Mount St. Helens is part of which giant ring of volcanoes?',
          answer: 'The Ring of Fire',
          wrong: ['The Ring of Ice', 'The Circle of Smoke', 'Tornado Alley'],
        },
      ],
    ],
  },
  {
    id: 'vq-vesuvius',
    unitId: 'vq-volcanoes',
    title: 'Mount Vesuvius',
    teach: [
      'Mount Vesuvius is a volcano in Italy.',
      'Almost 2,000 years ago it erupted and buried the Roman town of Pompeii in ash.',
      "Today people can walk along Pompeii's old streets and see how the Romans lived.",
    ],
    visual: { type: 'world', box: [8, 46, 19, 37], at: [14.43, 40.82], style: 'point' },
    asks: [
      [{ prompt: 'Mount Vesuvius is a volcano in which country?', answer: 'Italy', wrong: ['France', 'Spain', 'Poland'] }],
      [{ prompt: 'Which Roman town did Mount Vesuvius bury in ash?', answer: 'Pompeii', wrong: ['Paris', 'London', 'Athens'] }],
      [
        {
          prompt: 'About how long ago did Mount Vesuvius bury Pompeii?',
          answer: 'About 2,000 years ago',
          wrong: ['Last year', 'About 100 years ago', 'A million years ago'],
        },
      ],
    ],
  },

  // ── Earthquakes ────────────────────────────────────────────────
  {
    id: 'vq-quake',
    unitId: 'vq-quakes',
    title: 'Earthquakes',
    teach: [
      'An earthquake happens when plates that are stuck together suddenly slip.',
      'The ground shakes, usually for less than a minute.',
      'Most earthquakes are too small to feel, but big ones can knock buildings down.',
    ],
    visual: { type: 'earth', scene: 'plates-slide' },
    asks: [
      [{ prompt: 'What happens in an earthquake?', answer: 'The ground shakes', wrong: ['The sky turns green', 'It snows', 'The ocean freezes'] }],
      [{ prompt: 'What causes an earthquake?', answer: 'Plates suddenly slipping', wrong: ['Thunder', 'Heavy rain', 'The moon'] }],
      [
        {
          prompt: 'Are most earthquakes big enough to feel?',
          answer: 'No, most are too small to feel',
          wrong: ['Yes, every one', 'Yes, but only at night'],
        },
      ],
    ],
  },
  {
    id: 'vq-san-andreas',
    unitId: 'vq-quakes',
    title: 'The San Andreas Fault',
    teach: [
      'The San Andreas Fault is a long crack in California where two plates slide past each other.',
      'That is why California has many earthquakes.',
      'A crack in the crust where plates move is called a fault.',
    ],
    visual: {
      type: 'world',
      box: [-126, 42, -113, 31],
      line: [[-124.3, 40.3], [-123.7, 39], [-122.8, 38], [-122.4, 37.6], [-121.5, 36.8], [-120.5, 35.9], [-119.5, 35], [-118.6, 34.8], [-117.5, 34.3], [-116.3, 33.6], [-115.6, 33.1]],
      style: 'range',
    },
    asks: [
      [{ prompt: 'Which state has the San Andreas Fault?', answer: 'California', wrong: ['Florida', 'Georgia', 'Iowa'] }],
      [
        {
          prompt: 'What are the two plates doing at the San Andreas Fault?',
          answer: 'Sliding past each other',
          wrong: PLATE_MOVES,
        },
      ],
      [
        {
          prompt: 'What do we call a long crack in the crust where plates move?',
          answer: 'A fault',
          wrong: ['A valley', 'A canyon', 'A river'],
        },
      ],
    ],
  },
  {
    id: 'vq-japan',
    unitId: 'vq-quakes',
    title: 'Japan',
    teach: [
      'Japan sits where four plates meet, so it has many earthquakes and volcanoes.',
      'Many buildings there are made to sway safely when the ground shakes.',
      "Mount Fuji, Japan's tallest mountain, is a volcano.",
    ],
    visual: { type: 'world', box: [128, 46, 146, 30], at: [138.73, 35.36], style: 'point' },
    asks: [
      [
        {
          prompt: 'Which country in Asia has many earthquakes because it sits where plates meet?',
          answer: 'Japan',
          wrong: ['Mongolia', 'Kazakhstan', 'Saudi Arabia'],
        },
      ],
      [
        {
          prompt: "Mount Fuji, Japan's tallest mountain, is what kind of mountain?",
          answer: 'A volcano',
          wrong: ['A mountain of ice', 'A sand dune', 'A hill made by people'],
        },
      ],
      [
        {
          prompt: 'How are many buildings in Japan made safe for earthquakes?',
          answer: 'They are built to sway',
          wrong: ['They are made of paper', 'They have no doors', 'They float on water'],
        },
      ],
    ],
  },
  {
    id: 'vq-tsunami',
    unitId: 'vq-quakes',
    title: 'Tsunamis',
    teach: [
      'When an earthquake happens under the ocean, it can push up giant waves called a tsunami.',
      'If you are at the beach and the ground shakes hard, or the sea suddenly pulls far back, go to high ground fast.',
    ],
    visual: { type: 'scene', items: ['🌊', '🌊', '🏖️', '⛰️'], sky: '#cfe9ff', ground: '#e9d8a6' },
    asks: [
      [
        {
          prompt: 'What are giant waves made by an earthquake under the ocean called?',
          answer: 'A tsunami',
          wrong: ['A hurricane', 'A tornado', 'A typhoon'],
        },
      ],
      [
        {
          prompt: 'You are at the beach and the ground shakes hard. Where should you go?',
          answer: 'To high ground',
          wrong: ['Into the water', 'Under a beach umbrella', 'To the edge of the sea'],
        },
      ],
      [
        {
          prompt: 'What can cause a tsunami?',
          answer: 'An earthquake under the ocean',
          wrong: ['A strong wind on land', 'A full moon', 'A rainstorm'],
        },
      ],
    ],
  },
  {
    id: 'vq-drop-cover',
    unitId: 'vq-quakes',
    title: 'Drop, cover, hold on',
    teach: [
      'If you feel an earthquake, remember: drop, cover and hold on.',
      'Drop to your hands and knees. Cover your head under a strong table. Hold on until the shaking stops.',
    ],
    visual: { type: 'scene', items: ['🧎', '🪑', '✋'], sky: '#f3efe6', ground: '#d8c3a5' },
    asks: [
      [
        {
          prompt: 'What should you do when you feel an earthquake?',
          answer: 'Drop, cover and hold on',
          wrong: ['Run outside fast', 'Stand by a window', 'Jump up and down'],
        },
      ],
      [
        {
          prompt: 'Where is a good place to take cover in an earthquake?',
          answer: 'Under a strong table',
          wrong: ['Next to a window', 'On top of a bookshelf', 'Out on a balcony'],
        },
      ],
      [
        {
          prompt: 'When can you stop holding on in an earthquake?',
          answer: 'When the shaking stops',
          wrong: ['Right away', 'After one second', 'When you hear thunder'],
        },
      ],
    ],
  },
]

export const VOLCANO_CONCEPTS = CONCEPTS
export const VOLCANO_ITEMS: TrackItem[] = CONCEPTS.map((c) => conceptItem('volcanoes', c))
