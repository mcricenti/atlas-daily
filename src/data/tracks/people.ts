/**
 * People and cultures: foods, languages, homes and celebrations from the
 * countries a child knows. Each country's card opens once that country has
 * been met in the daily lessons, like flags & capitals.
 *
 * Kept to well-known, kind facts that most people in the country would agree
 * with, and written for children. Every country has many cultures; these are
 * a first taste, not the whole story.
 */
import { getFact } from '../curriculum'
import type { Explorer } from '../../lib/storage'
import { pick, shuffle, withChoices } from './helpers'
import type { Tier, TrackItem, TrackQuestion, TrackUnit } from './types'

export const PEOPLE_UNITS: TrackUnit[] = [
  { id: 'pc-americas', track: 'people', title: 'The Americas', subtitle: 'Canada, Mexico, Brazil and Argentina', icon: '🌮' },
  { id: 'pc-europe', track: 'people', title: 'Europe', subtitle: 'Italy, France, Greece and more', icon: '🥐' },
  { id: 'pc-asia', track: 'people', title: 'Asia', subtitle: 'Japan, China, India and more', icon: '🍣' },
  { id: 'pc-africa-oceania', track: 'people', title: 'Africa and Oceania', subtitle: 'Egypt, Kenya, Australia and more', icon: '🥁' },
]

type Culture = {
  place: string
  unitId: string
  /** Main language(s), as a child would say it */
  language: string
  /** When "What language do most people speak in…?" would not be fair */
  languagePrompt?: string
  /** Three things to learn, read aloud on the teaching card */
  teach: string[]
  /** "Which country…?" questions about this country only */
  asks: string[]
  /** Other countries in this list the asks are also true of, so they never appear as wrong choices */
  alsoTrue?: string[]
  scene: string[]
}

export const CULTURES: Culture[] = [
  // ── The Americas ───────────────────────────────────────────────
  {
    place: 'na-mexico',
    unitId: 'pc-americas',
    language: 'Spanish',
    teach: [
      'In Mexico, most people speak Spanish.',
      'Tacos, made with soft corn tortillas, come from Mexico.',
      'On the Day of the Dead, families remember loved ones who have died, with marigold flowers, candles and sweet treats.',
    ],
    asks: [
      'Which country do tacos with corn tortillas come from?',
      'In which country do families celebrate the Day of the Dead with marigold flowers?',
    ],
    scene: ['🌮', '🌼', '🕯️', '💀', '🎺'],
  },
  {
    place: 'na-canada',
    unitId: 'pc-americas',
    language: 'English and French',
    teach: [
      'In Canada, people speak English and French. Both are official languages.',
      'Canada makes most of the maple syrup in the world.',
      'Ice hockey is Canada’s national winter sport.',
    ],
    asks: [
      'Which country has two official languages, English and French?',
      'Which country’s national winter sport is ice hockey?',
    ],
    scene: ['🍁', '🏒', '🥞', '⛸️', '🫎'],
  },
  {
    place: 'sa-brazil',
    unitId: 'pc-americas',
    language: 'Portuguese',
    teach: [
      'In Brazil, people speak Portuguese, not Spanish like most of their neighbors.',
      'At Carnival, people dance the samba in giant, colorful parades.',
      'It is the biggest country in South America, and soccer is everyone’s favorite sport.',
    ],
    asks: [
      'Which country is famous for samba parades at Carnival?',
      'Which is the biggest country in South America, where people speak Portuguese?',
    ],
    scene: ['💃', '🥁', '⚽', '🦜', '🎉'],
  },
  {
    place: 'sa-argentina',
    unitId: 'pc-americas',
    language: 'Spanish',
    teach: [
      'In Argentina, most people speak Spanish.',
      'Cowboys called gauchos ride horses across the grasslands called the Pampas.',
      'The tango, a dance for two, grew up in its capital, Buenos Aires.',
    ],
    asks: [
      'In which country do cowboys called gauchos ride across the Pampas?',
      'Which country’s capital, Buenos Aires, is the home of the tango?',
    ],
    scene: ['🐎', '🤠', '💃', '🌾', '🥩'],
  },

  // ── Europe ─────────────────────────────────────────────────────
  {
    place: 'eu-italy',
    unitId: 'pc-europe',
    language: 'Italian',
    teach: [
      'In Italy, people speak Italian.',
      'Pizza and spaghetti come from Italy.',
      'In the city of Venice, the streets are canals, so people get around by boat.',
    ],
    asks: [
      'Which country do pizza and spaghetti come from?',
      'In which country is Venice, a city where people get around by boat?',
    ],
    scene: ['🍕', '🍝', '🛶', '🍦', '🏛️'],
  },
  {
    place: 'eu-france',
    unitId: 'pc-europe',
    language: 'French',
    teach: [
      'In France, people speak French.',
      'Bakeries there sell long loaves called baguettes, and flaky croissants.',
      'Every summer, the Tour de France bike race goes all around the country.',
    ],
    asks: [
      'Which country is famous for baguettes and croissants?',
      'Which country has the famous Tour de France bike race?',
    ],
    scene: ['🥖', '🥐', '🚴', '🧀', '🎨'],
  },
  {
    place: 'eu-spain',
    unitId: 'pc-europe',
    language: 'Spanish',
    teach: [
      'In Spain, people speak Spanish. The Spanish language started there.',
      'Paella is a big pan of rice cooked with seafood or chicken.',
      'Flamenco is a dance with stamping feet, clapping and guitar music.',
    ],
    asks: [
      'Which country does paella, a big pan of rice, come from?',
      'Which country is famous for flamenco dancing?',
    ],
    scene: ['🥘', '💃', '🎸', '🍊', '☀️'],
  },
  {
    place: 'eu-germany',
    unitId: 'pc-europe',
    language: 'German',
    teach: [
      'In Germany, people speak German.',
      'Germany is famous for its big, twisty pretzels.',
      'In winter, many towns have Christmas markets with lights, gingerbread and wooden toys.',
    ],
    asks: [
      'Which country is famous for big, twisty pretzels?',
      'Which country is famous for its Christmas markets with gingerbread and wooden toys?',
    ],
    scene: ['🥨', '🎄', '🏰', '🌭', '🚂'],
  },
  {
    place: 'eu-netherlands',
    unitId: 'pc-europe',
    language: 'Dutch',
    teach: [
      'In the Netherlands, people speak Dutch.',
      'It is famous for windmills and fields of bright tulips.',
      'The land is flat, and there are more bicycles than people!',
    ],
    asks: [
      'Which country is famous for windmills and tulips?',
      'Which country has more bicycles than people?',
    ],
    scene: ['🌷', '🚲', '🧀', '🌷', '🚲'],
  },
  {
    place: 'eu-uk',
    unitId: 'pc-europe',
    language: 'English',
    teach: [
      'In the United Kingdom, people speak English. The English language started there.',
      'Many people stop for a cup of tea in the afternoon.',
      'The king lives in Buckingham Palace in London.',
    ],
    asks: [
      'Which country’s king lives in Buckingham Palace?',
      'Where did the English language start?',
    ],
    scene: ['☕', '👑', '💂', '🚌', '☔'],
  },
  {
    place: 'eu-greece',
    unitId: 'pc-europe',
    language: 'Greek',
    teach: [
      'In Greece, people speak Greek.',
      'The very first Olympic Games were held in Greece about 2,800 years ago.',
      'Olives grow all over Greece, and people cook with lots of olive oil.',
    ],
    asks: [
      'In which country were the very first Olympic Games held?',
      'Which country in Europe has Athens as its capital and speaks Greek?',
    ],
    scene: ['🏛️', '🫒', '🏅', '⛵', '🌊'],
  },
  {
    place: 'eu-russia',
    unitId: 'pc-europe',
    language: 'Russian',
    teach: [
      'In Russia, people speak Russian.',
      'Wooden nesting dolls, called matryoshka, open up to show a smaller doll inside, again and again.',
      'Russia is the biggest country in the world.',
    ],
    asks: [
      'Which country are matryoshka nesting dolls from?',
      'Which is the biggest country in the world?',
    ],
    scene: ['🪆', '❄️', '🐻', '🩰', '🌲'],
  },
  {
    place: 'eu-ireland',
    unitId: 'pc-europe',
    language: 'English and Irish',
    teach: [
      'In Ireland, people speak English, and many also speak Irish.',
      'On Saint Patrick’s Day, people wear green and watch parades.',
      'Its green fields give it the nickname the Emerald Isle.',
    ],
    asks: [
      'Which country is nicknamed the Emerald Isle?',
      'Which country is Saint Patrick’s Day from?',
    ],
    scene: ['☘️', '🌈', '🎻', '🐑', '🟩'],
  },

  // ── Asia ───────────────────────────────────────────────────────
  {
    place: 'as-japan',
    unitId: 'pc-asia',
    language: 'Japanese',
    teach: [
      'In Japan, people speak Japanese.',
      'Sushi, rice with fish or vegetables, comes from Japan.',
      'In spring, families have picnics under the pink cherry blossoms. They call it hanami.',
    ],
    asks: [
      'Which country does sushi come from?',
      'In which country do families picnic under cherry blossoms for hanami?',
    ],
    scene: ['🍣', '🌸', '🍙', '🎏', '🗻'],
  },
  {
    place: 'as-china',
    unitId: 'pc-asia',
    language: 'Mandarin Chinese',
    teach: [
      'In China, most people speak Mandarin Chinese.',
      'For Lunar New Year, families hang red lanterns and watch dragon dances.',
      'Giant pandas live in the wild only in China.',
    ],
    asks: [
      'In which country do giant pandas live in the wild?',
      'In which country do families hang red lanterns and watch dragon dances for the New Year?',
    ],
    alsoTrue: ['as-vietnam', 'as-south-korea', 'as-singapore', 'as-malaysia'],
    scene: ['🐼', '🏮', '🐉', '🥟', '🧧'],
  },
  {
    place: 'as-india',
    unitId: 'pc-asia',
    language: 'Hindi and English',
    languagePrompt: 'India has many languages. Which two are used the most?',
    teach: [
      'India has many languages. Hindi and English are the most widely used.',
      'On Diwali, the festival of lights, families light little lamps and set off fireworks.',
      'India has more people than any other country.',
    ],
    asks: [
      'Which country has more people than any other?',
      'Diwali, the festival of lights, is a big celebration in which country?',
    ],
    alsoTrue: ['as-nepal', 'as-sri-lanka', 'as-singapore', 'as-malaysia'],
    scene: ['🪔', '🎆', '🐘', '🍛', '🏏'],
  },
  {
    place: 'as-south-korea',
    unitId: 'pc-asia',
    language: 'Korean',
    teach: [
      'In South Korea, people speak Korean.',
      'Korean letters, called Hangul, were invented by a king, almost 600 years ago.',
      'Kimchi, spicy pickled cabbage, is eaten with many meals.',
    ],
    asks: [
      'Which country is famous for kimchi, spicy pickled cabbage?',
      'In which country did a king invent the alphabet called Hangul?',
    ],
    alsoTrue: ['as-north-korea'],
    scene: ['🥬', '🍚', '🥢', '📜', '🎤'],
  },
  {
    place: 'as-mongolia',
    unitId: 'pc-asia',
    language: 'Mongolian',
    teach: [
      'In Mongolia, people speak Mongolian.',
      'Many families live in round tents called gers, which they can pack up and move.',
      'At the Naadam festival there is wrestling, horse racing and archery.',
    ],
    asks: [
      'Which country holds the Naadam festival, with wrestling, horse racing and archery?',
      'In which country do many families live in round tents called gers?',
    ],
    alsoTrue: ['as-kazakhstan', 'as-kyrgyzstan'],
    scene: ['🐎', '⛺', '🏹', '🐫', '🌾'],
  },
  {
    place: 'as-thailand',
    unitId: 'pc-asia',
    language: 'Thai',
    teach: [
      'In Thailand, people speak Thai.',
      'For the New Year in April, people splash water on each other. It is called Songkran.',
      'Pad thai, stir-fried noodles, comes from Thailand.',
    ],
    asks: [
      'Which country does pad thai come from?',
      'In which country do people splash water for the Songkran New Year?',
    ],
    alsoTrue: ['as-laos', 'as-cambodia', 'as-myanmar'],
    scene: ['🍜', '💦', '🐘', '🛕', '🥭'],
  },

  // ── Africa and Oceania ─────────────────────────────────────────
  {
    place: 'af-egypt',
    unitId: 'pc-africa-oceania',
    language: 'Arabic',
    teach: [
      'In Egypt, people speak Arabic.',
      'Long ago, Egyptians wrote with little pictures called hieroglyphs.',
      'Almost everyone lives close to the Nile River, because most of the land is desert.',
    ],
    asks: [
      'In which country did people long ago write with hieroglyphs?',
      'In which country do almost all people live near the Nile River?',
    ],
    scene: ['📜', '🐫', '⛵', '🏜️', '🐈'],
  },
  {
    place: 'af-kenya',
    unitId: 'pc-africa-oceania',
    language: 'Swahili and English',
    teach: [
      'In Kenya, people speak Swahili and English.',
      'The Maasai people wear bright red cloth and are famous for their jumping dance.',
      'Runners from Kenya have won many of the world’s long races.',
    ],
    asks: [
      'Which country’s runners have won many of the world’s long races?',
      'In which country do the Maasai people perform their famous jumping dance?',
    ],
    alsoTrue: ['af-tanzania', 'af-ethiopia'],
    scene: ['🏃', '🦁', '🦒', '🥁', '🟥'],
  },
  {
    place: 'af-morocco',
    unitId: 'pc-africa-oceania',
    language: 'Arabic and Berber',
    teach: [
      'In Morocco, people speak Arabic and Berber.',
      'A tagine is a stew cooked slowly in a pot with a tall, pointy lid.',
      'Busy markets called souks sell spices, rugs and lamps.',
    ],
    asks: [
      'Which country is famous for tagine, a stew cooked in a pot with a pointy lid?',
      'In which North African country do people shop in markets called souks?',
    ],
    alsoTrue: ['af-algeria', 'af-tunisia', 'af-egypt'],
    scene: ['🍲', '🧆', '🐪', '🏺', '🪔'],
  },
  {
    place: 'af-nigeria',
    unitId: 'pc-africa-oceania',
    language: 'English',
    languagePrompt: 'Nigeria has more than 500 languages. Which one do people use all over the country?',
    teach: [
      'Nigeria has more people than any other country in Africa.',
      'People there speak more than 500 languages, and English is used by everyone.',
      'Nigeria’s movie business, called Nollywood, makes thousands of films every year.',
    ],
    asks: [
      'Which country has more people than any other country in Africa?',
      'Which country’s movie business is called Nollywood?',
    ],
    scene: ['🎬', '🥁', '🍚', '🎨', '⚽'],
  },
  {
    place: 'wr-australia',
    unitId: 'pc-africa-oceania',
    language: 'English',
    teach: [
      'In Australia, people speak English.',
      'Aboriginal people have lived in Australia for more than 50,000 years.',
      'Christmas comes in summer there, so many families spend it at the beach.',
    ],
    asks: [
      'In which country have Aboriginal people lived for more than 50,000 years?',
      'In which country with kangaroos do many families spend Christmas at the beach?',
    ],
    alsoTrue: ['wr-new-zealand'],
    scene: ['🦘', '🐨', '🏖️', '🎅', '🪃'],
  },
  {
    place: 'wr-new-zealand',
    unitId: 'pc-africa-oceania',
    language: 'English and Māori',
    teach: [
      'In New Zealand, people speak English and Māori.',
      'The Māori are the first people of New Zealand.',
      'The haka is a powerful Māori dance with chanting, stamping and fierce faces.',
    ],
    asks: [
      'In which country do people perform the haka, a Māori dance?',
      'In which country are the Māori the first people?',
    ],
    scene: ['🥝', '🐑', '🏉', '🌋', '🛶'],
  },
]

function shareWord(a: string, b: string) {
  const words = (s: string) => new Set(s.toLowerCase().split(/\s+and\s+|\s+/).filter((w) => w !== 'and'))
  const wa = words(a)
  return [...words(b)].some((w) => wa.has(w))
}

/** Wrong countries: known countries from this list first, never ones the question is also true of. */
function otherCountries(c: Culture, explorer: Explorer | null): string[] {
  const banned = new Set([c.place, ...(c.alsoTrue ?? [])])
  const pool = CULTURES.filter((o) => !banned.has(o.place))
  const known = new Set(explorer?.introduced ?? [])
  const knownFirst = [...shuffle(pool.filter((o) => known.has(o.place))), ...shuffle(pool.filter((o) => !known.has(o.place)))]
  return knownFirst.slice(0, 3).map((o) => getFact(o.place)?.name ?? o.place)
}

function cultureItem(c: Culture): TrackItem {
  const fact = getFact(c.place)
  const name = fact?.name ?? c.place
  const where = /^(United|Netherlands|Philippines)/.test(name) ? `the ${name}` : name
  return {
    id: `pc-${c.place}`,
    track: 'people',
    unitId: c.unitId,
    title: name,
    placeId: c.place,
    teach: { lines: c.teach, visual: { type: 'scene', items: c.scene } },
    ask(tier: Tier, explorer: Explorer | null): TrackQuestion {
      if (tier === 2) {
        const languages = [...new Set(CULTURES.map((o) => o.language))].filter((l) => !shareWord(l, c.language))
        return {
          prompt: c.languagePrompt ?? `What language do most people speak in ${where}?`,
          answer: c.language,
          choices: withChoices(c.language, languages),
          fixed: true,
        }
      }
      const prompt = tier === 1 ? c.asks[0] : pick(c.asks)
      return {
        prompt,
        answer: name,
        choices: withChoices(name, otherCountries(c, explorer)),
        visual: tier === 1 ? { type: 'scene', items: c.scene } : undefined,
        fixed: true,
      }
    },
  }
}

export const PEOPLE_ITEMS: TrackItem[] = CULTURES.map(cultureItem)
