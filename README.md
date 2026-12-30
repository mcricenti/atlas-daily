# Atlas Daily

GitHub: [mcricenti/atlas-daily](https://github.com/mcricenti/atlas-daily)

A geography learning app for kids built around **direct instruction** and **spaced repetition**. About **10 minutes a day**.

## What kids learn

Progressive path:

1. U.S. states & capitals (by region)
2. Canada's ten provinces & capitals
3. Seven continents & five oceans
4. North America countries & capitals, then the Caribbean islands
5. South America countries & capitals
6. Europe (all 44 countries, in three units: best-known first)
7. Africa (all 54 countries, in four units: best-known first)
8. Asia (in three units: best-known first)
9. Oceania & rest-of-world countries & capitals
10. Rivers, mountains & landmarks

Plus nine **Explorer tracks** beside the trail: map skills, rivers/mountains/biomes, flags & capitals,
Earth in space, weather & climate, volcanoes & earthquakes, people & cultures, where things come from, and
famous landmarks (see below).

**Starter path for younger explorers (about 4–6):** tick "Younger explorer" when adding a child, or pick
"Starter" under their settings in Grown-ups. They learn the 7 continents, then the 5 oceans, then
"Our Home State" (the home state picked in Grown-ups and up to three states next door), and then join the
trail above. The starter stops reuse the same continent, ocean and state places, so nothing is learned twice
and switching paths keeps all progress. Without a home state the home stop is skipped (and offered again once
one is picked). Logic: `STARTER_UNITS` in `src/data/curriculum-types.ts`, `factsForUnit` and `trailUnits` in
`src/data/curriculum.ts`, `nextUnitId` and `setTrack` in `src/lib/storage.ts`.

The provinces live in `src/data/curriculum-facts-canada.ts` and have their own map
(`public/geo/canada-provinces.json`, made from Natural Earth's 1:50m provinces, public domain). The three
territories are drawn and named on it but aren't lessons.

Disputed places (Taiwan, Palestine, Kosovo, Western Sahara) and territories of other countries are left out.
The extra countries live in `src/data/curriculum-facts-more.ts`.

**One-time moves.** A parent can move a child in Grown-ups ("Current trail unit"). A move can also be built in:
`src/lib/moves.ts` lists moves the app makes once, when it next opens. Coins, streaks, trophies and memory cards stay;
the places already met from that stop on come up as lessons again. Moving the child in Grown-ups afterwards wins.

## How it teaches

Six rules hold everywhere a child learns or is asked something:

1. **Answer before choices.** A question with choices first asks the child to say the answer out loud (or type it);
   only then do the choices show. On the starter path there is one big "I said it!" button and nothing to type.
   A typed answer is never marked wrong: if it isn't clearly right, the choices follow. "I'm not sure yet" is
   always fine; a right pick after it brings the card back sooner. Questions that can't be asked without their
   choices ("Which one is bigger?") and map taps go straight on.
   (`src/lib/answerFirst.ts`, `src/components/AnswerFirst.tsx`)
2. **Mastery over days.** Only the first right answer of the day to a card that is due moves it toward "Mastered"
   (`answerCard` in `src/lib/srs.ts`). A place missed in a map game comes back at once, and its gap shrinks to the
   days that really passed (`bringForward`).
3. **Fresh questions.** Each card remembers the last few questions it was asked (`asked`, optional, so older saves
   still work) and a review picks one it hasn't had lately. (`src/lib/fresh.ts`)
4. **Small steps.** Daily lessons tour one place and practice it before the next. Extra lessons split a card into its
   ideas: teach one, try it, then add the next (`src/data/tracks/smallSteps.ts`). Every simulation ends with one
   question from memory: the next question in a lesson, or its own button in the Play lab (never scored there).

5. **Lookalikes apart.** Places that are easy to mix up (similar names, capitals, flags or shapes, and neighbors) are
   first taught on different days, beside unlike ones, and lookalikes stay out of a new place's choices on its first
   day. A lesson may teach fewer new places to keep to this; it adds about 9 lessons to the whole trail. Units keep
   their order. (`src/lib/mixups.ts`: the lists of similar flags, shapes and names are at the top)
6. **Mixed review.** The daily lesson also reviews due cards from the extra lessons a child has started: up to 6, spread
   among the places, with the same rules. (`dueExtras` in `src/lib/tracks.ts`, `buildDailySession` in
   `src/lib/session.ts`)

### Trail Coins

Coins pay for remembering, not for finishing, guessing or replaying (`src/lib/coins.ts`):

- **1** for a due review answered right on a later day, the first time a place gets that far; **3** when it is Mastered
- **3** for the first finished lesson of the day, however it went, and **1** more for winning back something missed before
- map games and quick recall: **1** for each step a personal best climbs, so the same score again pays nothing
- weekly trophies (6, 12 or 20) and the map placement (10, once per stop) as before

## Explorer tracks (extra lessons beside the trail)

Nine short side lessons on Home, about 5 minutes each, so the app keeps growing past naming places.
Due cards also come up in the daily lesson, which keeps to its minutes. Each item is a spaced-review card with the same rules as
places (taught first, then practised; a right answer counts once a day and only when due; misses come back
later in the lesson; questions get harder from level 1 to 3; read-aloud reads questions and choices).

- **Map skills** (open from the start): the compass rose (N, E, S, W and "Never Eat Soggy Waffles"),
  reading a map key on a practice map, the in-between directions, then **latitude & longitude** (equator,
  prime meridian, hemispheres, degrees and the poles, reading coordinates). Latitude & longitude is hidden on
  the starter path. Higher levels use places the child knows: "Which way do you go from Ohio to Michigan?",
  "Is Brazil in the Northern or Southern Hemisphere?", "Which place is near 40°N, 80°W?".
- **Rivers, mountains & biomes** (opens after 10 places): 8 great rivers, 7 mountain ranges, 6 deserts and
  6 biomes, drawn on the world map. Questions go through known places: "The Andes are in which of these
  countries?" (answer: a country the child has learned), "Which desert is in Mongolia?", "Which biome covers a
  lot of Brazil?". Before countries are known, it asks which continent. The starter path begins with biomes.
- **Flags & capitals**: each place gets its own flag card and capital card once it is **Strong** (3 spaced
  reviews right) in the daily lessons, so well-known places keep coming back: flag → country, pick the flag
  among look-alikes, capital → place, and typing the capital.
- **Earth in space** (open from the start): Earth spinning, day and night, sunrise in the east, a year around
  the sun, the moon, the tilt and the seasons, opposite seasons in the south, warm near the equator, the
  midnight sun, then **time zones** (hidden on the starter path), with clocks side by side. At level 3 it can
  ask which time zone the home state is in (states split between two zones are never asked).
- **Weather & climate** (open from the start): weather versus climate, weather tools, the water cycle, snow,
  four climate zones tied to the biomes (tropical, dry, temperate, polar), colder up high, and big storms
  (thunder and lightning, hurricanes, tornadoes).
- **Volcanoes & earthquakes** (open from the start): Earth's layers, plates and how they move, volcanoes,
  the Ring of Fire on the map, Hawaii, Iceland, Mount St. Helens, Vesuvius and Pompeii, earthquakes, the San
  Andreas Fault, Japan, tsunamis, and "drop, cover and hold on".
- **People & cultures**: a card for each of 25 countries (a food, the language, a celebration or home) that
  opens once that country has been met in the daily lessons, like flags & capitals. Wrong choices are known
  countries first, and never a country the question also fits.
- **Where things come from** (open from the start): chocolate, vanilla, maple syrup, bananas, oranges,
  avocados, rice, coffee, tea, a cotton T-shirt, wool and a phone, with the growers shaded and a dashed trip
  to the United States on the map.
- **Famous landmarks** (open from the start): 18 landmarks, from the Statue of Liberty to the Sydney Opera
  House, placed on the map. Landmarks that are already daily-lesson places (the Great Wall, the Grand Canyon,
  Niagara Falls and others) are left out so they aren't reviewed twice.

**Simulations.** Most track lessons end their teaching card with something to play with: the child moves, drags
or holds something and sees what it changes. A goal line says what to try, a star marks it done, and nothing is
graded (skipping it costs nothing). Examples: spin Earth to make night fall on your home state, drag a storm over
warm water and then over land, hold a button to push up magma, rub the land and watch the rivers move, sail the
Nile, walk to a treasure by compass. Flags & capitals, people & cultures and landmarks have none on purpose: they
are facts about places, shown with maps and photos. The **Play lab** tile on Home opens all of them any time;
latitude & longitude and time zones stay hidden there on the starter path. The simulations are simplified for
children (the biome, climate and storm numbers are typical values, not data). Which card gets which one:
`src/data/tracks/sims.ts`; the rules behind them, with tests: `src/lib/sims.ts`; drawings:
`src/components/sims/`. A simulation that fails to load falls back to the card's picture.

A unit inside a track opens when every item in the one before it has been met and most were answered right
on two different days. Track cards live in each child's saved cards under `ms-…`, `pg-…`, `fc-…`, `sp-…`,
`wc-…`, `vq-…`, `pc-…`, `wf-…` and `fl-…` ids, so
they save, back up and sync between tablets like everything else; they don't count as places on the trail,
in My Atlas or for the weekly challenge. Logic: `src/lib/tracks.ts`; content: `src/data/tracks/`;
screens: `src/components/TrackPlayer.tsx`, `src/components/TrackVisual.tsx`. Fixed track lines are listed
for recorded narration in `src/lib/trackVoiceLines.ts`.

## How a lesson works

Inspired by strong patterns from apps like Yonder, US States Trainer, Geo Touch, and Classical Quest:

- **I Do** — a short narrated map tour of each new place (see below)
- **We Do** — guided multiple-choice with scaffolding
- **You Do** — capital recall and map location
- **Spaced review** — due cards return on expanding intervals until mastered

### Long-term spaced review

- Every daily lesson pulls in places that are **due from every unit learned so far**, most overdue first.
  On heavy review days fewer new places are introduced (3 → 2 → 1 → 0), so lessons stay about 10 minutes.
- Each correct answer pushes the next review further out (about 1 day → 3 days → a week → weeks → months);
  a miss brings it back soon and re-asks it later in the same lesson in an easier form (max 5 retries).
- **Only real spaced reviews count.** A right answer moves a place's schedule only when the place is due and
  hasn't been reviewed yet today. Quick drills, the weekly challenge and the second practice question right
  after a tour are logged, but they can't push a place to Strong or Mastered in one sitting. Misses always count.
  Drills never mark an untoured place as learned. Logic: `answerCard` in `src/lib/srs.ts`.
- **Difficulty ladder** — questions get harder as a place becomes familiar:
  - Level 1: pick from a clue, pick the capital, tap it among a few highlighted places
    (names are shown on the map only for practice on the day a place is first learned)
  - Level 2: capital → which place, flags, "which of these shares a border?"
  - Level 3: type the capital (spelling slips allowed), tap it among ten unnamed places, "which is bigger?"
- **Read-aloud** is a per-child setting (on by default, in Grown-ups). It reads the question, then the answer
  choices, and each choice has its own 🔊 button, so a child who can't read yet can play alone.

### Fun extras

- **My Atlas** — U.S. and world maps that color in as places go from Learning → Strong → Mastered,
  a **passport** with a stamp (flag) for every country known well, continent badges, and trophies.
- **Weekly challenge** — opens about once a week after 10 places; 15 harder mixed questions from everything
  learned, favouring missed places; gold/silver/bronze trophies.
- **Quick recall** (home screen) — one minute of places a child already knows well (Strong), all answered by tapping
  the map, so there is nothing to read or type. Opens at 5 Strong places on one map. The standard path also gets capitals
  and flags; the starter path only place names, read aloud. The clock stops while an answer shows. It is practice only:
  a right answer never moves a place toward Mastered; a place still missed at its last try comes back in the next lesson.
  (`src/lib/quickRecall.ts`, `src/components/QuickRecall.tsx`)
- **Map games** (home screen) — seven games on real maps, plus a sticker book:
  - **Find it!** — see a name, tap it. A miss says what was tapped and draws a hint circle for a second try.
  - **What's this?** — a place lights up; pick its name from four.
  - **Capitals** — "Tap the state whose capital is Austin" and "What is the capital of this?", alternating.
  - **Neighbors** — tap every state or country that touches the highlighted one (borders come from the map data).
  - **Fill the map** — name by name, fill a whole region against the clock; wrong taps add 3 s; best times saved.
  - **Expert map** — Find it! with no island dots, no hints and one try; unlocks per map at 90% in Find it!.
  - **Duel** — two players pass the tablet on the same places: a right tap is 3 points, the closer miss 1.
  - **Grown-up, beat that!** — after a round, a parent replays the same places and the scores are compared.
  - After every answer: the flag, a fun fact and (when online) a photo of the place.
  - **Sticker book** — a sticker for each place answered right on the first try 3 times in any game
    (separate from the My Atlas passport, which follows daily-lesson strength).
  - Every daily lesson ends with a 3-question **Map bonus** (Find it! on places from that lesson; skippable).
  - Maps open once 3 of their places are learned (all once the unit is done). Misses come back in the next
    daily lesson. Logic: `src/lib/mapGames.ts`, `src/lib/placePhoto.ts`; screens: `src/components/MapGames.tsx`,
    `src/components/games/`.
- **Head-to-head** — two siblings take turns on one tablet, 5 questions each.
- **Memory tricks** for all 50 state capitals (`src/data/memoryHooks.ts`), shown in tours and after a miss.
- **Flags** for every country (`public/flags`, from the MIT-licensed flag-icons project).

### Narration in a real voice (MiniMax)

Tours, lesson questions, answer choices (read one by one) and the 🔊 buttons play recorded clips from
`public/voice/` when they exist, and fall back to the device voice otherwise. Lines that change every time
(for example road-trip questions naming two random neighbors) always use the device voice.
`src/lib/voiceLines.ts` lists the question lines; `npm run voice` counts what's missing (about 6,200 lines,
265k characters, roughly $16 with `speech-2.8-turbo`; `--tours-only` is about 156k characters).

**Easiest: record in GitHub Actions (no setup on your computer).**

1. Make a MiniMax API key at https://platform.minimax.io (Account → API Keys) and add some balance.
   Pick a voice: a built-in one (`npm run voice -- --voices` lists them, or see MiniMax's voice library),
   or clone your own voice in MiniMax.
2. In GitHub: Settings → Secrets and variables → Actions → add `MINIMAX_API_KEY` and `MINIMAX_VOICE_ID`.
3. Actions → **Record narration** → Run workflow with **sample** first (3 clips attached to the run to
   listen to), then **all**. It opens a pull request with the clips; merging it puts the voice live.
   Run it again any time lines change; it only records what's new.

**Or on your computer:**

1. Get an API key at https://platform.minimax.io (Account → API Keys) and add some balance.
2. Create `.env.local` in the project folder (it is git-ignored):
   ```
   MINIMAX_API_KEY=...
   MINIMAX_VOICE_ID=...
   ```
3. `npm install`, then:
   - `npm run voice` — counts missing lines and estimates cost
   - `npm run voice -- --voices` — lists voice IDs your key can use
   - `npm run voice -- --clone recording.mp3 myvoice01` — clones a voice from a 10 s–5 min recording
   - `npm run voice -- --sample` — records 3 lines to listen to
   - `npm run voice -- --go` — records everything missing (safe to re-run; only new or changed lines)
4. Commit `public/voice` and push; GitHub Pages redeploys with your voice.

### Cloud saving

Grown-ups → **Cloud saving** → Turn on. The tablet gets a 16-character family code; type it on each other
tablet (Grown-ups → Cloud saving → Join) to link it. When joining, explorers with the same name on both
tablets are combined, so separate progress made before linking is merged, not lost. Progress then follows each
child to any linked tablet, and Safari clearing a website's storage can't lose it: open the app, join with the
code, and everything comes back. Progress is still kept on the tablet, so lessons work offline and sync later.

- Syncs when the app opens, comes back on screen, gets internet back, and a few seconds after progress changes.
- Two tablets used at the same time never overwrite each other: copies are merged (`src/lib/merge.ts`),
  keeping every place learned, every answer and the furthest unit. A reset or "undo today" wins over older copies.
- The family code is the only key. The server keeps a hash of it, never the code. Backups don't include it.
  "Delete cloud copy" removes the family's data from the server.
- Server: a Cloudflare Pages Function (`functions/api/[[path]].ts` → `src/server/syncApi.ts`) with a D1
  database. The GitHub Pages copy calls the Cloudflare site's API (`VITE_CLOUD_API` in the Pages workflow).

**One-time setup in Cloudflare** (account "Michael.cricenti@gmail.com's Account", where the `atlas-daily`
Pages project is):

1. Storage & Databases → D1 → **Create database**, name `atlas-daily-db`.
2. Workers & Pages → **atlas-daily** → Settings → Bindings → **Add** → D1 database: variable name `DB`,
   database `atlas-daily-db`. Add it for Production (and Preview to try a branch).
3. Deployments → **Retry deployment** on the latest one (bindings take effect on the next deployment).

The tables are created on first use. Until then, Turn on says cloud saving isn't switched on yet and the app
works as before.

### Weekly grown-ups report

At the top of Grown-ups, for each child: days practiced, answers and how many were right (compared with the
week before), places learned this week, the weekly challenge, what's coming up (current unit, the next new
places, how many reviews are due), and places missed twice or more in the last two weeks. **Copy as text** to
paste into a note or message, or **Print**. The Grown-ups button on Home says when a new week's report is
ready. Logic: `src/lib/weeklyReport.ts`.

### Grown-ups page

Behind a parent PIN (4–6 digits, stored only as a salted hash on the tablet; wrong tries lock the page for
longer and longer). The first time, or if the PIN is forgotten, a two-digit × two-digit sum comes first.
Inside: places learned and mastered, an estimated "memory today" score, a 2-week review forecast, a 4-week
activity chart, tricky places, progress by unit, per-child settings, and **Keeping progress safe**: whether
the browser has agreed to keep the data, whether the app runs from the home screen, the last backup date, and
an "undo today's changes" copy. Reset and Delete need the child's name typed.

### Install and offline

The app has a web manifest and a service worker (`public/sw.js`), so it can be added to a tablet's home
screen and works offline after the first visit. Progress is stored per device, in the browser's storage.
The app asks the browser to keep that storage (`src/lib/persist.ts`), never overwrites a save it can't read,
and nudges a grown-up to download a backup file every 30 days. Safari can erase a website's storage after
7 days without a visit when it's used in a browser tab, so add it to the home screen.

Tests: `npm test` (spaced-review rules, clues, country data, saved progress, parent PIN, starter path, cloud
saving with two tablets on a real SQLite database, the weekly report, recorded-voice lines, lookalikes on different days, mixed review, quick recall, coins).

`src/data/geo/geoFacts.ts` (borders and areas) is generated: `npx tsx scripts/build-geo-facts.ts`.

### Place tours

Every new place is introduced with a short animated tour (under a minute) that plays like a video:

1. **Find it** — a globe turns until the place faces you, and marks it
2. **Fly in** — it dives down into the flat map of the region while the clue is read
3. **See it** — a real photo of the place, when one has loaded
4. **Neighbors** — bordering states/countries light up one by one (worked out from the map data)
5. **Capital** — a star drops onto the capital
6. **Key facts** — nickname, population and a fun fact
7. **Say it** — recap to repeat out loud

Rivers, the Great Wall and the Great Barrier Reef draw themselves along their course. Narration uses the
device's built-in voice (Web Speech API) and can be muted; captions always show. Tours can be paused,
stepped through, replayed, and rewatched any time from the **Trail map** by tapping a place.

Tour content lives in:

- `src/data/funFacts.ts` — nickname and fun fact per place
- `src/data/geo/worldCoords.ts` — real coordinates, camera frames and river courses
- `src/data/placePhotos.ts` — one photo per place and landmark, with author, license and caption
- `src/lib/tour.ts` — the scene script and captions
- `src/lib/globe.ts`, `src/components/Globe.tsx` — the globe, drawn on a canvas only while it moves
- `public/geo/countries-110m.json` — the lighter world map the globe uses
- `public/geo/countries-50m.json` — world map (Natural Earth 1:50m via `world-atlas`, simplified)
- `public/geo/canada-provinces.json` — Canada's provinces and territories (Natural Earth 1:50m, simplified)

### Photos

Photos come from Wikimedia Commons and are fixed in `src/data/placePhotos.ts`: each one was looked at before it
went in, because a live search can return a logo, a map or something unsuitable. They load from Wikimedia, the
service worker keeps the ones already seen, and every lesson works without them. A photo only shows while
teaching or after an answer. Credits are on the photo and in Grown-ups → Photo credits. To swap one, copy the
new file's name, size, author and license from its Commons page; `npm test` checks the address.

Progress stays on the device (localStorage). Multiple explorers (siblings) are supported.

### Section final review

On the **Trail map**, each unlocked unit has **Final review · worksheet**:

- Electronic fill-in blanks with a **word bank** (place names and capitals)
- **Print worksheet** for paper practice (name/date line + answer key at bottom)

## Run locally

```bash
npm install
npm run dev
```

Dev server: [http://127.0.0.1:3847](http://127.0.0.1:3847)

## Deploy to Cloudflare Workers

Local:

```bash
npm run deploy
```

### Live sites

- **GitHub Pages (main site):** https://mcricenti.github.io/atlas-daily/ — rebuilt automatically on every push
  to `main` by `.github/workflows/pages.yml`.

- **Cloudflare Pages (`atlas-daily`):** builds `main` on every push with build command `BASE_PATH=/ npm run build`
  and output folder `dist` (`BASE_PATH=/` serves the app from the root instead of `/atlas-daily/`).
- **Old Cloudflare copies** (`colossal-plough`, `wirehaired-jingle` workers.dev addresses) stopped updating in
  November and keep their own separate progress. Use GitHub Pages on every tablet.

Note: `https://atlas-daily.pages.dev` is a **different** Cloudflare project (an intelligence feed), not this geography app.

### GitHub → Cloudflare Pages (`atlas-daily-1te`)

This repo is also linked as Pages project **atlas-daily-1te**. In the dashboard, set:

- **Build command:** `npm run build`
- **Build output directory:** `dist` (required — if this is `/` or empty, Pages serves the Vite source and the app breaks)

Then push to `main` (or Retry deployment).

## Stack

- React + TypeScript + Vite
- Tailwind CSS
- Framer Motion
- Cloudflare Workers (SPA assets)
