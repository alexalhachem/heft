// Turns logged sets into scores (1 to 1000), and scores into tiers.
import { TIERS, NO_TIER, MUSCLES, guess } from './data.js'

const SHARE = .75 // what a set gives to the muscles an exercise also works
const WOMEN = { upper: .62, lower: .75 }

export const kindOf = ex => ex.kind
/** What the exercise is judged against: its own standard if the name is known and fits the muscle, or else the muscle's. */
function mark(ex) {
  const g = guess(ex.name)
  if (g && g.kind === ex.kind && [g.main, ...g.also].includes(ex.main)) return g
  return ex.kind === 'hold' ? { std: ex.main === 'abs' ? 300 : 120 } : ex.kind === 'body' ? { std: 2.1, frac: .7 } : { std: MUSCLES[ex.main].base }
}

/** The load that scores 900 for this exercise at this bodyweight. Heavier lifters need a smaller multiple. */
const standard = (ex, bw, std) => {
  const sex = std === 'women' ? (MUSCLES[ex.main].upper ? WOMEN.upper : WOMEN.lower) : 1
  return mark(ex).std * 80 * (bw / 80) ** .67 * sex
}
const clamp = n => Math.max(1, Math.min(1000, Math.round(n)))
/* Light sets say less about strength, so after 12 reps each one counts half. A weight's own reps stop counting at 30. */
const SOLID = 12, MOST = { lift: 30, body: 120 }
const worth = (r, kind) => { const n = Math.min(r, MOST[kind]); return n > SOLID ? SOLID + (n - SOLID) / 2 : n }
const repsFor = n => Math.ceil((n > SOLID ? SOLID + (n - SOLID) * 2 : n) - 1e-9)
/** Estimated one-rep max (Epley). */
export const oneRep = (load, r, kind = 'lift') => load * (1 + worth(r, kind) / 30)

/** Score of one set. Estimated one-rep max against the standard, or seconds held for a timed hold. */
export function setScore(ex, set, me) {
  const kind = kindOf(ex), bw = set.bw || me.bw
  if (kind === 'hold') return set.t > 0 ? clamp(900 * (set.t / mark(ex).std) ** .7) : 0
  if (!(set.r > 0)) return 0
  const load = kind === 'body' ? bw * (mark(ex).frac ?? 1) + (set.w || 0) : set.w
  if (!(load > 0)) return 0
  return clamp(900 * oneRep(load, set.r, kind) / standard(ex, bw, me.std))
}

/** What to do on this exercise, at the same reps, to score `target`. */
export function goalFor(ex, set, me, target) {
  const kind = kindOf(ex), x = target / 900
  if (kind === 'hold') return { t: Math.ceil(mark(ex).std * x ** (1 / .7) / 5) * 5 }
  const need = x * standard(ex, me.bw, me.std)
  if (kind === 'body') {
    const load = me.bw * (mark(ex).frac ?? 1) + (set.w || 0), reps = repsFor((need / load - 1) * 30)
    if (reps <= Math.max(30, Math.min(set.r + 10, MOST.body))) return { w: set.w || 0, r: Math.max(1, reps) }
    return { w: need / oneRep(1, set.r, kind) - me.bw * (mark(ex).frac ?? 1), r: set.r }
  }
  return { w: need / oneRep(1, set.r), r: set.r }
}

export function tierOf(score) {
  if (!score) return { ...NO_TIER, label: 'Unranked', step: 0, pct: 0, next: null, toNext: 0 }
  let i = TIERS.length - 1
  while (TIERS[i].from > score) i--
  const t = TIERS[i], top = TIERS[i + 1]?.from ?? 1000, third = (top - t.from) / 3
  if (i === TIERS.length - 1) return { ...t, index: i, step: 3, label: t.name, pct: (score - t.from) / (top - t.from), next: null, toNext: 0 }
  const step = Math.min(2, Math.floor((score - t.from) / third)), roman = ['I', 'II', 'III']
  const end = Math.ceil(t.from + third * (step + 1))
  return {
    ...t, index: i, step: step + 1, label: `${t.name} ${roman[step]}`,
    pct: (score - t.from - third * step) / third, toNext: Math.max(1, end - score), goal: end,
    next: step < 2 ? `${t.name} ${roman[step + 1]}` : TIERS[i + 1].name + (i + 1 < TIERS.length - 1 ? ' I' : ''),
  }
}

/** Best score for every muscle, the lifts behind it, and the overall rank. */
export function rankAll(sets, exercises, me) {
  const muscles = Object.fromEntries(Object.keys(MUSCLES).map(m => [m, { score: 0, lifts: [] }])), byEx = {}
  for (const set of sets) {
    const ex = exercises[set.ex]
    if (!ex) continue
    const score = setScore(ex, set, me)
    if (score > (byEx[ex.id]?.score ?? 0)) byEx[ex.id] = { ex, set, score }
  }
  for (const best of Object.values(byEx)) {
    const give = (m, share) => muscles[m].lifts.push({ ...best, share, points: Math.round(best.score * share) })
    give(best.ex.main, 1)
    for (const m of best.ex.also) if (m !== best.ex.main) give(m, SHARE)
  }
  let sum = 0, total = 0
  for (const [m, r] of Object.entries(muscles)) {
    r.lifts.sort((a, b) => b.points - a.points)
    r.score = r.lifts[0]?.points ?? 0
    r.tier = tierOf(r.score)
    sum += r.score * MUSCLES[m].weight; total += MUSCLES[m].weight
  }
  const score = Math.round(sum / total)
  return { muscles, byEx, score, tier: tierOf(score) }
}
