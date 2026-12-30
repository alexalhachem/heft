// Supersets: two exercises done back to back, with the break after both.
// A day is a list of blocks. A block is one exercise or a pair, and holds its steps in the order they are done.
// A step is { id, sets } and, in a pair, g (the pair it belongs to) and go (the next step follows at once).
import { MUSCLES, guess } from './data.js'

/** One round after another: a set of the first, then one of the second. */
function weave(a, b) {
  const g = `${a.id}+${b.id}`, steps = []
  for (let i = 0; i < Math.max(a.sets.length, b.sets.length); i++) {
    if (a.sets[i]) steps.push({ id: a.id, sets: [a.sets[i]], g, ...(b.sets[i] ? { go: true } : {}) })
    if (b.sets[i]) steps.push({ id: b.id, sets: [b.sets[i]], g })
  }
  return steps
}
const block = steps => {
  const ids = [...new Set(steps.map(s => s.id))]
  return { id: ids.length > 1 ? steps[0].g : ids[0], ids, sets: steps.flatMap(s => s.sets), steps }
}
export const single = e => block([{ id: e.id, sets: e.sets }])
export const couple = (a, b) => block(weave(a, b))
export const setsIn = (b, id) => b.steps.flatMap(s => s.id === id ? s.sets : [])
/** Steps in a row that belong to the same pair, put together again. */
export function group(steps) {
  const out = []
  for (const s of steps) s.g && out.at(-1)?.[0].g === s.g ? out.at(-1).push(s) : out.push([s])
  return out.map(block)
}
/** A day's exercises as blocks. A pair stands where the first of its two exercises is. */
export function blocks(list, pairs = []) {
  const used = new Set(), out = []
  for (const e of list) {
    if (used.has(e.id)) continue
    const [a, b] = (pairs.find(p => p.includes(e.id)) ?? []).map(id => list.find(x => x.id === id))
    if (a && b && a !== b && !used.has(a.id) && !used.has(b.id)) { used.add(a.id).add(b.id); out.push(couple(a, b)) } else { used.add(e.id); out.push(single(e)) }
  }
  return out
}
export const rounds = b => b.steps.filter(s => !s.go).length
/** One set more or fewer. For a pair that is a whole round. */
export function resize(b, by) {
  if (by > 0) return block(b.ids.length > 1 ? [...b.steps, ...weave(...b.steps[0].g.split('+').map(id => ({ id, sets: setsIn(b, id).slice(-1) })))]
    : b.steps[0].g ? [...b.steps, { ...b.steps.at(-1), sets: b.sets.slice(-1) }] : [{ ...b.steps[0], sets: [...b.sets, b.sets.at(-1)] }])
  if (b.ids.length < 2 && !b.steps[0].g) return b.sets.length > 1 ? block([{ ...b.steps[0], sets: b.sets.slice(0, -1) }]) : b
  if (rounds(b) < 2) return b
  const steps = b.steps.slice(0, -1)
  while (steps.at(-1).go) steps.pop()
  return block(steps)
}
/** Is the step after this one the other half of the same round? A pair taken apart and made again can put the same exercise next. */
export const goesOn = (steps, i) => !!steps[i]?.go && steps[i + 1]?.g === steps[i].g && steps[i + 1].id !== steps[i].id
/** Seconds between a set and the next one. After a round it is the longer break of the two. */
export function pause(steps, i, s, swap) {
  if (goesOn(steps, i)) return swap
  return Math.max(steps[i].sets[s].rest, goesOn(steps, i - 1) ? steps[i - 1].sets[0].rest : 0)
}
/** Total seconds: every set and everything between them. */
export function length(list, swap) {
  const steps = list.flatMap(b => b.steps), last = steps.length - 1
  return steps.reduce((t, x, i) => t + x.sets.reduce((n, s, j) => n + s.work + (i === last && j === x.sets.length - 1 ? 0 : pause(steps, i, j, swap)), 0), 0)
}

/* ---------- which two go together ---------- */
const HEAVY = /squat|dead.?lift|\brdls?\b|romanian|leg press|\bhack|good morning|rack.?pull|hip thrust/
const AGAINST = ['chest back', 'biceps triceps', 'quads hamstrings']
const heavy = e => e.main !== 'calves' && HEAVY.test(e.name.toLowerCase())
const works = e => { const g = guess(e.name); return [e.main, ...e.also, ...(g?.main === e.main ? g.also : [])] }
function how(a, b) {
  if (heavy(a) || heavy(b)) return 'heavy'
  const A = works(a), B = works(b), is = (x, y) => a.main === x && b.main === y || a.main === y && b.main === x
  if (A.includes(b.main) || B.includes(a.main)) return 'same'
  if (is('shoulders', 'back')) { const s = a.main === 'shoulders' ? a : b; return works(s).includes('triceps') ? 'against' : /rear|reverse|face/.test(s.name.toLowerCase()) ? 'same' : 'apart' }
  return AGAINST.some(p => is(...p.split(' '))) ? 'against' : 'apart'
}
/** Up to three good pairs from these exercises. Opposite muscles first, then the ones later in the day, so the first lift stays on its own. */
export function matches(list) {
  const all = list.flatMap((a, i) => list.slice(i + 1).map((b, j) => ({ a, b, how: how(a, b), at: 2 * i + j + 1 }))).filter(p => ['against', 'apart'].includes(p.how))
    .sort((x, y) => (x.how === 'apart') - (y.how === 'apart') || y.at - x.at), out = []
  for (const p of all) if (!out.some(q => [q.a, q.b].some(e => e === p.a || e === p.b))) out.push(p)
  return out.slice(0, 3)
}
export function verdict(a, b) {
  const h = how(a, b), both = [b.main, a.main].find(m => works(a).includes(m) && works(b).includes(m))
  return { good: h === 'against' || h === 'apart', text: { against: 'Good match. They work opposite muscles, so one rests while the other works.', apart: 'Good match. They work different muscles.', same: `Both work your ${both ? MUSCLES[both].name.toLowerCase() : 'upper back'}, so expect fewer reps on the second one.`, heavy: `${heavy(a) ? a.name : b.name} is heavy, so it’s better on its own.` }[h] }
}
