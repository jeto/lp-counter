// Stale-while-revalidate: answer from the cache at once, refresh the cache from
// the network in the background. A deploy shows up on the launch after the
// refresh. Change CACHE only when old cached files must not be served at all.
const CACHE = 'lp-counter-v1'

// Caches this app has used. Other apps on the same origin keep theirs.
const isOwnOldCache = (name) => name !== CACHE && (name === 'cache_v1' || name.startsWith('lp-counter-'))

const SHELL = [
  './',
  'index.js',
  'style.css',
  'manifest.json',
  'js/app.js',
  'js/store.js',
  'js/migrate.js',
  'js/format.js',
  'js/ui.js',
  'fonts/montserrat-latin.woff2',
  'icons/logo192.png',
  'icons/logo512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  const activated = activate()
  event.waitUntil(activated)
  // Pages of the first version may run an index.js from the HTTP cache that
  // does not reload on a worker change, so reload them from here. This must
  // not be part of waitUntil: the reload's fetch waits for activation to end.
  activated.then((upgradingFromFirstVersion) => {
    if (upgradingFromFirstVersion) reloadWindows()
  })
})

// Returns true when the first version of the app was installed before.
async function activate() {
  const names = await caches.keys()
  await Promise.all(names.filter(isOwnOldCache).map((name) => caches.delete(name)))
  await self.clients.claim()
  return names.includes('cache_v1')
}

async function reloadWindows() {
  const windows = await self.clients.matchAll({ type: 'window' })
  for (const client of windows) client.navigate(client.url).catch(() => {})
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(respond(event, request))
})

async function respond(event, request) {
  const cache = await caches.open(CACHE)
  const isNavigation = request.mode === 'navigate'
  const cached = await cache.match(request, { ignoreSearch: isNavigation })

  // no-cache revalidates with the server instead of trusting the HTTP cache.
  const fromNetwork = fetch(request, { cache: 'no-cache' }).then((response) => {
    if (response.ok) event.waitUntil(cache.put(request, response.clone()))
    return response
  })

  if (cached) {
    event.waitUntil(fromNetwork.catch(() => {}))
    return cached
  }
  try {
    return await fromNetwork
  } catch (error) {
    const shell = isNavigation && (await cache.match('./'))
    if (shell) return shell
    throw error
  }
}
