// The workout timer. Time is worked out from the clock, never counted, so it stays right after the phone sleeps.
import { store } from './store.js'
import { MUSCLES, guess } from './data.js'
import { kindOf, setScore, tierOf } from './rank.js'
import { couple, goesOn, group, pause, resize, setsIn, single } from './superset.js'
import { $, esc, icon, medal, badge, tile, tint, many, clock, toUnit, fromUnit, wstep, setText, ranks, forget, toast, hush } from './ui.js'
import { pm, goalText } from './views.js'
import { play, unlock } from './sound.js'

const P = $('#player'), TIMED = ['ready', 'set', 'rest']
let typedAt = 0
let held = false // paused only because the person was asked whether to leave
let L = rescue(store.live()), said = null, lock = null, after = () => {}, step = () => {}, told = ''
export const onLeave = fn => { after = fn }
export const onStep = fn => { step = fn }
export const running = () => !!L

const ex = () => store.item(L.list[L.e].id), total = () => L.list.reduce((t, x) => t + x.sets.length, 0)
const isLast = () => L.e === L.list.length - 1 && L.s === L.list[L.e].sets.length - 1
const following = () => L.s + 1 < L.list[L.e].sets.length ? [L.e, L.s + 1] : [L.e + 1, 0]
/* L.list is the order for today, in steps: an exercise with one or more of its sets. A superset is a row of steps with one
   set each, taking turns. The same exercise can be in many steps, so set numbers are counted over the whole list. */
/** The other half of the superset round follows this set at once. */
const goes = () => goesOn(L.list, L.e)
const brk = () => pause(L.list, L.e, L.s, store.me().swap)
const waiting = () => ['ready', 'wait'].includes(L.phase)
const begun = () => waiting() ? L.s : L.s + 1
const nth = () => L.list.slice(0, L.e).reduce((t, x) => t + (x.id === L.list[L.e].id ? x.sets.length : 0), 0) + L.s + 1
const setsOf = id => L.list.reduce((t, x) => t + (x.id === id ? x.sets.length : 0), 0)
/** What is still to do, first to last, as blocks (see superset.js). The set being done now, or just done, isn't part of it. */
export function queue() {
  if (!L) return []
  const now = L.list[L.e], rest = now.sets.slice(begun())
  return group([...(rest.length ? [{ ...now, sets: rest }] : []), ...L.list.slice(L.e + 1)])
}
/** Puts a new queue behind what has been done. Only today changes, never the saved day. */
function follow(next) {
  const n = begun(), wait = waiting(), list = []
  const put = x => { const was = list.at(-1); if (was?.id === x.id && !was.g && !x.g) was.sets = [...was.sets, ...x.sets]; else if (x.sets.length) list.push({ ...x }) }
  L.list.slice(0, L.e).forEach(put)
  put({ ...L.list[L.e], sets: L.list[L.e].sets.slice(0, n) })
  const e = list.length - 1, s = (list[e]?.sets.length ?? 0) - 1
  next.flatMap(b => b.steps).forEach(put)
  // Before a set starts, the timer points at the first one still to do. Otherwise it stays on the one just done.
  ;[L.e, L.s] = !wait ? [e, s] : s + 1 < (list[e]?.sets.length ?? 0) ? [e, s + 1] : [e + 1, 0]
  L.list = list
  if (L.phase === 'rest' && !next.length) L.phase = 'last'
  else if (L.phase === 'last' && next.length) { const r = brk() * 1000; Object.assign(L, { phase: 'rest', swap: goes(), total: r, end: Math.max(L.end + r, Date.now() + 15000), paused: false }) }
  // The other half of the superset isn't next any more, so this is a normal break.
  else if (L.phase === 'rest' && L.swap && !goes()) { const r = brk() * 1000; Object.assign(L, { swap: false, total: r, end: Date.now() + r, left: r }) }
  keep(); draw()
}
export function reorder(ids) {
  const now = queue(), next = ids.map(id => now.find(x => x.id === id))
  if (next.length === now.length && !next.includes(undefined)) follow(next) // if not, the workout moved on meanwhile
}
/** Before a set starts there has to be something left to do. */
export const onlyOne = () => !!L && waiting() && queue().length === 1
/** One set more or fewer of an exercise that is still to come. For a superset that is a round. */
export function changeSets(id, by) { follow(queue().map(x => x.id === id ? resize(x, by) : x)) }
/** Leaves an exercise or a superset out today. Returns how to put it back. */
export function skipToday(id) {
  const now = queue(), at = now.findIndex(x => x.id === id), x = now[at]
  if (!x || onlyOne()) return
  follow(now.filter(y => y !== x))
  return () => { if (L && !queue().some(y => y.ids.some(i => x.ids.includes(i)))) { const q = queue(); q.splice(at, 0, x); follow(q) } }
}
export function addToday(id) { if (L && !queue().some(x => x.ids.includes(id))) follow([...queue(), single(store.item(id))]) }
/** Takes one exercise out. If it was half of a superset, the other one stays. */
export function dropToday(id) {
  const x = queue().find(b => b.ids.includes(id))
  if (!x || x.ids.length < 2) return x && skipToday(id)
  const other = x.ids.find(i => i !== id)
  follow(queue().map(b => b.id === x.id ? single({ id: other, sets: setsIn(b, other) }) : b))
}
/** Makes a superset of two exercises that are still to come, or takes one apart. */
export function pairToday(a, b) {
  const now = queue(), [x, y] = [a, b].map(id => now.find(q => q.id === id))
  if (x && y && x !== y) follow(now.flatMap(q => q === y ? [] : q === x ? [couple(x, y)] : [q]))
}
export function splitToday(id) { follow(queue().flatMap(b => b.id === id ? b.ids.map(i => single({ id: i, sets: setsIn(b, i) })) : [b])) }

const keep = () => { if (L) L.at = Date.now(); store.setLive(L) }
/** Saves a workout to the history. */
function record(w, end) { store.save({ k: 'log', id: 'log-' + w.start, name: w.name, split: w.split, day: w.day, start: w.start, end, done: w.done, sets: w.sets }) }
/** A workout nobody finished is saved up to its last set, and one that can't be shown any more is closed. */
function rescue(w) {
  if (!w) return null
  const seen = w.at || w.end || w.start, broken = !Array.isArray(w.list) || !w.list[w.e]?.sets[w.s] || w.list.some(x => !store.item(x.id))
  // Until supersets came, a break had only one set to log.
  if (!broken && w.draft && !w.slots) { w.slots = [{ id: w.list[w.e].id, draft: w.draft, logged: w.logged, touched: w.touched }]; w.card = 0 }
  if (!broken && Date.now() - seen < 3 * 36e5) return w
  store.setLive(null)
  if (w.done) { record(w, Math.max(w.start + 6e4, Math.min(seen, Date.now()))); setTimeout(toast, 600, `${w.name} was still open, so Heft saved it`, { ms: 5000 }) }
  return null
}
const left = () => L.paused ? L.left : L.end - Date.now()

const today = id => (L?.sets ?? []).findLast(s => s.ex === id)
/** The same set in the last workout that had this exercise, or the last one it had. */
function lastTime(id, n) {
  const log = store.logs().find(l => l.sets.some(s => s.ex === id)), sets = log?.sets.filter(s => s.ex === id)
  return sets && (sets[n - 1] ?? sets.at(-1))
}

export function begin(w) {
  unlock(); hush()
  const list = w.list.flatMap(b => b.steps ?? [{ id: b.id, sets: b.sets }])
  if (!list.length) return
  L = { name: w.name, split: w.split, day: w.day, start: Date.now(), list, e: 0, s: 0, sets: [], done: 0, paused: false }
  const ready = store.me().ready
  ready ? enter('ready', ready) : enter('set', list[0].sets[0].work)
  awake()
}

/* A set that can be logged in the break. After a superset round there can be two, if the first one wasn't logged while
   switching. L.card is the one showing, L.owed the one carried over to the end of the round. */
function newSlot() {
  const e = ex(), k = kindOf(e), was = today(e.id) ?? lastTime(e.id, nth())
  return { id: e.id, draft: { w: was?.w ?? (k === 'body' ? 0 : 20), r: was?.r ?? 10, t: k === 'hold' ? L.took : 0 }, logged: false, touched: false }
}
const slot = () => L.slots[L.card]
/** Before the second half of a round starts. */
const carry = () => { L.owed = goes() ? L.slots.find(x => !x.logged) : null }

function enter(phase, s = 0, from = Date.now()) {
  Object.assign(L, { phase, total: s * 1000, end: from + s * 1000, paused: false, swap: phase === 'rest' && goes() })
  if (phase === 'rest' || phase === 'last') { L.slots = [...(L.owed ? [L.owed] : []), newSlot()]; L.card = 0; L.owed = null }
  if (phase === 'set') { L.began = from; L.idle = 0 }
  said = null; keep(); draw()
}
function finishSet(from) {
  // How long the set really took, without pauses: a hold can end before its time, or after it.
  L.took = Math.max(1, Math.round(((from ?? (L.paused ? L.stopped : Date.now())) - (L.began ?? Date.now()) - (L.idle ?? 0)) / 1000))
  L.done++
  if (isLast()) { play('rest'); return enter('last') }
  if (goes() && !store.me().swap) { L.slots = [newSlot()]; carry(); [L.e, L.s] = following(); return nextSet() }
  play('rest'); enter('rest', brk(), from)
}
function nextSet() { play('go'); enter('set', L.list[L.e].sets[L.s].work) }
function endRest(late) {
  keepTyped(); carry();
  [L.e, L.s] = following()
  // If the break ran out while the phone was asleep, wait for the person instead of starting a set without them.
  store.me().auto && !late ? nextSet() : (play('go'), enter('wait'))
}

function tick() {
  if (!L || L.paused || !TIMED.includes(L.phase)) return
  const ms = left(), s = Math.ceil(ms / 1000)
  if (ms <= 0) {
    // Someone is typing what they lifted. The next set can wait a moment.
    if (L.phase === 'rest' && (P.contains(document.activeElement) && document.activeElement.matches('input') || Date.now() - typedAt < 500)) { if (said !== 0) { said = 0; play('go'); paint() } return }
    const late = ms < -3000
    if (L.phase === 'ready') late ? enter('wait') : nextSet()
    else if (L.phase === 'set') finishSet(L.end)
    else endRest(late)
    return
  }
  if (s <= 3 && s !== said && s < L.total / 1000) play('tick')
  said = s; paint()
}
setInterval(tick, 200)
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); awake() } })
async function awake() { try { if (L && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null }) } } catch { /* the screen may dim */ } }

if (L) awake()

/* ---------- drawing ---------- */
function paint() {
  const t = $('.time b', P)
  if (!t || !TIMED.includes(L.phase)) return
  const ms = Math.max(0, left()), text = clock(Math.ceil(ms / 1000)), p = L.total ? ms / L.total : 0
  if (t.textContent !== text) { t.textContent = text; t.className = text.length > 4 ? 'long' : '' }
  $('.arc', P).style.strokeDashoffset = 1 - p
}

/** During a set: what to beat. */
function aimCard(e) {
  const was = today(e.id) ?? lastTime(e.id, nth()), best = ranks().byEx[e.id], t = best && tierOf(best.score)
  if (!was) return `<div class="card"><div class="earn">${tile(e.main)}<span><b>First time</b><small>Log it after the set to earn points</small></span></div></div>`
  return `<div class="card"><div class="earn aim"><span><small>${today(e.id) ? 'Last set' : 'Last time'}</small><b class="num">${setText(e, was)}</b></span>${t?.goal ? `<span style="${tint(t)}"><small>For ${t.next}</small><b class="num">${goalText(e, best.set, t.goal)}</b></span>` : t ? '' : '<span><small>Fresh start</small><b>Any set counts</b></span>'}${medal(t ?? tierOf(0), e.main)}</div></div>`
}
function logCard() {
  const { id, draft: d, logged } = slot(), e = store.item(id), k = kindOf(e), u = store.me().unit
  const s = { ex: e.id, w: d.w, r: d.r, t: d.t, bw: store.me().bw }, score = setScore(e, s, store.me()), t = tierOf(score)
  const field = (label, act, id, v) => `<div class="opt"><b>${label}</b>${pm(label, act, `<input id="${id}" inputmode="decimal" aria-label="${label}" value="${v}">`)}</div>`
  // In a superset it has to say which of the two exercises this is.
  const head = L.slots.length > 1 ? `<div class="seg tabs">${L.slots.map((x, i) => `<button data-p="card" data-i="${i}" aria-pressed="${i === L.card}">${x.logged ? icon('checkmark') : ''}<span>${esc(store.item(x.id).name)}</span></button>`).join('')}</div>` : L.swap ? `<p class="which">${esc(e.name)}</p>` : ''
  if (logged) return `${head}<div class="earn" style="${tint(t)}">${medal(t, e.main)}<span><b class="num">${setText(e, s)}</b><small class="num">${t.label}, ${many(score, 'point')}</small></span><button class="plain" data-p="change" aria-label="Change this set">${icon('create-outline')}</button></div>`
  return `${head}${k === 'hold' ? field('Seconds held', 'p-t', 'pt', d.t) : field(k === 'body' ? `Added ${u}` : guess(e.name)?.hand ? `${u} each hand` : `Weight, ${u}`, 'p-w', 'pw', toUnit(d.w)) + field('Reps', 'p-r', 'pr', d.r)}
    <div class="earn" style="${tint(t)}"><span id="em">${medal(t, e.main)}</span><span><b id="el">${t.label}</b><small class="num" id="es">${many(score, 'point')}</small></span><button class="chip log" data-p="log">Log set</button></div>`
}
function refreshEarn() {
  const e = store.item(slot().id), score = setScore(e, { ...slot().draft, bw: store.me().bw }, store.me()), t = tierOf(score)
  $('#em', P).innerHTML = medal(t, e.main); $('#el', P).textContent = t.label; $('#es', P).textContent = many(score, 'point')
}

export function draw() {
  const now = queue().map(x => x.id + ' ' + x.sets.length).join() + (L ? waiting() : '')
  if (now !== told) { told = now; queueMicrotask(step) }
  if (!L) { P.className = ''; P.innerHTML = ''; return }
  const e = ex(), ph = L.phase, cur = L.done, all = total(), swap = ph === 'rest' && L.swap, steps = L.list.flatMap((x, i) => x.sets.map(() => goesOn(L.list, i)))
  const upE = ph === 'rest' ? following() : ph !== 'last' && goes() ? [L.e + 1, 0] : null, up = upE && store.item(L.list[upE[0]].id), upN = up && (up.id === e.id ? nth() + 1 : L.list.slice(0, upE[0]).reduce((t, x) => t + (x.id === up.id ? x.sets.length : 0), 0) + 1)
  const twin = ph === 'rest' && !swap && goesOn(L.list, upE[0]) && store.item(L.list[upE[0] + 1].id), title = swap ? up : e
  P.className = 'on'; P.dataset.phase = ph; P.style.cssText = ''
  P.innerHTML = `<div class="ptop"><button class="round" data-p="quit" aria-label="End workout">${icon('close')}</button>
      <div class="segs ${all > 16 ? 'tight' : ''}" role="img" aria-label="${cur} of ${all} sets done">${all > 30 ? `<i class="d" style="flex:${cur}"></i><i style="flex:${all - cur}"></i>` : Array.from({ length: all }, (_, i) => `<i class="${i < cur ? 'd' : i === cur && ph === 'set' ? 'n' : ''}${steps[i] ? ' j' : ''}"></i>`).join('')}</div><button class="round" data-p="order" aria-label="Today’s order">${icon('list')}</button></div>
    <div class="pname" aria-live="polite"><p>${L.paused ? 'Paused' : swap ? 'Straight to' : ph === 'rest' ? 'Break' : ph === 'last' ? 'Last set done' : ph === 'ready' ? 'Get ready' : `Set ${nth()} of ${setsOf(e.id)}`}</p><h1>${esc(title.name)}</h1></div>
    <div class="face"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47"/><circle class="arc" cx="50" cy="50" r="47" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${TIMED.includes(ph) || ph === 'last' ? 0 : 1}"/></svg>
      <div class="time" role="timer"><b>${ph === 'wait' ? 'Go' : ph === 'last' ? icon('checkmark') : ''}</b></div></div>
    ${TIMED.includes(ph) ? `<div class="ctl"><button data-p="less" aria-label="15 seconds less">−15</button><button class="main" data-p="pause" aria-label="${L.paused ? 'Resume' : 'Pause'}">${icon(L.paused ? 'play' : 'pause')}</button><button data-p="more" aria-label="15 seconds more">+15</button></div>` : ''}
    <div class="pcard">${ph === 'rest' || ph === 'last' ? `<div class="card" id="logcard">${logCard()}</div>` : aimCard(e)}
      ${swap ? '<button class="big" data-p="skip">Start now</button>' : ph === 'rest' ? `<div class="nextup"><button class="what" data-p="order">${tile(up.main)}<span><small>Next, ${twin ? 'superset' : `set ${upN} of ${setsOf(up.id)}`}</small><b>${esc(up.name)}${twin ? ` + ${esc(twin.name)}` : ''}</b></span></button><button class="chip" data-p="skip">Skip break</button></div>`
        : ph === 'last' ? `<div class="two"><button class="big quiet" data-p="again">One more ${mate() ? 'round' : 'set'}</button><button class="big" data-p="end">Finish workout</button></div>`
        : `${up ? `<div class="nextup">${tile(up.main)}<span><small>Straight after</small><b>${esc(up.name)}</b></span></div>` : ''}<button class="big" data-p="${ph === 'set' ? 'finish' : 'go'}">${ph === 'set' ? 'Finish set' : 'Start set'}</button>`}</div>`
  paint()
}

/* ---------- actions ---------- */
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }
const bump = (k, d) => {
  const D = slot().draft
  if (k === 'w') D.w = fromUnit(Math.min(1500, Math.max(0, d > 0 ? Math.floor(toUnit(D.w) / wstep() + 1.001) * wstep() : Math.ceil(toUnit(D.w) / wstep() - 1.001) * wstep())))
  if (k === 'r') D.r = Math.min(300, Math.max(0, D.r + d))
  if (k === 't') D.t = Math.min(3600, Math.max(0, D.t + d * 5))
  const f = $('#p' + k, P); if (f) f.value = k === 'w' ? toUnit(D.w) : D[k]
  slot().touched = true; keep(); refreshEarn()
}
/** Adds a set from the card to the workout. */
function logSet(x = slot()) {
  const e = store.item(x.id), k = kindOf(e), d = x.draft
  const set = { ex: e.id, w: k === 'hold' ? 0 : d.w, r: k === 'hold' ? 0 : d.r, ...(k === 'hold' ? { t: d.t } : {}), bw: store.me().bw }
  if (!setScore(e, set, store.me())) return
  L.sets.push(set); x.logged = true; keep(); forget()
  return set
}
/** Numbers someone typed but didn't log are kept when the break ends. Suggested ones they never touched are not. */
function keepTyped() {
  if (!L || !['rest', 'last'].includes(L.phase)) return
  const sets = L.slots.filter(x => x.touched && !x.logged).map(logSet).filter(Boolean)
  if (sets.length) toast(`Logged ${sets.map(s => setText(store.item(s.ex), s)).join(' and ')}`, { high: true })
}
const DO = {
  less() { const ms = Math.max(1000, left() - 15000); L.paused ? L.left = ms : L.end = Date.now() + ms; keep(); paint() },
  more() { const ms = left() + 15000; L.total = Math.max(L.total, ms); L.paused ? L.left = ms : L.end = Date.now() + ms; keep(); paint() },
  pause() { if (L.paused) { L.end = Date.now() + L.left; L.idle = (L.idle ?? 0) + Date.now() - (L.stopped ?? Date.now()); L.paused = false } else { L.left = left(); L.stopped = Date.now(); L.paused = true } keep(); draw() },
  finish: () => finishSet(),
  go: () => nextSet(),
  skip: () => { keepTyped(); carry(); [L.e, L.s] = following(); nextSet() },
  again: () => follow(group([...(mate() ? [mate()] : []), { ...L.list[L.e], sets: [L.list[L.e].sets[L.s]] }])),
  card(b) { L.card = +b.dataset.i; keep(); $('#logcard', P).innerHTML = logCard() },
  change() { L.sets.splice(L.sets.findLastIndex(s => s.ex === slot().id), 1); slot().logged = false; forget(); keep(); $('#logcard', P).innerHTML = logCard() },
  log() {
    const e = store.item(slot().id), k = kindOf(e), before = ranks(), set = logSet()
    if (!set) return toast(k === 'hold' ? 'Add how long you held it' : k === 'lift' && !slot().draft.w ? 'Add the weight you lifted' : 'Add how many reps you did', { high: true })
    const other = L.slots.findIndex(x => !x.logged)
    if (other >= 0) L.card = other
    keep(); $('#logcard', P).innerHTML = logCard()
    const now = ranks(), m = [e.main, ...e.also].map(m => [m, now.muscles[m].tier, before.muscles[m].tier]).find(([, a, b]) => rung(a) > rung(b))
    if (m) { play('up'); toast(`${MUSCLES[m[0]].name} reached ${m[1].label}`, { art: medal(m[1], m[0]), high: true, ms: 4200 }) }
    else if (before.byEx[e.id] && now.byEx[e.id].score > before.byEx[e.id].score) { play('up'); toast(`New best: ${setText(e, set)}`, { art: medal(tierOf(now.byEx[e.id].score), e.main), high: true, ms: 3600 }) }
    else play('log')
  },
  end: () => finish(),
}
/** The first half of the round that was just done, if this was a superset. */
const mate = () => goesOn(L.list, L.e - 1) ? L.list[L.e - 1] : null
const rung = t => t.id === 'none' ? 0 : t.index * 3 + t.step
P.addEventListener('click', ev => {
  const b = ev.target.closest('[data-p], [data-act^="p-"]')
  if (!b) return
  if (b.dataset.act) return bump(b.dataset.act[2], +b.dataset.d)
  if (b.dataset.p === 'quit') { if (L && TIMED.includes(L.phase) && !L.paused) { DO.pause(); held = true } return after('quit') }
  if (b.dataset.p === 'order') { if (L.phase === 'ready' && !L.paused) { DO.pause(); held = true } return after('order') }
  if (b.dataset.p === 'leave') { P.className = ''; P.innerHTML = ''; return after('done') }
  unlock(); if (L) DO[b.dataset.p](b)
})
P.addEventListener('input', ev => {
  const k = { pw: 'w', pr: 'r', pt: 't' }[ev.target.id], v = num(ev.target.value)
  if (!k) return
  slot().touched = true
  slot().draft[k] = v == null ? 0 : k === 'w' ? fromUnit(Math.min(v, 3000)) : Math.min(Math.round(v), 3600)
  keep(); refreshEarn()
})
P.addEventListener('focusout', () => { typedAt = Date.now() })
P.addEventListener('focusin', ev => { if (ev.target.matches('input')) ev.target.select() })

/** Carry on after "Keep going". */
export function back() { if (held && L?.paused) DO.pause(); held = false }
/** Throws the workout away. Returns how to get it back. */
export function discard() {
  const was = L
  if (was && TIMED.includes(was.phase) && !was.paused) DO.pause()
  L = null; store.setLive(null); forget(); lock?.release(); draw()
  return was?.done ? () => { if (!L) { L = was; keep(); forget(); draw(); awake() } } : null
}
export const done = () => L?.done ?? 0

export function finish() {
  hush()
  // Someone who forgot to press Finish didn't train until now.
  const end = Date.now() - L.at > 20 * 6e4 ? L.at : Date.now()
  keepTyped()
  const me = store.me(), all = store.exercises(), live = L
  if (!live.done) { discard(); return after('done') }
  L = null; store.setLive(null); lock?.release()
  forget(); const before = ranks()
  record(live, end)
  forget()
  const now = ranks(), ups = Object.keys(MUSCLES).map(m => ({ m, t: now.muscles[m].tier, gain: now.muscles[m].score - before.muscles[m].score, was: before.muscles[m].tier }))
    .filter(u => rung(u.t) > rung(u.was)).sort((a, b) => b.t.index - a.t.index || b.gain - a.gain)
  const big = rung(now.tier) > rung(before.tier) ? null : ups[0], t = big ? big.t : now.tier, rest = ups.filter(u => u !== big)
  const vol = live.sets.reduce((v, s) => v + (kindOf(all[s.ex]) === 'lift' ? s.w * s.r : 0), 0)
  const mins = Math.max(1, Math.round((end - live.start) / 6e4))
  const did = [...new Set(live.sets.map(s => s.ex))].map(id => { const e = all[id], sets = live.sets.filter(s => s.ex === id), best = sets.reduce((a, b) => setScore(e, b, me) > setScore(e, a, me) ? b : a); return { e, n: sets.length, best, top: before.byEx[id] && setScore(e, best, me) > before.byEx[id].score } })
  if (ups.length || rung(now.tier) > rung(before.tier) || did.some(d => d.top)) play('up')
  P.className = 'on done'; P.dataset.phase = 'done'; P.style.cssText = ''
  P.innerHTML = `<div class="scroll"><div class="crown" style="${tint(t)}">${big ? medal(t, big.m) : badge(t)}<h1>${big ? `${MUSCLES[big.m].name} reached ${t.label}` : rung(now.tier) > rung(before.tier) ? `You reached ${t.label}` : 'Workout done'}</h1>
      <small class="num">${big ? `+${many(big.gain, 'point')}` : now.score ? `${many(now.score, 'point')} overall${now.score > before.score ? `, up ${now.score - before.score}` : ''}` : 'Log weights next time to earn a rank'}</small></div>
    <div class="card"><div class="stats"><div><b>${mins}</b><small>minute${mins === 1 ? '' : 's'}</small></div><div><b>${live.done}</b><small>set${live.done === 1 ? '' : 's'}</small></div><div><b>${Math.round(toUnit(vol)).toLocaleString('en-GB')}</b><small>${me.unit} lifted</small></div></div></div>
    ${rest.length ? `<div class="sub"><h2>${big || rung(now.tier) > rung(before.tier) ? 'Also ranked up' : 'Ranked up'}</h2></div><div class="grid">${rest.map(u => `<div style="${tint(u.t)}">${medal(u.t, u.m)}<b>${MUSCLES[u.m].name}</b><small>${u.t.label}</small></div>`).join('')}</div>` : ''}
    ${did.length ? `<div class="sub"><h2>Best sets</h2></div><ul class="card list">${did.map(d => `<li class="row">${tile(d.e.main)}<span><b>${esc(d.e.name)}</b><small class="num">${setText(d.e, d.best)}</small></span>${d.top ? '<em>New best</em>' : ''}</li>`).join('')}</ul>` : ''}</div>
    <div class="foot"><button class="big" data-p="leave">Done</button></div>`
}
