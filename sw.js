// Offline support: keep a copy of everything the app has loaded.
// Pages: try the network first so updates show up; files: use the saved copy, refresh it in the background.
const CACHE = 'atlas-daily-v2'
// Photos of the places, from Wikimedia. They never change, so a saved one is used as is.
const PHOTOS = 'atlas-daily-photos-v1'
const PHOTO_HOSTS = ['thumb.wikimedia.org', 'upload.wikimedia.org']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(['./', 'geo/states-10m.json', 'geo/canada-provinces.json', 'geo/countries-50m.json', 'geo/countries-110m.json'])),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PHOTOS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (PHOTO_HOSTS.includes(url.host)) {
    event.respondWith(
      caches.open(PHOTOS).then(async (cache) => {
        const saved = await cache.match(req)
        if (saved) return saved
        const res = await fetch(req)
        if (res.ok) cache.put(req, res.clone()).catch(() => undefined) // storage full: just show it
        return res
      }),
    )
    return
  }

  const sameSite = url.origin === self.location.origin
  const fonts = url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com'
  if (!sameSite && !fonts) return
  // Cloud saving must always talk to the server, never to a saved copy.
  if (sameSite && url.pathname.includes('/api/')) return

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./', copy))
          return res
        })
        .catch(() => caches.match('./')),
    )
    return
  }

  // Hashed JS/CSS: prefer network so curriculum updates reach tablets;
  // fall back to cache when offline.
  const isVersionedAsset = /\.(?:js|css)$/.test(url.pathname)
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req)
      const fresh = fetch(req)
        .then((res) => {
          if (res.ok || res.type === 'opaque') cache.put(req, res.clone())
          return res
        })
        .catch(() => cached)
      if (isVersionedAsset) return fresh
      return cached ?? fresh
    }),
  )
})
