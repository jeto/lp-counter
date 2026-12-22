// Classic script on purpose: the page cached by the first version of the app
// loads this file too, and this is how that page gets the new service worker.
if ('serviceWorker' in navigator) {
  // Reload when a new worker takes over, but not on the very first install,
  // when the page was not controlled before.
  let controller = navigator.serviceWorker.controller
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const hadController = Boolean(controller)
    controller = navigator.serviceWorker.controller
    if (!hadController || reloading) return
    reloading = true
    window.location.reload()
  })

  navigator.serviceWorker
    .register('sw.js')
    .then((registration) => {
      registration.update().catch(() => {})
      // An installed app can stay open for days, so check again when it
      // comes back to the front.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {})
      })
    })
    .catch((error) => console.error('Service worker registration failed', error))
}
