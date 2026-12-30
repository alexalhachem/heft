// Every picture in the app that isn't a stock icon: rank badges, muscle badges and muscle tiles.
// All vector, built from one shape per tier and one crop of the body per muscle.
import { TIERS, NO_TIER, MUSCLES } from './data.js'
import { BODY } from './body.js'

const f = n => +n.toFixed(2)
/** Closed path through points with softened corners. r: how far from each corner the curve starts. */
function soft(pts, r) {
  return pts.map((p, i) => {
    const a = pts.at(i - 1), b = pts[(i + 1) % pts.length]
    const to = q => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), k = Math.min(r, l / 2) / l; return [f(p[0] + dx * k), f(p[1] + dy * k)] }
    return `${i ? 'L' : 'M'}${to(a)}Q${f(p[0])},${f(p[1])} ${to(b)}`
  }).join('') + 'Z'
}
const ring = (n, R, turn = 0, r2 = R) => Array.from({ length: r2 === R ? n : n * 2 }, (_, i, ) => {
  const k = r2 === R ? n : n * 2, a = (i / k) * 2 * Math.PI - Math.PI / 2 + turn, q = i % 2 && r2 !== R ? r2 : R
  return [50 + q * Math.cos(a), 50 + q * Math.sin(a)]
})
// Outline of each tier, more elaborate the higher it is. s scales it about the middle.
const OUTLINE = {
  none: () => soft(ring(4, 60, Math.PI / 4), 24),
  iron: () => soft(ring(4, 60, Math.PI / 4), 24),
  bronze: () => 'M50,4a46,46 0 1 1 0,92a46,46 0 1 1 0,-92Z',
  silver: () => soft([[50, 4], [90, 15], [90, 52], [77, 78], [50, 97], [23, 78], [10, 52], [10, 15]], 11),
  gold: () => soft(ring(6, 49), 12),
  platinum: () => soft(ring(8, 49, Math.PI / 8), 9),
  emerald: () => soft(ring(8, 50, 0, 43), 11),
  diamond: () => soft([[25, 8], [75, 8], [98, 38], [50, 97], [2, 38]], 7),
  master: () => soft(ring(10, 50, 0, 41), 7),
  legend: () => soft(ring(12, 51, 0, 40), 4),
}
const PATH = Object.fromEntries(Object.entries(OUTLINE).map(([k, v]) => [k, v()]))
const STAR = soft(ring(5, 20, 0, 9), 3.2)
const CROWN = 'M30,68L25,38Q24.5,34.5 27.6,36.4L38.5,44.5L47.6,29.8Q50,26.4 52.4,29.8L61.5,44.5L72.4,36.4Q75.5,34.5 75,38L70,68Q69.6,71 66.6,71H33.4Q30.4,71 30,68Z'
const ALL = [...TIERS, NO_TIER]

// Where to crop the body for each muscle: side, middle x, middle y, width.
const CROP = {
  chest: ['front', 363, 390, 330], back: ['back', 1087, 450, 400], shoulders: ['front', 363, 350, 400], traps: ['back', 1087, 330, 330],
  biceps: ['front', 518, 455, 215], triceps: ['back', 1243, 445, 225], forearms: ['front', 575, 590, 270], abs: ['front', 363, 550, 340],
  glutes: ['back', 1087, 690, 330], quads: ['front', 363, 800, 400], hamstrings: ['back', 1087, 850, 380], calves: ['back', 1087, 1080, 380],
}

/** Shared gradients and body art. Goes into the page once, and every picture refers to it. */
export const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
${ALL.map(t => `<linearGradient id="r-${t.id}" x1=".2" y1="0" x2=".8" y2="1"><stop stop-color="${t.hi}"/><stop offset=".55" stop-color="${t.mid}"/><stop offset="1" stop-color="${t.lo}"/></linearGradient>
<linearGradient id="f-${t.id}" x1=".2" y1="0" x2=".8" y2="1"><stop stop-color="${t.mid}"/><stop offset="1" stop-color="${t.lo}"/></linearGradient>
<clipPath id="c-${t.id}"><path d="${PATH[t.id]}" transform="translate(50 50) scale(.83) translate(-50 -50)"/></clipPath>`).join('')}
${Object.keys(MUSCLES).map(m => { const [side, x, y, w] = CROP[m]; return `<symbol id="m-${m}" viewBox="${x - w / 2} ${y - w / 2} ${w} ${w}" preserveAspectRatio="xMidYMid slice"><path d="${Object.entries(BODY[side]).filter(([k]) => k !== m).map(([, d]) => d).join('')}" opacity="var(--rest,.34)"/><path d="${BODY[side][m]}" fill="var(--hit,currentColor)"/></symbol>` }).join('')}
</defs></svg>`

const plate = t => `<path d="${PATH[t.id]}" fill="url(#r-${t.id})"/><path d="${PATH[t.id]}" transform="translate(50 50) scale(.83) translate(-50 -50)" fill="url(#f-${t.id})"/>`
const shine = t => `<path d="M-10,-10H78L22,110H-10Z" fill="#fff" opacity=".13" clip-path="url(#c-${t.id})"/>`

const dull = t => t.id === 'none' ? 'opacity=".5"' : ''

/** A muscle's badge at a tier. */
export const medal = (t, m, cls = '') => `<svg class="bdg ${cls}" viewBox="0 0 100 100" aria-hidden="true">${plate(t)}<g clip-path="url(#c-${t.id})" fill="#fff" color="#fff" ${dull(t)}><use href="#m-${m}" x="8" y="8" width="84" height="84"/></g>${shine(t)}</svg>`

const STARS = { 1: [[50, 50, 1.25]], 2: [[34, 52, .82], [66, 52, .82]], 3: [[50, 38, .82], [32, 63, .66], [68, 63, .66]] }
/** The overall badge. Stars show the division: one, two or three. */
export const badge = (t, cls = '') => `<svg class="bdg ${cls}" viewBox="0 0 100 100" aria-hidden="true">${plate(t)}${shine(t)}<g ${dull(t)}>${t.id === 'legend' ? `<path d="${CROWN}" transform="translate(0 2.4)" fill="${t.lo}" opacity=".55"/><path d="${CROWN}" fill="#fff"/>` : (STARS[t.step || 1]).map(([x, y, s]) => `<path d="${STAR}" transform="translate(${x} ${y + 2.2}) scale(${s}) translate(-50 -50)" fill="${t.lo}" opacity=".55"/><path d="${STAR}" transform="translate(${x} ${y}) scale(${s}) translate(-50 -50)" fill="#fff"/>`).join('')}</g></svg>`

/** A square picture of a muscle, for lists and buttons. */
export const tile = (m, cls = '') => `<span class="tile ${cls}"><svg viewBox="0 0 100 100" aria-hidden="true" fill="currentColor"><use href="#m-${m}" width="100" height="100"/></svg></span>`
