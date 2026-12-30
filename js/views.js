// The five tabs and the sheets that slide over them. Each function returns HTML for the current data.
import { store } from './store.js'
import { MUSCLES, TIERS, KINDS, WEEK } from './data.js'
import { BODY } from './body.js'
import { goalFor, kindOf, oneRep, setScore, tierOf } from './rank.js'
import { $, phone, esc, icon, medal, badge, tile, tint, bar, many, secs, kg, toUnit, plan, range, setText, minutes, ranks, lately, ever } from './ui.js'
import { blocks, length, matches, rounds, setsIn, verdict } from './superset.js'

/** The handle that picks a row up. */
const grip = name => `<button class="plain grip" aria-label="Move ${esc(name)}, with the up and down arrow keys or by dragging">${icon('reorder-three')}</button>`
const active = l => l.map(id => store.item(id)).filter(e => e && !e.del)
export const day = (sp, id) => store.item(sp)?.days.find(d => d.id === id)
export const dayPlan = (s, d) => ({ name: d.name, split: s.id, day: d.id, list: dayBlocks(d) })
export const dayBlocks = d => blocks(active(d.list), d.pairs)
const time = list => minutes(length(list, store.me().swap))
const dayText = d => { const n = active(d.list).length; return n ? `${many(n, 'exercise')}, ${time(dayBlocks(d))}` : 'No exercises yet' }
const weekText = d => d.on?.length ? WEEK.filter(([n]) => d.on.includes(n)).map(([, s]) => s).join(', ') : ''
/** The muscles a day works, most used first. */
const musclesOf = l => { const n = {}; for (const e of l) n[e.main] = (n[e.main] || 0) + e.sets.length; return Object.keys(n).sort((a, b) => n[b] - n[a]) }
const strip = l => `<div class="strip">${musclesOf(l).slice(0, 4).map(m => `<span>${tile(m)}<small>${MUSCLES[m].name}</small></span>`).join('')}</div>`

/** Which day comes next: by weekday if the days have them, or else the one after the last day trained. */
export function upNext(s) {
  const last = store.logs().find(l => s.days.some(d => d.id === l.day)), now = new Date()
  if (s.days.some(d => d.on?.length)) {
    const trained = last && new Date(last.start).toDateString() === now.toDateString()
    for (let i = trained ? 1 : 0; i < 8; i++) {
      const wd = (now.getDay() + i) % 7, d = s.days.find(d => d.on?.includes(wd))
      if (d) return { day: d, when: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WEEK.find(([n]) => n === wd)[1] }
    }
  }
  const at = last ? s.days.findIndex(d => d.id === last.day) : -1
  return { day: s.days[(at + 1) % s.days.length], when: 'Up next' }
}

const monday = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.getTime() }
const dateText = (t, year) => new Date(t).toLocaleDateString('en-GB', { weekday: year ? undefined : 'short', day: 'numeric', month: 'short', year: year && new Date(t).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined })
/** The days trained this week. */
const weekCard = () => {
  const from = monday(Date.now()), logs = store.logs(), now = logs.filter(l => monday(l.start) === from), on = new Set(now.map(l => new Date(l.start).getDay())), today = new Date().getDay()
  if (!logs.length) return ''
  return `<div class="card seven"><p><b>This week</b><small>${now.length ? many(now.length, 'workout') : 'No workouts yet'}</small></p>
    <ol role="img" aria-label="Trained on ${WEEK.filter(([n]) => on.has(n)).map(([, s]) => s).join(', ') || 'no day yet'}">${WEEK.map(([n, , l]) => `<li class="${on.has(n) ? 'on' : ''} ${n === today ? 'now' : ''}"><i>${on.has(n) ? icon('checkmark') : ''}</i>${l}</li>`).join('')}</ol></div>`
}
/** The set that scores target, at the same reps, rounded up to a weight that can be loaded. */
export function goalText(ex, set, target) {
  const me = store.me(), g = goalFor(ex, set, me, Math.min(1000, target)), st = me.unit === 'lb' ? 5 : 2.5
  if (g.w != null) g.w = (Math.ceil((toUnit(g.w) - .01) / st) * st) / (me.unit === 'lb' ? 2.20462 : 1)
  return setText(ex, g)
}

const rankCard = () => {
  const r = ranks(), t = r.tier
  return `<button class="card rank" data-act="tab" data-id="ranks" style="${tint(t)}">${badge(t)}<span><b>${t.label}</b>${r.score ? (t.next ? bar(t.pct) + `<small class="num">${many(t.toNext, 'point')} to ${t.next}</small>` : '<small>The highest rank there is</small>') : '<small>Log a set to earn your first rank</small>'}</span>${icon('chevron-forward', 'go')}</button>`
}
/** Four weeks without a workout is when strength starts to fade, so that is when Heft asks about the ranks. */
const AWAY = 28 * 864e5
const backCard = () => {
  const last = store.logs()[0], me = store.me(), gone = last && Date.now() - last.end
  if (!(gone >= AWAY) || me.from >= last.end || me.stay === last.id) return ''
  return `<div class="card back"><h2>Welcome back</h2><p>Your last workout was ${Math.floor(gone / 6048e5)} weeks ago. You can keep your ranks, or start fresh and earn them again. Your old ones are saved either way.</p><div class="two"><button class="big quiet" data-act="stay" data-id="${last.id}">Keep ranks</button><button class="big" data-act="fresh">Start fresh</button></div></div>`
}
/** Only in Safari on an iPhone or iPad. The Home Screen keeps its own workouts, so it is worth doing first. */
const addCard = () => {
  if (window.claude || navigator.standalone !== false || store.me().noadd) return ''
  const some = store.logs().length || store.mine().length
  return `<div class="card back"><h2>Put Heft on your Home Screen</h2><p>Tap Share ${icon('share-outline')} then Add to Home Screen, and open Heft from there. ${some ? 'It keeps its own workouts, so save a backup here first and load it there.' : 'Do this first, because workouts you save here don’t move there by themselves.'}</p><div class="${some ? 'two' : 'one'}"><button class="big quiet" data-act="noadd">Not now</button>${some ? '<button class="big" data-act="keep">Save a backup</button>' : ''}</div></div>`
}
const empty = (art, title, text, btn = '') => `<div class="empty">${art}<h2>${title}</h2><p>${text}</p>${btn}</div>`
const cta = (act, label, ic = 'add') => `<button class="big" data-act="${act}">${icon(ic)}${label}</button>`

/* ---------- Home ---------- */
export function home() {
  const s = store.split()
  if (!s) return `<div class="head"><h1>Home</h1></div>${addCard()}${empty(`<div class="fan">${badge({ ...TIERS[6], step: 2 })}${badge(TIERS[8])}${badge({ ...TIERS[3], step: 3 })}</div>`, 'Make your own split', 'Name it, add your days, then fill each day with your own exercises.', cta('newsplit', 'Create split'))}`
  const { day: d, when } = upNext(s), list = active(d.list)
  return `<div class="head"><button class="title" data-act="splits" aria-label="${esc(s.name)}, change split"><h1>${esc(s.name)}</h1>${icon('chevron-down')}</button></div>
  ${addCard()}${backCard()}
  <div class="card today"><button data-act="day" data-id="${d.id}"><span><small>${when}</small><h2>${esc(d.name)}</h2><small>${dayText(d)}</small></span>${icon('chevron-forward', 'go')}</button>
    ${list.length ? `${strip(list)}<button class="big" data-act="start" data-id="${d.id}">${icon('play')}Start</button>` : `<button class="big" data-act="addto" data-id="${d.id}">${icon('add')}Add exercises</button>`}</div>
  ${rankCard()}
  ${weekCard()}
  <div class="sub"><h2>Days</h2><button class="link" data-act="editsplit" data-id="${s.id}">Edit</button></div>
  <ul class="card list">${s.days.map(x => { const l = active(x.list), w = weekText(x); return `<li><button class="row" data-act="day" data-id="${x.id}">${l.length ? tile(musclesOf(l)[0]) : `<span class="tile glyph">${icon('calendar')}</span>`}<span><b>${esc(x.name)}</b><small>${w ? w + '. ' : ''}${dayText(x)}</small></span>${icon('chevron-forward', 'go')}</button></li>` }).join('')}</ul>`
}

/* ---------- Exercises ---------- */
export function exercises(ui) {
  const n = store.mine().length
  return `<div class="head"><h1>Exercises</h1>${n ? `<button class="round blue" data-act="newex" aria-label="New exercise">${icon('add')}</button>` : ''}</div>
  ${n ? `${n > 7 ? `<div class="pad"><label class="search">${icon('search')}<input id="search" type="search" placeholder="Search" aria-label="Search exercises" value="${esc(ui.q)}"></label></div>` : ''}<div id="exlist">${exList(ui)}</div>`
    : empty(`<div class="fan tiles">${tile('biceps')}${tile('chest')}${tile('quads')}</div>`, 'Add your first exercise', 'Give it a name and pick the muscle it targets. That’s it.', cta('newex', 'New exercise'))}`
}
export function exList(ui) {
  const q = ui.q.trim().toLowerCase(), all = store.mine().filter(e => !q || `${e.name} ${MUSCLES[e.main].name}`.toLowerCase().includes(q))
  if (!all.length) return `<p class="none">Nothing matches “${esc(ui.q.trim())}”.</p>`
  return Object.keys(MUSCLES).map(m => [m, all.filter(e => e.main === m)]).filter(([, l]) => l.length).map(([m, l]) => `<h3 class="over">${MUSCLES[m].name}</h3><ul class="card list">${l.map(e => {
    const best = ranks().byEx[e.id]
    return `<li><button class="row" data-act="about" data-id="${e.id}">${tile(e.main)}<span><b>${esc(e.name)}</b><small>${plan(e)}</small></span>${best ? medal(tierOf(best.score), e.main) : icon('chevron-forward', 'go')}</button></li>`
  }).join('')}</ul>`).join('')
}

/* ---------- Ranks ---------- */
const figure = (side, r) => `<svg viewBox="${side === 'front' ? 50 : 774} 85 626 1240" role="group" aria-label="${side === 'front' ? 'Front' : 'Back'} of the body">
  ${Object.entries(BODY[side]).sort(([a]) => a === '_' ? -1 : 1).map(([m, d]) => m === '_' ? `<path d="${d}" fill="#2c2c2e"/>` :
    `<g data-act="muscle" data-id="${m}" role="button" tabindex="0" aria-label="${MUSCLES[m].name}, ${r.muscles[m].tier.label}"><path d="${d}" fill="${r.muscles[m].score ? r.muscles[m].tier.mid : '#48484a'}"/></g>`).join('')}</svg>`
/** Under a rank that started fresh: the one from before, while it is still higher. */
const peak = (now, was) => store.me().from && was.score > now.score ? was : null
export function rankView(ui) {
  const best = ranks(), late = ui.span === 'now', r = late ? lately() : best, t = r.tier, top = peak(best, ever()), under = best.score - r.score
  return `<div class="head"><h1>Ranks</h1></div>
  ${best.score ? `<div class="pad0 span">${seg('span', [['best', 'Best'], ['now', 'Last 6 weeks']], late ? 'now' : 'best')}</div>` : ''}
  <div class="card crown" style="${tint(t)}">${badge(t)}<h2>${t.label}</h2>${late ? `<small class="num">${!r.score ? 'Nothing logged in the last 6 weeks' : under > 0 ? `${many(under, 'point')} below your best` : 'You’re at your best'}</small>` : r.score ? `${t.next ? bar(t.pct) : ''}<small class="num">${t.next ? `${many(t.toNext, 'point')} to ${t.next}` : 'The highest rank there is'}</small>` : `<small>Log a set to earn ${top ? 'a new' : 'your first'} rank</small>`}${top && !late ? `<small>Best ever: ${top.tier.label}</small>` : ''}</div>
  <div class="sub"><h2>Muscles</h2></div>
  <div class="card body">${figure('front', r)}${figure('back', r)}</div>
  <div class="grid">${Object.entries(MUSCLES).map(([m, x]) => { const k = r.muscles[m].tier; return `<button data-act="muscle" data-id="${m}" style="${tint(k)}">${medal(k, m)}<b>${x.name}</b><small>${k.label}</small>${bar(k.pct)}</button>` }).join('')}</div>
  <div class="sub"><h2>All ranks</h2></div>
  <ul class="card list ladder">${TIERS.map(x => `<li class="row" style="${tint(x)}">${badge(x)}<b>${x.name}</b><small class="num">${x.from ? `${x.from} points` : 'First set'}</small></li>`).reverse().join('')}</ul>
  <p class="foot-note">Every rank below Legend has three steps. The stars on your badge show which one you’re on.</p>`
}

export function muscleSheet({ id }) {
  const m = MUSCLES[id], r = ranks().muscles[id], t = r.tier, all = ever().muscles[id], now = lately().muscles[id], top = peak(r, all), own = r.lifts.find(l => l.share === 1) || r.lifts[0]
  let goal = ''
  if (own && t.goal) goal = `<h3 class="over">To reach ${t.next}</h3><div class="card list"><div class="row">${tile(own.ex.main)}<span><b>${esc(own.ex.name)}</b><small class="num">${goalText(own.ex, own.set, t.goal / own.share)}</small></span></div></div>`
  return { title: m.name, html: `<div class="crown" style="${tint(t)}">${medal(t, id)}<h2>${t.label}</h2>${r.score ? `${t.next ? bar(t.pct) : ''}<small class="num">${r.score} of 1000${t.next ? `, ${t.toNext} to ${t.next}` : ''}</small>` : '<small>Log an exercise that targets it</small>'}</div>
    ${all.score ? `<ul class="card list facts"><li><small>Last 6 weeks</small><b>${now.score ? now.tier.label : 'Nothing logged'}</b></li>${top ? `<li><small>Best ever</small><b>${top.tier.label}</b></li>` : ''}</ul>` : ''}
    ${goal}
    ${r.lifts.length ? `<h3 class="over">Your best lifts</h3><ul class="card list">${r.lifts.slice(0, 5).map(l => { const inner = `<span><b>${esc(l.ex.name)}</b><small class="num">${setText(l.ex, l.set)}, ${many(l.points, 'point')}</small></span>`; return l.ex.del ? `<li class="row">${inner}</li>` : `<li><button class="row" data-act="about" data-id="${l.ex.id}">${inner}${icon('chevron-forward', 'go')}</button></li>` }).join('')}</ul>${r.lifts.some(l => l.share < 1) ? '<p class="foot-note">Exercises that only help this muscle count for 75%.</p>' : ''}` : ''}
    <h3 class="over">Every ${m.name.toLowerCase()} badge</h3><div class="card nine">${TIERS.map(x => { const got = all.score && all.score >= x.from; return `<div style="${tint(x)}">${medal(x, id, got ? '' : 'dim')}<b>${x.name}</b><small class="num">${got ? 'Earned' : x.from ? `${x.from} points` : 'First set'}</small></div>` }).join('')}</div>` }
}

/* ---------- One exercise ---------- */
/** What the line shows for an exercise, and its best value in each workout, oldest first. */
function progress(ex) {
  const days = store.logs().map(l => ({ at: l.start, sets: l.sets.filter(s => s.ex === ex.id) })).filter(d => d.sets.length).reverse()
  const kind = kindOf(ex), plain = kind === 'body' && !days.some(d => d.sets.some(s => s.w)), me = store.me()
  const [name, value, unit] = kind === 'hold' ? ['Longest hold', s => s.t, v => secs(v)] : kind === 'lift' ? ['Estimated one-rep max', s => toUnit(s.r > 1 ? oneRep(s.w, s.r) : s.w), v => `${Math.round(v * 2) / 2} ${me.unit}`]
    : plain ? ['Most reps', s => s.r, v => many(v, 'rep')] : ['Best score', s => setScore(ex, s, me), v => many(v, 'point')]
  return { days, name, unit, points: days.map(d => ({ at: d.at, v: Math.max(...d.sets.map(value)) })) }
}
function line({ name, unit, points: p }) {
  const W = Math.min(phone.clientWidth, 640) - 64, H = 132, L = 6, R = 12, T = 14, B = 10, lo = Math.min(...p.map(x => x.v)), hi = Math.max(...p.map(x => x.v)), t0 = p[0].at, t1 = p.at(-1).at
  const x = t => L + (W - L - R) * (t1 > t0 ? (t - t0) / (t1 - t0) : .5), y = v => hi > lo ? T + (H - T - B) * (1 - (v - lo) / (hi - lo)) : H / 2
  const pts = p.map(q => [x(q.at), y(q.v)].map(n => n.toFixed(1))), last = pts.at(-1), up = p.at(-1).v - p[0].v
  const head = (q, note) => `<small>${name}</small><b class="num">${unit(q.v)}</b><small class="num">${note}</small>`
  return `<div class="card line"><div class="read" aria-live="polite">${head(p.at(-1), Math.abs(up) < .5 ? `Same as ${dateText(t0, true)}` : `${unit(Math.abs(up))} ${up > 0 ? 'up' : 'down'} since ${dateText(t0, true)}`)}</div>
    <svg viewBox="0 0 ${W} ${H}" data-line='${JSON.stringify(p.map((q, i) => [...pts[i].map(Number), unit(q.v), dateText(q.at, true)]))}' role="img" aria-label="${name} over ${many(p.length, 'workout')}, from ${unit(p[0].v)} to ${unit(p.at(-1).v)}"><path class="base" d="M0 ${H - 1}H${W}"/><path class="cross" d=""/><polyline points="${pts.map(q => q.join()).join(' ')}"/><circle cx="${last[0]}" cy="${last[1]}" r="5"/></svg>
    <div class="ends"><small>${dateText(t0, true)}</small><small>${dateText(t1, true)}</small></div></div>`
}
/** Sliding a finger or the mouse along the line reads out the nearest workout. */
export function readLine(svg, clientX) {
  const p = JSON.parse(svg.dataset.line), r = svg.getBoundingClientRect(), at = clientX == null ? null : (clientX - r.left) / r.width * svg.viewBox.baseVal.width
  const q = at == null ? p.at(-1) : p.reduce((a, b) => Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a), read = $('.read', svg.closest('.line'))
  read.dataset.was ??= read.lastElementChild.textContent
  read.children[1].textContent = q[2]; read.lastElementChild.textContent = at == null ? read.dataset.was : q[3]
  $('circle', svg).setAttribute('cx', q[0]); $('circle', svg).setAttribute('cy', q[1]); $('.cross', svg).setAttribute('d', at == null ? '' : `M${q[0]} 0V131`)
}
/** The sets of one exercise in one workout. Equal ones in a row are written once. */
const setLines = (ex, sets) => {
  const out = []
  for (const s of sets) { const t = setText(ex, s); out.at(-1)?.[0] === t ? out.at(-1)[1]++ : out.push([t, 1]) }
  return out.map(([t, n]) => `<i>${t}${n > 1 ? `, ${n} sets` : ''}</i>`).join('')
}
export function aboutSheet({ id }) {
  const e = store.item(id), best = ranks().byEx[id], now = lately().byEx[id], top = store.me().from ? ever().byEx[id] : null, old = top && top.score > (best?.score ?? 0), t = tierOf(best?.score ?? 0), p = progress(e)
  return { title: esc(e.name), extra: `<button class="link" data-act="edit" data-id="${id}">Edit</button>`, html: `<div class="crown" style="${tint(t)}">${medal(t, e.main)}<h2>${t.label}</h2>${best ? `${t.next ? bar(t.pct) : ''}<small class="num">${many(best.score, 'point')}${t.next ? `, ${t.toNext} to ${t.next}` : ''}</small>` : `<small>Log a set to earn a rank. Your plan is ${plan(e)}.</small>`}</div>
    ${best || old ? `<ul class="card list facts">${best ? `<li><small>Best set</small><b class="num">${setText(e, best.set)}</b></li>` : ''}${best && now?.score !== best.score ? `<li><small>Last 6 weeks</small><b class="num">${now ? setText(e, now.set) : 'Nothing logged'}</b></li>` : ''}${old ? `<li><small>Best ever</small><b class="num">${setText(e, top.set)}</b></li>` : ''}${t.goal ? `<li><small>To reach ${t.next}</small><b class="num">${goalText(e, best.set, t.goal)}</b></li>` : ''}<li><small>Plan</small><b class="num">${plan(e)}</b></li></ul>` : ''}
    ${p.points.length > 1 ? `<h3 class="over">Progress</h3>${line(p)}` : ''}
    ${p.days.length ? `<h3 class="over">Workouts</h3><ul class="card list pairs">${p.days.slice(-20).reverse().map(d => `<li><b>${dateText(d.at)}</b><span class="num">${setLines(e, d.sets)}</span></li>`).join('')}</ul>` : ''}` }
}

/* ---------- History ---------- */
export function history() {
  const logs = store.logs(), ex = store.exercises(), W = 7 * 864e5
  if (!logs.length) return `<div class="head"><h1>History</h1></div>${empty(`<div class="ghost">${icon('time')}</div>`, 'No workouts yet', 'Finish one and it shows up here.')}`
  const now = monday(Date.now()), weeks = Array(8).fill(0)
  for (const l of logs) { const i = 7 - Math.round((now - monday(l.start)) / W); if (i >= 0) weeks[i] += (l.end - l.start) / 6e4 }
  const week = logs.filter(l => monday(l.start) === now), max = Math.max(...weeks, 1)
  return `<div class="head"><h1>History</h1></div>
  <div class="card"><div class="stats"><div><b>${week.length}</b><small>this week</small></div><div><b>${Math.round(week.reduce((t, l) => t + (l.end - l.start) / 6e4, 0))}</b><small>minutes</small></div><div><b>${week.reduce((t, l) => t + l.done, 0)}</b><small>sets</small></div></div>
  <div class="weeks" role="img" aria-label="Minutes trained in each of the last 8 weeks: ${weeks.map(Math.round).join(', ')}">${weeks.map((v, i) => `<i class="${v ? 'on' : ''} ${i === 7 ? 'now' : ''}" style="height:${Math.max(6, v / max * 100)}%"></i>`).join('')}</div>
  <small class="under">Minutes trained, last 8 weeks</small></div>
  <div class="sub"><h2>Workouts</h2></div>
  <div class="card list">${logs.map(l => {
    const by = {}; for (const s of l.sets) (by[s.ex] ??= []).push(s)
    const ids = Object.keys(by).filter(id => ex[id]), vol = l.sets.reduce((t, s) => t + (ex[s.ex] && kindOf(ex[s.ex]) === 'lift' ? s.w * s.r : 0), 0)
    return `<details><summary class="row">${ids.length ? tile(ex[ids[0]].main) : `<span class="tile glyph">${icon('time')}</span>`}<span><b>${esc(l.name)}</b><small class="num">${dateText(l.start)}, ${minutes((l.end - l.start) / 1000)}, ${many(l.done, 'set')}</small></span>${icon('chevron-down', 'go')}</summary>
      <ul class="pairs">${ids.map(i => `<li><b>${esc(ex[i].name)}</b><span class="num">${setLines(ex[i], by[i])}</span></li>`).join('') || '<li><span>No weights were logged.</span></li>'}${vol ? `<li><b>Total lifted</b><span class="num">${Math.round(toUnit(vol)).toLocaleString('en-GB')} ${store.me().unit}</span></li>` : ''}</ul><div class="acts"><button class="link" data-act="editlog" data-id="${l.id}">Edit sets</button><button class="link red" data-act="dellog" data-id="${l.id}">Delete</button></div></details>` }).join('')}</div>`
}

/* ---------- Profile ---------- */
const app = (name, color) => `<span class="app" style="background:${color}">${icon(name)}</span>`
const flip = (ic, label, key, on) => `<li><button class="opt" role="switch" aria-checked="${on}" data-act="me-flip" data-k="${key}">${ic}<b>${label}</b><i class="switch"></i></button></li>`
const seg = (act, opts, cur, k = '') => `<span class="seg">${opts.map(([v, l]) => `<button data-act="${act}" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</span>`
export const pm = (label, act, mid) => `<span class="pms"><button data-act="${act}" data-d="-1" aria-label="Less: ${label}">${icon('remove')}</button>${mid}<button data-act="${act}" data-d="1" aria-label="More: ${label}">${icon('add')}</button></span>`
export function profile() {
  const me = store.me()
  return `<div class="head"><h1>Profile</h1></div>
  <h3 class="over">You</h3><ul class="card list">
    <li class="opt">${app('body', '#0a84ff')}<b>Bodyweight</b>${pm('Bodyweight', 'me-bw', `<input id="bw" inputmode="decimal" aria-label="Bodyweight in ${me.unit}" value="${toUnit(me.bw)}">`)}</li>
    <li class="opt">${app('swap-horizontal', '#636366')}<b>Units</b>${seg('me-set', [['kg', 'kg'], ['lb', 'lb']], me.unit, 'unit')}</li>
    <li class="opt">${app('trophy', '#ff9f0a')}<b>Compare with</b>${seg('me-set', [['men', 'Men'], ['women', 'Women']], me.std, 'std')}</li></ul>
  <p class="foot-note">Ranks compare your lifts with your bodyweight, so keep it up to date.</p>
  <h3 class="over">Timer</h3><ul class="card list">
    ${flip(app('volume-high', '#ff375f'), 'Sounds', 'sound', me.sound)}
    ${flip(app('play-skip-forward', '#30b350'), 'Start next set by itself', 'auto', me.auto)}
    <li class="opt">${app('timer-outline', '#bf5af2')}<b>Get ready</b>${pm('Get ready', 'me-ready', `<output>${secs(me.ready)}</output>`)}</li>
    <li class="opt">${app('link-outline', '#0a84ff')}<b>Superset switch</b>${pm('Superset switch', 'me-swap', `<output>${secs(me.swap)}</output>`)}</li></ul>
  <h3 class="over">Ranks</h3><ul class="card list">
    <li><button class="opt" data-act="${me.from ? 'unfresh' : 'askfresh'}">${app('refresh-outline', '#ff9f0a')}<b>${me.from ? 'Bring back old ranks' : 'Start fresh'}</b>${icon('chevron-forward', 'go')}</button></li></ul>
  <p class="foot-note">${me.from ? `Your ranks count workouts since ${dateText(me.from, true)}. Your old ones are saved.` : 'For after a long time away. Ranks begin again from your next workout, and you can undo it at any time.'}</p>
  <h3 class="over">Backup</h3><ul class="card list">
    <li><button class="opt" data-act="keep">${app('share-outline', '#0a84ff')}<b>Save a backup</b>${icon('chevron-forward', 'go')}</button></li>
    <li><button class="opt" data-act="load">${app('download-outline', '#636366')}<b>Load a backup</b>${icon('chevron-forward', 'go')}</button></li></ul>
  <p class="foot-note">${store.failed ? 'This device is not letting Heft save. Your changes last until you close it.' : store.synced ? 'Saved on this device and in your Claude account.' : 'Saved only on this device. Keep a backup in case it is lost or its browser data is cleared.'}</p>
  <h3 class="over">How ranks work</h3>
  <p class="foot-note">Each set scores up to 1000 from your estimated one-rep max. After 12 reps, each extra one counts half. A muscle keeps your best score, and your overall rank averages all twelve, with big muscles counting more. The strength standards are approximations, so treat a rank as a guide.</p>`
}

/* ---------- Sheets ---------- */
/** Save a backup. The text itself only shows when it can't be copied for the person. */
export function keepSheet(s, n, pack) {
  const has = [n.log && many(n.log, 'workout'), n.sp && many(n.sp, 'split'), n.ex && many(n.ex, 'exercise')].filter(Boolean)
  return { title: 'Save a backup', html: `<p class="foot-note lead">${has.length ? `A copy of everything: ${has.join(', ')} and your settings.` : 'There is nothing to back up yet.'} To move to another device, load it there in Profile.</p>
  <div class="choices"><button class="big" data-act="bk-file">${icon('document-outline')}Save as a file</button><button class="big quiet" data-act="bk-copy">${icon('copy-outline')}Copy as text</button></div>
  ${s.text ? `<textarea id="bktext" class="paste" readonly aria-label="Backup text">${esc(pack())}</textarea><p class="foot-note">Select all of this text and copy it.</p>` : ''}` }
}
export const loadSheet = () => ({ title: 'Load a backup', html: `<p class="foot-note lead">This adds the workouts, splits and exercises in a backup to what is here. Nothing here is removed.</p>
  <div class="choices"><button class="big" data-act="bk-pick">${icon('document-outline')}Choose the file</button></div><input id="bkfile" type="file" accept=".txt,.json,text/plain,application/json" hidden>
  <h3 class="over">Or paste the copied text</h3><textarea id="bkpaste" class="paste" aria-label="Copied backup text" placeholder="Paste here" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea>
  <div class="choices"><button class="big quiet" data-act="bk-load">Load the text</button></div>` })
export function splitsSheet() {
  const cur = store.split()
  return { title: 'My splits', html: `<ul class="card list">${store.splits().map(s => `<li class="opt"><button class="row flat" data-act="usesplit" data-id="${s.id}" aria-pressed="${s === cur}">${icon(s === cur ? 'checkmark-circle' : 'ellipse-outline', s === cur ? 'tick' : 'go')}<span><b>${esc(s.name)}</b><small>${s.days.map(d => esc(d.name)).join(', ')}</small></span></button><button class="plain" data-act="editsplit" data-id="${s.id}" aria-label="Edit ${esc(s.name)}">${icon('create-outline')}</button></li>`).join('')}</ul>`,
    foot: cta('newsplit', 'New split') }
}

export function splitSheet({ draft: d, isNew }) {
  return { title: isNew ? 'New split' : 'Edit split', html: `<input class="field" id="spname" placeholder="Name, like Arnold split" aria-label="Split name" maxlength="30" value="${esc(d.name)}" autocomplete="off">
    <h3 class="over">Days</h3><ul class="card list" data-sort="split">${d.days.map((x, i) => `<li class="opt edit" data-key="${x.id}"><input data-day="${x.id}" placeholder="${['Like Chest and back', 'Like Shoulders and arms', 'Like Legs'][i] || 'Day name'}" aria-label="Name of day ${i + 1}" maxlength="30" value="${esc(x.name)}" autocomplete="off">
      <button class="plain" data-act="s-out" data-id="${x.id}" aria-label="Remove day ${i + 1}" ${d.days.length > 1 ? '' : 'disabled'}>${icon('close')}</button>${grip(`day ${i + 1}`)}</li>`).join('')}
      <li><button class="opt add" data-act="s-add">${icon('add')}<b>Add day</b></button></li></ul>
    ${isNew ? '<p class="foot-note">Add as many days as you like. You can switch between splits at any time.</p>' : '<button class="link red wide" data-act="s-delete">Delete split</button>'}`,
    foot: `<button class="big" data-act="s-save">${isNew ? 'Create split' : 'Save'}</button>` }
}

const pairRow = list => list.filter(b => b.ids.length < 2).length > 1 ? `<li><button class="opt add" data-act="pair">${icon('link-outline')}<b>Make a superset</b></button></li>` : ''
export function daySheet({ sp, id }) {
  const d = day(sp, id), list = dayBlocks(d)
  const one = (e, text) => `<button class="row flat" data-act="edit" data-id="${e.id}">${tile(e.main)}<span><b>${esc(e.name)}</b><small>${text}</small></span></button>`
  const pair = (b, [x, y]) => `<li class="opt" data-key="${b.id}"><div class="duo">${one(x, `${x.sets.length} × ${range(x.sets.map(s => s.work))}`)}${one(y, `${y.sets.length} × ${range(y.sets.map(s => s.work))}, ${secs(Math.max(x.sets[0].rest, y.sets[0].rest))} break`)}</div><button class="plain" data-act="day-split" data-id="${b.id}" aria-label="Separate ${esc(x.name)} and ${esc(y.name)}">${icon('unlink-outline')}</button>${grip(`${x.name} and ${y.name}`)}</li>`
  return { title: 'Edit day', done: true, html: `<input class="field" id="dayname" placeholder="Day name" aria-label="Day name" maxlength="30" value="${esc(d.name)}" autocomplete="off">
    <h3 class="over">Exercises</h3><ul class="card list" data-sort="day">${list.map(b => { const [e, f] = b.ids.map(store.item); return f ? pair(b, [e, f]) : `<li class="opt" data-key="${e.id}">${one(e, plan(e))}<button class="plain" data-act="day-out" data-id="${e.id}" aria-label="Take ${esc(e.name)} out of this day">${icon('close')}</button>${grip(e.name)}</li>` }).join('')}
      <li><button class="opt add" data-act="addto" data-id="${id}">${icon('add')}<b>Add exercise</b></button></li>${pairRow(list)}</ul>
    ${list.length > 1 ? '<p class="foot-note">Hold an exercise and drag it to change the order.</p>' : ''}
    <h3 class="over">Weekdays</h3><div class="card week" role="group" aria-label="Weekdays, optional">${WEEK.map(([n, name, l]) => `<button data-act="day-on" data-v="${n}" aria-label="${name}" aria-pressed="${!!d.on?.includes(n)}">${l}</button>`).join('')}</div>
    <p class="foot-note">Optional. Without them, Home shows the day after the last one you trained.</p>`,
    foot: list.length ? `<button class="big" data-act="start" data-id="${id}">${icon('play')}Start, ${time(list)}</button>` : '' }
}

/** Picking two exercises for a superset. list: blocks that aren't part of one yet. */
export function pairSheet({ sel, now }, list) {
  const all = list.filter(b => b.ids.length < 2).map(b => ({ ...store.item(b.id), sets: b.sets })), good = matches(all), [a, b] = sel.map(id => all.find(e => e.id === id)), v = a && b && verdict(a, b), odd = v && a.sets.length !== b.sets.length
  return { title: 'Make a superset', html: `<p class="foot-note lead">Two exercises back to back, then one break. You finish sooner and lift about the same.</p>
    ${good.length ? `<h3 class="over">Good matches</h3><ul class="card list">${good.map(p => `<li><button class="row" data-act="pair-go" data-id="${p.a.id}" data-v="${p.b.id}"><span class="tile both">${tile(p.a.main)}${tile(p.b.main)}</span><span><b>${esc(p.a.name)} + ${esc(p.b.name)}</b><small>${p.how === 'against' ? 'Opposite muscles' : 'Different muscles'}</small></span>${icon('add', 'tick')}</button></li>`).join('')}</ul>` : ''}
    <h3 class="over">${good.length ? 'Or pick two' : 'Pick two'}</h3><ul class="card list">${all.map(e => { const n = sel.indexOf(e.id); return `<li><button class="row" data-act="pair-flip" data-id="${e.id}" aria-pressed="${n >= 0}">${tile(e.main)}<span><b>${esc(e.name)}</b><small>${MUSCLES[e.main].name}, ${many(e.sets.length, 'set')}</small></span>${n < 0 ? icon('ellipse-outline', 'go') : `<i class="nth">${n + 1}</i>`}</button></li>` }).join('')}</ul>
    ${now ? '<p class="foot-note">For today only. To do it every week, add it to the day itself.</p>' : ''}`,
    foot: v ? `<p class="verdict">${v.good ? icon('checkmark-circle', 'tick') : ''}<span>${esc(v.text)}${odd ? ` ${esc((a.sets.length > b.sets.length ? a : b).name)} has more sets, so its last ones are done alone.` : ''}</span></p><button class="big" data-act="pair-go" data-id="${a.id}" data-v="${b.id}">Make superset</button>` : '' }
}

/** Choosing exercises for a day, for the workout that is running, or for one that is over. */
export function pickSheet(s) {
  const n = store.mine().length
  return { title: s.sp ? `Add to ${esc(day(s.sp, s.id).name)}` : s.now ? 'Add for today' : 'Add exercise', done: true, html: `${n > 7 ? `<div class="pad search-pad"><label class="search">${icon('search')}<input id="picksearch" type="search" placeholder="Search" aria-label="Search exercises" value="${esc(s.q ?? '')}"></label></div>` : ''}
    <ul class="card list" id="picklist">${pickList(s)}</ul>` }
}
export function pickList(s) {
  const on = s.sp ? day(s.sp, s.id).list : s.has(), q = (s.q ?? '').trim().toLowerCase(), all = store.mine().filter(e => !q || `${e.name} ${MUSCLES[e.main].name}`.toLowerCase().includes(q))
  return `<li><button class="opt add" data-act="newex">${icon('add')}<b>New exercise</b></button></li>${all.map(e => `<li><button class="row" data-act="${s.sp ? 'day-flip' : 'pick-flip'}" data-id="${e.id}" aria-pressed="${on.includes(e.id)}">${tile(e.main)}<span><b>${esc(e.name)}</b><small>${MUSCLES[e.main].name}</small></span>${icon(on.includes(e.id) ? 'checkmark-circle' : 'ellipse-outline', on.includes(e.id) ? 'tick' : 'go')}</button></li>`).join('')}${q && !all.length ? `<li class="none">Nothing matches “${esc(s.q.trim())}”.</li>` : ''}`
}

/** Changing what was logged in a finished workout. */
export function logSheet({ draft: d }) {
  const u = store.me().unit
  return { title: 'Edit sets', html: `<p class="foot-note lead">${esc(d.name)}, ${dateText(d.start)}</p>
    ${d.groups.map((g, i) => { const e = store.item(g.ex), k = kindOf(e), f = (j, key, v, label) => `<label><input inputmode="decimal" data-set="${i}.${j}.${key}" aria-label="${label}, set ${j + 1} of ${esc(e.name)}" value="${v || ''}" placeholder="0"><small>${label}</small></label>`
      return `<h3 class="over">${esc(e.name)}</h3><ul class="card list">${g.sets.map((s, j) => `<li class="setrow"><b class="num">${j + 1}</b>${k === 'hold' ? f(j, 't', s.t, 'seconds') : f(j, 'w', toUnit(s.w), (k === 'body' ? '+' : '') + u) + f(j, 'r', s.r, 'reps')}<button class="plain" data-act="l-out" data-i="${i}" data-v="${j}" aria-label="Remove set ${j + 1} of ${esc(e.name)}">${icon('close')}</button></li>`).join('')}
      <li><button class="opt add" data-act="l-add" data-i="${i}">${icon('add')}<b>Add set</b></button></li></ul>` }).join('')}
    <button class="link wide" data-act="l-ex">Add exercise</button>`, foot: '<button class="big" data-act="l-save">Save</button>' }
}

/** The sets still to do in the workout that is running. queue and one (it is the only exercise left) come from the timer. */
export function orderSheet(queue, one, open) {
  return { title: 'Today’s order', done: true, html: `<ul class="card list" data-sort="order">${queue.map((q, i) => { const two = q.ids.length > 1, e = store.item(q.ids[0]), n = two ? rounds(q) : q.sets.length, name = q.ids.map(x => esc(store.item(x).name)).join(' + '); return `<li class="opt" data-key="${q.id}"><button class="row flat" data-act="t-open" data-id="${q.id}" aria-expanded="${open === q.id}">${two ? `<span class="tile both">${q.ids.map(x => tile(store.item(x).main)).join('')}</span>` : tile(e.main)}<span><b>${name}</b><small class="how">${i ? '' : 'Next, '}${many(n, two ? 'round' : 'set')}${icon('chevron-down')}</small></span></button><button class="plain" data-act="t-skip" data-id="${q.id}" aria-label="Skip ${name} today" ${one ? 'disabled' : ''}>${icon('close')}</button>${grip(q.ids.map(x => store.item(x).name).join(' and '))}${open === q.id ? `<div class="today-sets"><b>${two ? 'Rounds' : 'Sets'} today</b><span class="pms"><button data-act="t-sets" data-d="-1" data-id="${q.id}" aria-label="One ${two ? 'round' : 'set'} fewer" ${n > 1 ? '' : 'disabled'}>${icon('remove')}</button><output>${n}</output><button data-act="t-sets" data-d="1" data-id="${q.id}" aria-label="One more ${two ? 'round' : 'set'}" ${n > 11 ? 'disabled' : ''}>${icon('add')}</button></span>${two ? `<button class="link" data-act="t-split" data-id="${q.id}">Do them separately</button>` : ''}</div>` : ''}</li>` }).join('')}
    <li><button class="opt add" data-act="t-add">${icon('add')}<b>Add exercise</b></button></li>${pairRow(queue)}</ul>
    <p class="foot-note">${queue.length ? `About ${time(queue)} to go. Tap an exercise to change its sets. ` : ''}Changes here are for today only, your saved day stays as it is.</p>` }
}

export function exSheet({ draft: d, isNew, more }) {
  const s = store.split(), quick = (act, list, cur) => `<li class="quick">${list.map(v => `<button class="chip" data-act="${act}" data-v="${v}" aria-pressed="${cur === v}">${secs(v)}</button>`).join('')}</li>`
  return { title: isNew ? 'New exercise' : 'Edit exercise', html: `<input class="field" id="exname" placeholder="Name, like Crushers" aria-label="Exercise name" maxlength="40" value="${esc(d.name)}" autocomplete="off">
    <h3 class="over">Muscle</h3><div class="picks">${Object.entries(MUSCLES).map(([m, x]) => `<button data-act="d-main" data-v="${m}" aria-pressed="${d.main === m}">${tile(m)}${x.name}</button>`).join('')}</div>
    ${s ? `<h3 class="over">Days in ${esc(s.name)}</h3><div class="chips">${s.days.map(x => `<button class="chip" data-act="d-day" data-v="${x.id}" aria-pressed="${d.days.includes(x.id)}">${esc(x.name)}</button>`).join('')}</div>` : ''}
    <h3 class="over">Sets and time</h3><ul class="card list"><li class="opt"><b>Sets</b>${pm('Sets', 'd-sets', `<output>${d.sets.length}</output>`)}</li>
      ${d.each ? d.sets.map((x, i) => `<li class="each"><b>Set ${i + 1}</b>${[['work', 'Set'], ['rest', 'Break']].map(([k, n]) => `<span class="pms" title="${n}"><button data-act="d-each" data-i="${i}" data-k="${k}" data-d="-1" aria-label="Less ${n.toLowerCase()} time, set ${i + 1}">${icon('remove')}</button><output><small>${n}</small>${secs(x[k])}</output><button data-act="d-each" data-i="${i}" data-k="${k}" data-d="1" aria-label="More ${n.toLowerCase()} time, set ${i + 1}">${icon('add')}</button></span>`).join('')}</li>`).join('')
        : `<li class="opt"><b>Set time</b>${pm('Set time', 'd-work', `<output>${secs(d.sets[0].work)}</output>`)}</li>${quick('d-setwork', [30, 45, 60, 90], d.sets[0].work)}<li class="opt"><b>Break</b>${pm('Break', 'd-rest', `<output>${secs(d.sets[0].rest)}</output>`)}</li>${quick('d-setrest', [60, 90, 120, 180], d.sets[0].rest)}`}
      <li><button class="opt" role="switch" aria-checked="${!!d.each}" data-act="d-toggle"><b>Different time per set</b><i class="switch"></i></button></li></ul>
    <h3 class="over">Measured by</h3><div class="pad0">${seg('d-kind', Object.entries(KINDS), d.kind)}</div>
    ${more ? `<h3 class="over">Also works</h3><div class="chips">${Object.entries(MUSCLES).filter(([m]) => m !== d.main).map(([m, x]) => `<button class="chip" data-act="d-also" data-v="${m}" aria-pressed="${d.also.includes(m)}">${x.name}</button>`).join('')}</div><p class="foot-note">Optional. These muscles earn 75% of the points.</p>` : `<button class="link wide" data-act="d-more">Add other muscles it works${d.also.length ? ` (${d.also.length})` : ''}</button>`}
    ${isNew ? '' : '<button class="link red wide" data-act="d-delete">Delete exercise</button>'}`,
    foot: `<button class="big" data-act="d-save">${isNew ? 'Add exercise' : 'Save'}</button>` }
}
