// Short tones made in the browser, so there is nothing to download. Must be unlocked by a tap.
import { store } from './store.js'
let ctx
export function unlock() { try { (ctx ??= new AudioContext()).resume() } catch { /* no audio here */ } }
function tone(freq, at, len, vol = .22, type = 'triangle') {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.value = freq
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + len)
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02)
}
const SOUNDS = {
  tick: () => tone(660, 0, .12),
  go: () => { tone(880, 0, .16, .3); tone(1320, .12, .42, .3) },
  rest: () => { tone(660, 0, .2, .3); tone(440, .16, .5, .3) },
  log: () => tone(990, 0, .1, .14),
  up: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .5, .22)),
}
export function play(name) {
  if (!store.me().sound || !ctx) return
  try { ctx.resume(); SOUNDS[name]() } catch { /* silent */ }
  if (name !== 'log' && name !== 'tick') navigator.vibrate?.(name === 'go' ? [80, 60, 160] : 220)
}
