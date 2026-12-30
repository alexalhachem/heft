// Small pieces shared by every screen.
import { store } from './store.js'
import { rankAll, kindOf } from './rank.js'

export const $ = (s, r = document) => r.querySelector(s)
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
export const phone = $('#phone')

export { icon } from './icons.js'
export { medal, badge, tile } from './badge.js'
export const tint = t => `--ink:${t.ink};--mid:${t.mid};--lo:${t.lo}`
export const bar = pct => `<div class="bar" style="--p:${Math.max(0, Math.min(1, pct)).toFixed(3)}">${pct > 0 ? '<i></i>' : ''}</div>`
export const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`

/* numbers */
export const secs = s => s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60} min`
export const clock = s => s < 60 ? String(s) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const LB = 2.20462
export const toUnit = kg => store.me().unit === 'lb' ? Math.round(kg * LB * 2) / 2 : Math.round(kg * 100) / 100
export const fromUnit = v => store.me().unit === 'lb' ? v / LB : v
export const wstep = () => store.me().unit === 'lb' ? 5 : 2.5
export const kg = v => `${toUnit(v)} ${store.me().unit}`
export const range = list => { const a = [...new Set(list)]; return a.length === 1 ? secs(a[0]) : `${secs(Math.min(...a))} to ${secs(Math.max(...a))}` }
export const plan = ex => `${ex.sets.length} × ${range(ex.sets.map(s => s.work))}, ${range(ex.sets.map(s => s.rest))} break`
export const setText = (ex, s) => {
  const k = kindOf(ex)
  if (k === 'hold') return `${secs(s.t)} hold`
  if (k === 'body') return s.w ? `${s.r} reps + ${kg(s.w)}` : `${s.r} reps`
  return `${kg(s.w)} × ${s.r}`
}
export const minutes = s => `${Math.max(1, Math.round(s / 60))} min`

/* ranks, worked out once per change */
const LATELY = 42 * 864e5
let cache = {}
export const forget = () => { cache = {} }
const since = (key, from) => cache[key] ??= rankAll([...store.logs().filter(l => l.end > from()).flatMap(l => l.sets), ...(store.live()?.sets ?? [])], store.exercises(), store.me())
/** The ranks shown everywhere: the best sets, since the last fresh start if there was one. */
export const ranks = () => since('best', () => store.me().from)
/** The same from the last 6 weeks only. */
export const lately = () => since('now', () => Math.max(store.me().from, Date.now() - LATELY))
/** The same from every workout there is. */
export const ever = () => store.me().from ? since('ever', () => 0) : ranks()

/* toast */
let timer
export const hush = () => $('#toast').classList.remove('on')
export function toast(text, { art, action, run, high, ms = 3200 } = {}) {
  const t = $('#toast')
  t.innerHTML = `${art || ''}<span></span>${action ? `<button>${action}</button>` : ''}`
  $('span', t).textContent = text
  if (action) $('button', t).onclick = () => { t.classList.remove('on'); run() }
  t.classList.toggle('high', !!high); t.classList.add('on')
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), action ? 6000 : ms)
}
