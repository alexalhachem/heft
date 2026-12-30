// On its own web page Heft can sit on the home screen and open with no signal. Inside Claude neither applies.
if (!window.claude) {
  navigator.serviceWorker?.register('sw.js').catch(() => { /* needs a connection, nothing else changes */ })
  navigator.storage?.persist?.().catch(() => {}) // asks the browser not to clear the workouts when it is short of space
}
