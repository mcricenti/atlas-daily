/**
 * Which lessons have a simulation to play with, what the child is asked to do
 * in it, and what it shows. The simulations themselves are in
 * src/components/sims; a teaching card and the Play lab both start one from here.
 */
import type { ClimatePlace, MadeBiome } from '../../lib/sims'
import type { Dir, KeySymbol, LonLat, TrackId } from './types'

export type GridGoal = 'equator' | 'prime' | 'latitude' | 'longitude' | 'south' | 'west' | 'pole' | 'coords'

/** One leg of a trip from where something grows to the store. */
export type TripStop = { at: LonLat; icon: string; text: string }

export type SimSpec =
  | { sim: 'spin'; goal: 'day-night' | 'whole-day' | 'sunrise' | 'midnight-sun' }
  | { sim: 'year'; goal: 'around' | 'summer' | 'south-summer' }
  | { sim: 'star' }
  | { sim: 'moon' }
  | { sim: 'sun-angle'; goal: 'hot' | 'cold' }
  | { sim: 'zones'; map: 'world' | 'us' }
  | { sim: 'climate'; place: ClimatePlace }
  | { sim: 'tools' }
  | { sim: 'water'; goal: 'rain' | 'snow' }
  | { sim: 'climb' }
  | { sim: 'thunder' }
  | { sim: 'hurricane' }
  | { sim: 'tornado' }
  | { sim: 'drill' }
  | { sim: 'plates'; mode: 'apart' | 'together' | 'slide'; all?: boolean }
  | { sim: 'volcano'; kind: 'land' | 'island' }
  | { sim: 'ring' }
  | { sim: 'shake-table' }
  | { sim: 'tsunami' }
  | { sim: 'safe' }
  | { sim: 'compass'; dir: Dir }
  | { sim: 'map-maker'; symbol: KeySymbol }
  | { sim: 'grid'; goal: GridGoal }
  | { sim: 'river-maker' }
  | { sim: 'ride'; cardId: string }
  | { sim: 'trip'; stops: TripStop[]; box: [number, number, number, number]; center?: number }
  | { sim: 'rain-shadow' }
  | { sim: 'biome'; target: MadeBiome }

export type SimUse = {
  spec: SimSpec
  /** What to do, in words a child can hear once and start */
  goal: string
  /** What it just showed */
  done: string
  /** Keep the lesson's own picture (a map of the place) above the simulation */
  keepPicture?: boolean
}

const STORE: LonLat = [-90, 38]
const PACIFIC = -160

function trip(
  goal: string,
  done: string,
  stops: TripStop[],
  box: [number, number, number, number] = [-130, 60, 60, -40],
  center = 0,
): SimUse {
  return { spec: { sim: 'trip', stops, box, center }, goal, done }
}

const DESERT_DAYS: SimUse = {
  spec: { sim: 'climate', place: 'desert' },
  goal: 'Watch a whole month of weather in the desert. How many rainy days do you get?',
  done: 'Almost every day was dry. That is a desert!',
  keepPicture: true,
}

function shadow(name: string, wall: string): SimUse {
  return {
    spec: { sim: 'rain-shadow' },
    goal: 'Make the mountains tall. What happens to the land behind them?',
    done: `Tall mountains stop the rain clouds, so the land behind gets very dry. ${wall} help keep the ${name} dry.`,
    keepPicture: true,
  }
}

function direction(dir: Dir, word: string): SimUse {
  return {
    spec: { sim: 'compass', dir },
    goal: `The treasure is ${word}. Tap the compass to walk there!`,
    done: `You went ${word} and found it!`,
  }
}

function key(symbol: KeySymbol, name: string): SimUse {
  return {
    spec: { sim: 'map-maker', symbol },
    goal: `Make your own map. Put ${name} on it, then look at the real view.`,
    done: 'You made a map! Each little picture stands for something real.',
  }
}

function biome(target: MadeBiome, name: string, done: string): SimUse {
  return { spec: { sim: 'biome', target }, goal: `Change the heat and the rain until you grow ${name}.`, done }
}

const ride = (cardId: string, goal: string, done: string): SimUse => ({ spec: { sim: 'ride', cardId }, goal, done })
const sail = (cardId: string, name: string, done: string) =>
  ride(cardId, `Drag the boat all the way down the ${name}, to where it ends.`, done)
const hike = (cardId: string, name: string, done: string) =>
  ride(cardId, `Drag the hiker all the way along the ${name}.`, done)

/** Teaching card id → its simulation. */
export const SIM_FOR_CARD: Record<string, SimUse> = {
  // ── Earth in space ─────────────────────────────────────────────
  'sp-spin': {
    spec: { sim: 'spin', goal: 'whole-day' },
    goal: 'Drag Earth to spin it all the way around, once.',
    done: 'One whole spin is one whole day!',
  },
  'sp-day-side': {
    spec: { sim: 'spin', goal: 'day-night' },
    goal: 'Spin Earth until it is night at the red dot. Then make it day again.',
    done: 'Facing the sun it is day. Facing away it is night.',
  },
  'sp-sunrise': {
    spec: { sim: 'spin', goal: 'sunrise' },
    goal: 'Spin Earth and let go when the sun is just coming up at the red dot.',
    done: 'Good morning! Earth turned toward the east, so the sun came up in the east.',
  },
  'sp-orbit': {
    spec: { sim: 'year', goal: 'around' },
    goal: 'Drag Earth all the way around the sun.',
    done: 'Once around the sun is one whole year. Happy birthday, everyone!',
  },
  'sp-sun-star': {
    spec: { sim: 'star' },
    goal: 'Fly the rocket to that tiny star. What happens as you get close?',
    done: 'Up close, the tiny star is as big as a sun! Our sun is a star that is close to us.',
  },
  'sp-moon': {
    spec: { sim: 'moon' },
    goal: 'Drag the moon around Earth until you make a full moon.',
    done: 'A full moon! The sun is lighting up the whole side that faces us.',
  },
  'sp-tilt': {
    spec: { sim: 'year', goal: 'summer' },
    goal: 'Drag Earth until it is summer in the United States. Which way does the top lean?',
    done: 'The top half is leaning toward the sun, so it is summer there.',
  },
  'sp-opposite': {
    spec: { sim: 'year', goal: 'south-summer' },
    goal: 'Drag Earth until it is summer in Australia. What season is it in the United States?',
    done: 'Summer in Australia and winter in the United States, at the same time!',
  },
  'sp-equator': {
    spec: { sim: 'sun-angle', goal: 'hot' },
    goal: 'Move the house up and down Earth. Find the hottest place.',
    done: 'The hottest place is the equator, where the sun shines almost straight down.',
  },
  'sp-midnight-sun': {
    spec: { sim: 'spin', goal: 'midnight-sun' },
    goal: 'It is June. Spin Earth all the way around and watch the dot near the North Pole.',
    done: 'The dot never went into the dark! That is the midnight sun. Now try December.',
  },
  'sp-zones': {
    spec: { sim: 'zones', map: 'world' },
    goal: 'Drag the sun until it is lunchtime, 12 noon, in New York. What are kids in California doing?',
    done: 'Noon in New York is only 9 in the morning in California. The sun gets there later.',
  },
  'sp-us-zones': {
    spec: { sim: 'zones', map: 'us' },
    goal: 'Move the clocks until it is 3 o’clock in the Eastern time zone. What time is it in the others?',
    done: 'Each zone going west is one hour earlier: 3, 2, 1, 12.',
  },

  // ── Weather & climate ──────────────────────────────────────────
  'wc-weather-climate': {
    spec: { sim: 'climate', place: 'rainforest' },
    goal: 'Each tap is one day of weather. Fill a whole month to see the climate.',
    done: 'One day is weather. All the days together show the climate.',
  },
  'wc-tools': {
    spec: { sim: 'tools' },
    goal: 'Change the sun, the rain and the wind. Watch what each tool does.',
    done: 'The thermometer shows heat, the rain gauge shows rain, and the wind vane shows the wind.',
  },
  'wc-water-cycle': {
    spec: { sim: 'water', goal: 'rain' },
    goal: 'Turn up the sun until enough water rises to make it rain.',
    done: 'The sun lifted the water, the cloud filled up, and it fell as rain. Then it starts again!',
  },
  'wc-snow': {
    spec: { sim: 'water', goal: 'snow' },
    goal: 'Make the air freezing cold, then fill the cloud. What falls down?',
    done: 'Below freezing, the cloud makes snow instead of rain.',
  },
  'wc-tropical': {
    spec: { sim: 'sun-angle', goal: 'hot' },
    goal: 'Move the house to the place with a tropical climate, hot all year.',
    done: 'Near the equator the sun shines almost straight down, so it is hot all year.',
  },
  'wc-dry': { ...DESERT_DAYS, done: 'Almost every day was dry. That is a dry climate!', keepPicture: false },
  'wc-temperate': {
    spec: { sim: 'climate', place: 'seasons' },
    goal: 'Watch a whole month of weather here. Do you get a mix?',
    done: 'Some sun, some rain, some wind: a mix of weather, and four seasons too.',
  },
  'wc-polar': {
    spec: { sim: 'sun-angle', goal: 'cold' },
    goal: 'Move the house to the coldest place on Earth. Look at the sunlight there.',
    done: 'At the poles the sunlight is low and spread out, so it stays freezing.',
  },
  'wc-mountain': {
    spec: { sim: 'climb' },
    goal: 'Drag the climber to the top of Mount Kilimanjaro. Watch the thermometer.',
    done: 'It got colder all the way up, with snow at the top, even near the equator!',
  },
  'wc-thunder': {
    spec: { sim: 'thunder' },
    goal: 'Tap for lightning. Count the seconds until you hear the boom.',
    done: 'You see the flash first because light is faster. Every 5 seconds means 1 mile away.',
  },
  'wc-hurricane': {
    spec: { sim: 'hurricane' },
    goal: 'Drag the storm over warm water until it is huge. Then drag it over land.',
    done: 'Warm water makes a hurricane grow. Over land it runs out of power and fades.',
  },
  'wc-tornado': {
    spec: { sim: 'tornado' },
    goal: 'Make the storm cloud spin faster until the funnel reaches the ground.',
    done: 'When the spinning air touches the ground, it is a tornado!',
  },

  // ── Volcanoes & earthquakes ────────────────────────────────────
  'vq-layers': {
    spec: { sim: 'drill' },
    goal: 'Drag the digger down to the very middle of Earth. What do you go through?',
    done: 'Crust, mantle, core: you made it to the very middle!',
  },
  'vq-plates': {
    spec: { sim: 'plates', mode: 'apart', all: true },
    goal: 'Try all three ways that plates can move. What happens each time?',
    done: 'Plates can pull apart, push together or slide past. Most volcanoes and earthquakes happen where they meet.',
  },
  'vq-plate-moves': {
    spec: { sim: 'plates', mode: 'together' },
    goal: 'Push the two plates together. What happens to the land?',
    done: 'The land crumpled up into mountains, just like the Himalayas.',
  },
  'vq-volcano': {
    spec: { sim: 'volcano', kind: 'land' },
    goal: 'Hold the button to push up the magma until the volcano erupts!',
    done: 'Magma under the ground, lava on the outside. The mountain grew a little taller, too.',
  },
  'vq-ring': {
    spec: { sim: 'ring' },
    goal: 'Tap each sleeping volcano to wake it up. What shape do they make?',
    done: 'Most of them sit in a giant ring around the Pacific Ocean: the Ring of Fire!',
  },
  'vq-hawaii': {
    spec: { sim: 'volcano', kind: 'island' },
    goal: 'This volcano is under the sea. Make it erupt again and again to build an island!',
    done: 'Lava piled up until it poked out of the sea. That is how Hawaii was made!',
    keepPicture: true,
  },
  'vq-iceland': {
    spec: { sim: 'plates', mode: 'apart' },
    goal: 'Pull the two plates apart, like under Iceland. What comes up?',
    done: 'Hot melted rock rose up to fill the gap and made new land.',
    keepPicture: true,
  },
  'vq-quake': {
    spec: { sim: 'plates', mode: 'slide' },
    goal: 'Pull the bottom plate sideways. It is stuck! Keep pulling and see what happens.',
    done: 'The plates were stuck, then slipped all at once. That is an earthquake!',
  },
  'vq-san-andreas': {
    spec: { sim: 'plates', mode: 'slide' },
    goal: 'Pull one plate past the other, like at the San Andreas Fault. Watch the fence!',
    done: 'The plates slipped past each other, and the fence does not line up any more.',
    keepPicture: true,
  },
  'vq-japan': {
    spec: { sim: 'shake-table' },
    goal: 'Shake the ground harder and harder. Which building stays safe?',
    done: 'The stiff building cracked. The one made to sway stayed safe, like many in Japan.',
    keepPicture: true,
  },
  'vq-tsunami': {
    spec: { sim: 'tsunami' },
    goal: 'Shake the sea floor. When the sea pulls back, drag the kid to high ground, fast!',
    done: 'Safe! When the sea pulls far back, go to high ground right away.',
  },
  'vq-drop-cover': {
    spec: { sim: 'safe' },
    goal: 'The ground is going to shake. Drop, cover, and hold on until it stops!',
    done: 'Drop, cover, hold on. You knew just what to do!',
  },

  // ── Map skills ─────────────────────────────────────────────────
  'ms-dir-n': direction('N', 'north'),
  'ms-dir-e': direction('E', 'east'),
  'ms-dir-s': direction('S', 'south'),
  'ms-dir-w': direction('W', 'west'),
  'ms-dir-ne': direction('NE', 'northeast'),
  'ms-dir-se': direction('SE', 'southeast'),
  'ms-dir-sw': direction('SW', 'southwest'),
  'ms-dir-nw': direction('NW', 'northwest'),
  'ms-key-mountain': key('mountain', 'mountains'),
  'ms-key-river': {
    spec: { sim: 'river-maker' },
    goal: 'Rub the land to build a mountain. Watch where the rain runs!',
    done: 'Water always runs downhill, so rivers run from high land to low land. Most end at the sea.',
    keepPicture: true,
  },
  'ms-key-lake': key('lake', 'a lake'),
  'ms-key-forest': key('forest', 'a forest'),
  'ms-key-city': key('city', 'a city'),
  'ms-key-capital': key('capital', 'a capital city'),
  'ms-key-road': key('road', 'a road'),
  'ms-key-border': key('border', 'a border'),
  'ms-ll-equator': {
    spec: { sim: 'grid', goal: 'equator' },
    goal: 'Drag the dot onto the equator. What number is the latitude there?',
    done: 'On the equator, the latitude is zero.',
  },
  'ms-ll-prime': {
    spec: { sim: 'grid', goal: 'prime' },
    goal: 'Drag the dot onto the prime meridian. What number is the longitude there?',
    done: 'On the prime meridian, the longitude is zero.',
  },
  'ms-ll-latitude': {
    spec: { sim: 'grid', goal: 'latitude' },
    goal: 'Drag the dot up to 60 degrees north. Which number changes as you go up?',
    done: 'Going up and down the map changes the latitude.',
  },
  'ms-ll-longitude': {
    spec: { sim: 'grid', goal: 'longitude' },
    goal: 'Drag the dot across to 120 degrees west. Which number changes as you go across?',
    done: 'Going across the map changes the longitude.',
  },
  'ms-ll-ns': {
    spec: { sim: 'grid', goal: 'south' },
    goal: 'Drag the dot into the Southern Hemisphere. When does the N turn into an S?',
    done: 'Below the equator, N turns into S. That is the Southern Hemisphere.',
  },
  'ms-ll-ew': {
    spec: { sim: 'grid', goal: 'west' },
    goal: 'Drag the dot into the Western Hemisphere. When does the E turn into a W?',
    done: 'Past the prime meridian, E turns into W. That is the Western Hemisphere.',
  },
  'ms-ll-poles': {
    spec: { sim: 'grid', goal: 'pole' },
    goal: 'Drag the dot up to the North Pole. How big does the latitude get?',
    done: 'The North Pole is at 90 degrees north. You can’t go any higher!',
  },
  'ms-ll-coords': {
    spec: { sim: 'grid', goal: 'coords' },
    goal: 'Drag the dot to 30 degrees north, 60 degrees west.',
    done: 'You found it! Latitude and longitude are an address for any spot on Earth.',
  },

  // ── Rivers, mountains & biomes ─────────────────────────────────
  'pg-nile': sail('pg-nile', 'Nile', 'From Uganda north to the Mediterranean Sea. That was a long trip!'),
  'pg-amazon': sail('pg-amazon', 'Amazon', 'From Peru all the way across Brazil to the Atlantic Ocean!'),
  'pg-mississippi': sail('pg-mississippi', 'Mississippi', 'From Minnesota, past ten states, to the Gulf of Mexico!'),
  'pg-yangtze': sail('pg-yangtze', 'Yangtze', 'All the way across China, from the high mountains to the sea!'),
  'pg-ganges': sail('pg-ganges', 'Ganges', 'From the Himalayas, across India and Bangladesh, to the Bay of Bengal!'),
  'pg-danube': sail('pg-danube', 'Danube', 'Ten countries on one river, all the way to the Black Sea!'),
  'pg-congo': sail('pg-congo', 'Congo', 'You curved through the rainforest and crossed the equator twice!'),
  'pg-volga': sail('pg-volga', 'Volga', 'Through Russia, south to the Caspian Sea!'),
  'pg-rockies': hike('pg-rockies', 'Rocky Mountains', 'From Canada down into the United States!'),
  'pg-appalachians': hike('pg-appalachians', 'Appalachian Mountains', 'All the way up the eastern side of the United States!'),
  'pg-andes': hike('pg-andes', 'Andes', 'Seven countries, down the whole side of South America!'),
  'pg-alps': hike('pg-alps', 'Alps', 'You curved right across the middle of Europe!'),
  'pg-himalayas': hike('pg-himalayas', 'Himalayas', 'You crossed the highest mountains on Earth!'),
  'pg-urals': hike('pg-urals', 'Ural Mountains', 'You walked the line between Europe and Asia!'),
  'pg-atlas': hike('pg-atlas', 'Atlas Mountains', 'Morocco, Algeria and Tunisia, right across northwest Africa!'),
  'pg-sahara': DESERT_DAYS,
  'pg-arabian': DESERT_DAYS,
  'pg-kalahari': DESERT_DAYS,
  'pg-gobi': shadow('Gobi', 'The Himalayas'),
  'pg-atacama': shadow('Atacama', 'The Andes'),
  'pg-mojave': shadow('Mojave', 'The Sierra Nevada mountains'),
  'pg-biome-rainforest': biome('rainforest', 'a rainforest', 'Lots of heat and lots of rain make a rainforest!'),
  'pg-biome-desert': biome('desert', 'a desert', 'With almost no rain, you get a desert. Some are hot and some are cold!'),
  'pg-biome-grassland': biome('grassland', 'a grassland', 'Not enough rain for a forest, but plenty for grass!'),
  'pg-biome-tundra': biome('tundra', 'the tundra', 'It is too cold for trees, so only low plants grow. That is the tundra!'),
  'pg-biome-taiga': biome('taiga', 'the taiga', 'Cold, with enough rain and snow for pine trees. That is the taiga!'),
  'pg-biome-polar': biome('polar', 'polar ice', 'When it is freezing all year, the snow never melts. That makes polar ice!'),

  // ── Where things come from ─────────────────────────────────────
  'wf-chocolate': trip(
    'Drag along the line from the cacao farm to your store. Watch the beans turn into chocolate!',
    'From a cacao tree in West Africa to a chocolate bar at your store!',
    [
      { at: [-5.5, 7.5], icon: '🌳', text: 'Cacao pods grow on trees in Ivory Coast' },
      { at: [-30, 22], icon: '🫘', text: 'The beans are dried and shipped' },
      { at: STORE, icon: '🍫', text: 'A factory makes the beans into chocolate' },
    ],
  ),
  'wf-vanilla': trip(
    'Drag along the line from Madagascar to your store. What will the vanilla turn into?',
    'From an orchid on Madagascar to your ice cream!',
    [
      { at: [47, -19], icon: '🌸', text: 'Vanilla pods grow on an orchid in Madagascar' },
      { at: [5, -25], icon: '🫛', text: 'The pods are dried and shipped' },
      { at: STORE, icon: '🍦', text: 'Vanilla ice cream!' },
    ],
    [-130, 60, 70, -40],
  ),
  'wf-maple': trip(
    'Drag along the line from the maple trees to your store.',
    'From a maple tree to your pancakes!',
    [
      { at: [-72.6, 44.3], icon: '🍁', text: 'Sap drips from maple trees in Vermont' },
      { at: [-79, 42], icon: '🪣', text: 'The sap is boiled until it is thick and sweet' },
      { at: STORE, icon: '🥞', text: 'Syrup for your pancakes!' },
    ],
    [-100, 52, -62, 32],
  ),
  'wf-banana': trip(
    'Drag along the line, north to your store. Watch the bananas get ripe on the way!',
    'Picked green, and ripe by the time they reach your store!',
    [
      { at: [-90.5, 15.5], icon: '🌴', text: 'Bananas are picked green in Guatemala' },
      { at: [-88, 25], icon: '🚢', text: 'They ride north on a ship, getting ripe' },
      { at: STORE, icon: '🍌', text: 'Yellow bananas at your store!' },
    ],
    [-120, 45, -60, -10],
  ),
  'wf-oranges': trip(
    'Drag along the line from the orange trees in Brazil to your store.',
    'Much of the world’s orange juice starts in Brazil!',
    [
      { at: [-48, -21], icon: '🍊', text: 'Oranges grow on trees in sunny Brazil' },
      { at: [-45, 8], icon: '🚢', text: 'They are squeezed, and the juice is shipped' },
      { at: STORE, icon: '🧃', text: 'Orange juice for breakfast!' },
    ],
  ),
  'wf-avocado': trip(
    'Drag along the line from the avocado trees in Mexico to your store.',
    'Just across the border, from Mexico to your store!',
    [
      { at: [-102, 19.5], icon: '🌳', text: 'Avocados grow on trees in Mexico' },
      { at: [-99.5, 27.5], icon: '🚚', text: 'Trucks carry them across the border' },
      { at: STORE, icon: '🥑', text: 'Avocados at your store!' },
    ],
    [-125, 45, -80, 12],
  ),
  'wf-rice': trip(
    'Drag the rice from the flooded field to a dinner table in the city.',
    'From a flooded field to a bowl of rice!',
    [
      { at: [113, 28], icon: '🌾', text: 'Rice grows in flooded fields in China' },
      { at: [114, 34], icon: '🚚', text: 'The grains are dried and trucked to the city' },
      { at: [116.4, 39.9], icon: '🍚', text: 'A bowl of rice in Beijing!' },
    ],
    [92, 48, 134, 18],
  ),
  'wf-coffee': trip(
    'Drag along the line from Brazil. Watch the red berries turn into coffee!',
    'From a little red berry in Brazil to a grown-up’s cup!',
    [
      { at: [-45, -19], icon: '🍒', text: 'Coffee berries grow in Brazil' },
      { at: [-45, 8], icon: '🫘', text: 'The seeds inside are dried and shipped' },
      { at: STORE, icon: '☕', text: 'Roasted brown and made into coffee!' },
    ],
  ),
  'wf-tea': trip(
    'Drag along the line from the tea fields in China to the United Kingdom.',
    'From leaves in China to a cup of tea in the United Kingdom!',
    [
      { at: [118, 28], icon: '🌿', text: 'Tea leaves are picked in China' },
      { at: [60, 8], icon: '🍃', text: 'The leaves are dried and shipped' },
      { at: [-1.5, 52.5], icon: '🫖', text: 'Teatime in the United Kingdom!' },
    ],
    [-25, 65, 135, -15],
  ),
  'wf-tshirt': trip(
    'Drag along the line from the cotton field to the factory, then to your store.',
    'Your T-shirt may have traveled halfway around the world!',
    [
      { at: [78, 21], icon: '☁️', text: 'Fluffy cotton grows in India' },
      { at: [90.4, 23.7], icon: '🧵', text: 'It is made into cloth and sewn in Bangladesh' },
      { at: STORE, icon: '👕', text: 'A T-shirt at your store!' },
    ],
    [65, 55, -65, -5],
    PACIFIC,
  ),
  'wf-wool': trip(
    'Drag along the line from the sheep farm in Australia to your store.',
    'From a sheep’s haircut to your warm sweater!',
    [
      { at: [147, -33], icon: '🐑', text: 'Sheep get a haircut in Australia' },
      { at: [121, 31], icon: '🧶', text: 'It is spun into yarn, often in China' },
      { at: STORE, icon: '🧣', text: 'Something warm to wear!' },
    ],
    [110, 55, -70, -50],
    PACIFIC,
  ),
  'wf-phone': trip(
    'Drag along the line from the mine, to the factory, to your store.',
    'A phone is made of parts from all over the world!',
    [
      { at: [-69, -23], icon: '⛏️', text: 'Metals are dug out of mines in Chile' },
      { at: [114, 23], icon: '🏭', text: 'Factories in China put the phone together' },
      { at: STORE, icon: '📱', text: 'A phone at your store!' },
    ],
    [90, 60, -60, -45],
    PACIFIC,
  ),
}

/** The Play lab: every simulation once, to come back to any time. */
export type LabEntry = {
  /** Card whose simulation it is */
  cardId: string
  title: string
  icon: string
  /** Hidden on the starter path, like the lesson it belongs to */
  standardOnly?: boolean
}

export const LAB: { track: TrackId; entries: LabEntry[] }[] = [
  {
    track: 'earth-space',
    entries: [
      { cardId: 'sp-day-side', title: 'Day and night', icon: '🌗' },
      { cardId: 'sp-tilt', title: 'Around the year', icon: '🍂' },
      { cardId: 'sp-moon', title: 'Moon maker', icon: '🌙' },
      { cardId: 'sp-equator', title: 'Hot and cold places', icon: '🏠' },
      { cardId: 'sp-midnight-sun', title: 'Midnight sun', icon: '🌞' },
      { cardId: 'sp-sun-star', title: 'Fly to a star', icon: '🚀' },
      { cardId: 'sp-zones', title: 'What time is it there?', icon: '🕒', standardOnly: true },
      { cardId: 'sp-us-zones', title: 'U.S. clocks', icon: '🕰️', standardOnly: true },
    ],
  },
  {
    track: 'weather',
    entries: [
      { cardId: 'wc-water-cycle', title: 'Rain and snow maker', icon: '🌧️' },
      { cardId: 'wc-hurricane', title: 'Hurricane', icon: '🌀' },
      { cardId: 'wc-tornado', title: 'Tornado', icon: '🌪️' },
      { cardId: 'wc-thunder', title: 'Count the thunder', icon: '⚡' },
      { cardId: 'wc-mountain', title: 'Climb Kilimanjaro', icon: '🏔️' },
      { cardId: 'wc-tools', title: 'Weather station', icon: '🌡️' },
      { cardId: 'wc-weather-climate', title: 'A month of weather', icon: '📅' },
    ],
  },
  {
    track: 'volcanoes',
    entries: [
      { cardId: 'vq-volcano', title: 'Volcano', icon: '🌋' },
      { cardId: 'vq-hawaii', title: 'Build an island', icon: '🏝️' },
      { cardId: 'vq-plates', title: 'Moving plates', icon: '🧩' },
      { cardId: 'vq-layers', title: 'Dig to the core', icon: '⛏️' },
      { cardId: 'vq-ring', title: 'Wake the volcanoes', icon: '🔥' },
      { cardId: 'vq-japan', title: 'Shake the buildings', icon: '🏢' },
      { cardId: 'vq-tsunami', title: 'Run for high ground', icon: '🌊' },
      { cardId: 'vq-drop-cover', title: 'Drop, cover, hold on', icon: '✋' },
    ],
  },
  {
    track: 'physical',
    entries: [
      { cardId: 'ms-key-river', title: 'Make a river', icon: '🏞️' },
      { cardId: 'pg-biome-rainforest', title: 'Biome maker', icon: '🌴' },
      { cardId: 'pg-atacama', title: 'Make a desert', icon: '🏜️' },
      { cardId: 'pg-nile', title: 'Sail the Nile', icon: '⛵' },
      { cardId: 'pg-andes', title: 'Hike the Andes', icon: '🥾' },
    ],
  },
  {
    track: 'map-skills',
    entries: [
      { cardId: 'ms-dir-n', title: 'Treasure hunt', icon: '🧭' },
      { cardId: 'ms-key-mountain', title: 'Map maker', icon: '🗺️' },
      { cardId: 'ms-ll-coords', title: 'Find the spot', icon: '🌐', standardOnly: true },
    ],
  },
  {
    track: 'where-from',
    entries: [
      { cardId: 'wf-chocolate', title: 'Chocolate’s trip', icon: '🍫' },
      { cardId: 'wf-banana', title: 'Bananas’ trip', icon: '🍌' },
      { cardId: 'wf-tshirt', title: 'A T-shirt’s trip', icon: '👕' },
    ],
  },
]
