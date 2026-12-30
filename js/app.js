// Tabs, sheets and everything you can tap outside the timer.
import { store, connect } from './store.js'
import { guess } from './data.js'
import { setScore } from './rank.js'
import * as V from './views.js'
import * as player from './player.js'
import { sortable } from './sort.js'
import { count, pack, saveFile, unpack } from './backup.js'
import { defs } from './badge.js'
import { $, phone, icon, forget, toast, hush, fromUnit, toUnit, many } from './ui.js'

const ui = { v: 2, tab: 'home', q: '' }
let sheets = [] // the open sheet is the last one
const view = $('#view'), nav = $('#nav'), sheetBox = $('#sheet')
const TABS = { home: ['Home', V.home, 'home'], exercises: ['Exercises', V.exercises, 'barbell'], ranks: ['Ranks', V.rankView, 'trophy'], history: ['History', V.history, 'time'], profile: ['Profile', V.profile, 'person-circle'] }
const clone = o => JSON.parse(JSON.stringify(o))
const newId = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
$('#defs').innerHTML = defs

/* ---------- drawing ---------- */
const focusKey = el => el?.dataset?.act && `[data-act="${el.dataset.act}"]` + ['id', 'd', 'v', 'i', 'k'].filter(k => el.dataset[k]).map(k => `[data-${k}="${el.dataset[k]}"]`).join('')
function render(top) {
  if (!top && document.activeElement?.id === 'bw') return // don't replace a field being typed in
  const y = top ? 0 : view.scrollTop, again = view.contains(document.activeElement) && focusKey(document.activeElement)
  if (document.activeElement?.id === 'search' && ui.tab === 'exercises' && $('#exlist')) $('#exlist').innerHTML = V.exList(ui)
  else view.innerHTML = TABS[ui.tab][1](ui)
  view.scrollTop = y
  if (again) $(again, view)?.focus({ preventScroll: true })
  nav.innerHTML = Object.entries(TABS).map(([k, [n, , ic]]) => `<button data-act="tab" data-id="${k}" ${k === ui.tab ? 'aria-current="page"' : ''}>${icon(k === ui.tab ? ic : ic + '-outline')}${n}</button>`).join('')
}
const KINDS = {
  splits: V.splitsSheet, split: V.splitSheet, day: V.daySheet, pick: s => V.pickSheet(picking(s)), ex: V.exSheet, muscle: V.muscleSheet, about: V.aboutSheet, log: V.logSheet, order: s => V.orderSheet(player.queue(), player.onlyOne(), s.open),
  pair: s => V.pairSheet(s, pairable(s)),
  keep: s => V.keepSheet(s, count(store.all()), pack), load: V.loadSheet,
  fresh: () => ({ title: 'Start fresh?', html: '<p class="foot-note lead">Your ranks begin again and count only the workouts you do from now on. Your history and best lifts stay, and you can bring the old ranks back at any time in Profile.</p><div class="choices"><button class="big" data-act="fresh">Start fresh</button><button class="big quiet" data-act="close">Keep my ranks</button></div>' }),
  quit: () => ({ title: 'End this workout?', html: `<div class="choices"><button class="big" data-act="close">Keep going</button>${player.done() ? '<button class="big quiet" data-act="q-finish">Finish and save</button>' : ''}<button class="big quiet red" data-act="q-drop">Discard it</button></div>` }),
}
/** What is already chosen in a list that isn't a saved day. */
const picking = s => s.sp ? s : { ...s, has: () => s.now ? player.queue().flatMap(x => x.ids) : sheets.at(-2)?.draft.groups.map(g => g.ex) ?? [] }
/** The blocks a superset can be made from: today's, or a saved day's. */
const pairable = s => s.now ? player.queue() : V.dayBlocks(V.day(s.sp, s.id))
let asked = false // "Not saved yet" is showing
function drawSheet(fresh) {
  if (fresh !== undefined || !sheets.length) { if (asked) hush(); asked = false }
  const s = sheets.at(-1)
  if (s?.sp && !V.day(s.sp, s.id) || s?.kind === 'about' && store.item(s.id)?.del) sheets = [] // deleted on another device
  if (!sheets.length) { sheetBox.innerHTML = ''; return }
  const { title, html, foot = '', done, extra = '' } = KINDS[s.kind](s), y = fresh ? s.y ?? 0 : $('.scroll', sheetBox)?.scrollTop ?? 0
  if (!$('.panel', sheetBox)) sheetBox.innerHTML = '<div class="scrim" data-act="leave"></div><div class="panel" role="dialog" aria-modal="true" tabindex="-1"></div>'
  const p = $('.panel', sheetBox), again = !fresh && p.contains(document.activeElement) && focusKey(document.activeElement)
  p.setAttribute('aria-label', title.replace(/&\w+;|&#\d+;/g, ' '))
  p.innerHTML = `<header><h2>${title}</h2>${extra}<button class="${done ? 'link' : 'round'}" data-act="close" ${done ? '' : 'aria-label="Close"'}>${done ? 'Done' : icon('close')}</button></header><div class="scroll">${html}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`
  $('.scroll', p).scrollTop = y
  if (fresh) p.focus({ preventScroll: true }); else if (again) $(again, p)?.focus({ preventScroll: true })
}
const open = (kind, args = {}) => { const was = sheets.at(-1); if (was) was.y = $('.scroll', sheetBox)?.scrollTop; sheets.push({ kind, ...args, ...(args.draft ? { was: JSON.stringify(args.draft) } : {}) }); drawSheet(true) }
const close = () => { if (['quit', 'order'].includes(sheets.pop()?.kind)) player.back(); drawSheet(true) }
/** Leaving by tapping outside or pressing Escape shouldn't throw away something half made. */
const leave = () => {
  const s = sheets.at(-1)
  if (!s?.draft || JSON.stringify(s.draft) === s.was) return close()
  asked = true
  toast('Not saved yet', { action: 'Discard', run: () => { if (sheets.at(-1) === s) close() } })
}

/* ---------- actions ---------- */
const D = () => sheets.at(-1).draft
const clampT = (v, k) => Math.min(k === 'work' ? 1800 : 900, Math.max(k === 'work' ? 5 : 0, v))
const stepT = (v, d, k) => { const at = d < 0 ? v - 1 : v, st = at >= (k === 'work' ? 120 : 60) ? 15 : 5; return clampT(d > 0 ? (Math.floor(v / st) + 1) * st : (Math.ceil(v / st) - 1) * st, k) }
const same = () => { const d = D(); if (!d.each) d.sets = d.sets.map(() => ({ ...d.sets[0] })) }
/** Puts a backup into Heft and says what came in. */
const loadBackup = text => {
  const b = unpack(text)
  if (!b) return toast('That isn’t a Heft backup')
  const n = count(store.load(b.items)), words = [n.log && many(n.log, 'workout'), n.sp && many(n.sp, 'split'), n.ex && many(n.ex, 'exercise')].filter(Boolean)
  sheets = []; drawSheet(true)
  toast(store.failed ? 'This device is not letting Heft save' : b.skipped ? `Loaded, but ${many(b.skipped, 'item')} could not be read` : words.length ? `Loaded ${words.join(', ')}` : 'Everything in it was already here')
}
const setMe = v => store.save({ ...store.me(), ...v })
/** Change one day of a split. */
const setDay = (sp, id, change) => { const s = store.item(sp); store.save({ ...s, days: s.days.map(d => d.id === id ? { ...d, ...change(d) } : d) }) }
/** A day without one of its exercises. */
const without = (d, id) => ({ list: d.list.filter(i => i !== id), pairs: (d.pairs ?? []).filter(p => !p.includes(id)) })
const openEx = (ex, isNew) => {
  const days = store.split()?.days.filter(d => d.list.includes(ex.id)).map(d => d.id) ?? []
  if (isNew) for (const s of sheets) if (s.id && ['day', 'pick'].includes(s.kind) && !days.includes(s.id)) days.push(s.id)
  open('ex', { isNew, touched: {}, more: ex.also.length > 0, draft: { ...clone(ex), days, each: new Set(ex.sets.map(s => s.work + '/' + s.rest)).size > 1 } })
}
const blank = () => ({ k: 'ex', id: newId('ex'), mine: Date.now(), name: '', main: '', also: [], kind: 'lift', sets: Array.from({ length: 3 }, () => ({ work: 45, rest: 90 })) })
const blankSet = ex => ({ ex, w: 0, r: 0, ...(store.item(ex).kind === 'hold' ? { t: 0 } : {}), bw: store.me().bw })
const newDay = () => ({ id: newId('d'), name: '', on: [], list: [] })
const openSplit = (s, isNew) => open('split', { isNew, draft: clone(s) })
const inDay = () => sheets.findLast(s => s.kind === 'day' || s.kind === 'pick')

const ACT = {
  tab: b => { const same = ui.tab === b.dataset.id; ui.tab = b.dataset.id; render(true); if (!same) view.focus({ preventScroll: true }) },
  close, leave,
  start: b => { const s = store.split(), d = V.day(s.id, b.dataset.id); sheets = []; drawSheet(); player.begin(V.dayPlan(s, d)) },
  muscle: b => open('muscle', { id: b.dataset.id }),
  about: b => open('about', { id: b.dataset.id }),
  edit: b => openEx(store.item(b.dataset.id)),
  newex: () => openEx(blank(), true),
  editlog: b => {
    const l = store.item(b.dataset.id), groups = []
    for (const s of l.sets) if (store.item(s.ex)) (groups.find(g => g.ex === s.ex) ?? (groups.push({ ex: s.ex, sets: [] }), groups.at(-1))).sets.push({ ...s })
    open('log', { draft: { id: l.id, name: l.name, start: l.start, groups } })
  },
  'l-add': b => { const g = D().groups[b.dataset.i], s = g.sets.at(-1); g.sets.push(s ? { ...s } : blankSet(g.ex)); drawSheet() },
  'l-out': b => { const d = D(), g = d.groups[b.dataset.i]; g.sets.splice(b.dataset.v, 1); if (!g.sets.length) d.groups.splice(b.dataset.i, 1); drawSheet() },
  'l-ex': () => open('pick'),
  'l-save'() {
    const d = D(), l = store.item(d.id), all = d.groups.flatMap(g => g.sets), sets = all.filter(s => setScore(store.item(s.ex), s, store.me()))
    // Sets done but never logged stay counted. Adding one here fills the first of those.
    const done = sets.length > l.sets.length ? Math.max(l.done, sets.length) : l.done - (l.sets.length - sets.length)
    if (!done) return toast('Add at least one set, or delete the workout')
    sheets.pop(); store.save({ ...l, sets, done }); drawSheet(true)
    toast(all.length > sets.length ? 'Saved without the empty sets' : 'Workout saved')
  },
  dellog: b => { const id = b.dataset.id; store.remove(id); toast('Workout deleted', { action: 'Undo', run: () => store.restore(id) }) },

  // splits and days
  splits: () => open('splits'),
  newsplit: () => { openSplit({ k: 'sp', id: newId('sp'), name: '', order: Date.now(), days: [newDay(), newDay(), newDay()] }, true); $('#spname').focus() },
  editsplit: b => openSplit(store.item(b.dataset.id)),
  usesplit: b => { setMe({ split: b.dataset.id }); close() },
  's-add'() { D().days.push(newDay()); drawSheet(); $(`[data-day="${D().days.at(-1).id}"]`, sheetBox).focus() },
  's-out': b => { const d = D(); if (d.days.length > 1) d.days = d.days.filter(x => x.id !== b.dataset.id); drawSheet() },
  's-save'() {
    const { isNew, draft: d } = sheets.at(-1)
    d.name = d.name.trim()
    if (!d.name) { toast('Give the split a name'); return $('#spname').focus() }
    // Rows left empty are dropped, unless they already hold exercises.
    d.days = d.days.map(x => ({ ...x, name: x.name.trim() })).filter(x => x.name || x.list.length).map((x, i) => ({ ...x, name: x.name || `Day ${i + 1}` }))
    if (!d.days.length) { d.days = [newDay()]; drawSheet(); toast('Name at least one day'); return $('[data-day]', sheetBox).focus() }
    sheets = []; store.save(d); if (isNew) setMe({ split: d.id }); drawSheet(); ui.tab = 'home'; render(true)
  },
  's-delete'() { const { id, name } = D(); sheets = []; drawSheet(); store.remove(id); toast(`${name} deleted`, { action: 'Undo', run: () => store.restore(id) }) },
  day: b => open('day', { sp: store.split().id, id: b.dataset.id }),
  addto: b => { open('pick', { sp: store.split().id, id: b.dataset.id }); if (!store.mine().length) ACT.newex() },
  'day-flip': b => { const { sp, id } = sheets.at(-1), e = b.dataset.id; setDay(sp, id, d => d.list.includes(e) ? without(d, e) : { list: [...d.list, e] }); drawSheet() },
  'pick-flip': b => {
    const id = b.dataset.id, s = sheets.at(-1)
    if (s.now) player.queue().some(x => x.ids.includes(id)) ? player.dropToday(id) : player.addToday(id)
    else { const g = sheets.at(-2).draft.groups, i = g.findIndex(x => x.ex === id); i < 0 ? g.push({ ex: id, sets: [blankSet(id)] }) : g.splice(i, 1) }
    drawSheet()
  },
  // today's workout
  't-add': () => { open('pick', { now: true }) },
  't-open': b => { const s = sheets.at(-1); s.open = s.open === b.dataset.id ? null : b.dataset.id; drawSheet() },
  't-sets': b => { player.changeSets(b.dataset.id, +b.dataset.d); drawSheet() },
  't-skip': b => { const name = b.dataset.id.split('+').map(i => store.item(i).name).join(' and '), undo = player.skipToday(b.dataset.id); drawSheet(); if (undo) toast(`${name} skipped today`, { action: 'Undo', run: () => { undo(); if (sheets.at(-1)?.kind === 'order') drawSheet() } }) },
  'day-out': b => { const { sp, id } = sheets.at(-1); setDay(sp, id, d => without(d, b.dataset.id)); drawSheet() },
  // supersets
  pair: () => { const { kind, sp, id } = sheets.at(-1); open('pair', { sel: [], ...(kind === 'order' ? { now: true } : { sp, id }) }) },
  'pair-flip': b => { const s = sheets.at(-1), id = b.dataset.id; s.sel = s.sel.includes(id) ? s.sel.filter(x => x !== id) : [...s.sel.slice(0, 1), id]; drawSheet() },
  'pair-go': b => {
    const { now, sp, id } = sheets.at(-1), two = [b.dataset.id, b.dataset.v]
    if (now) player.pairToday(...two)
    // They stand together in the day, where the first of them was.
    else setDay(sp, id, d => { const at = Math.min(...two.map(i => d.list.indexOf(i))), list = d.list.filter(i => !two.includes(i)); list.splice(at, 0, ...two); return { list, pairs: [...(d.pairs ?? []), two] } })
    close()
  },
  'day-split': b => { const { sp, id } = sheets.at(-1), two = b.dataset.id.split('+'); setDay(sp, id, d => ({ pairs: d.pairs.filter(p => !p.some(i => two.includes(i))) })); drawSheet() },
  't-split': b => { player.splitToday(b.dataset.id); drawSheet() },
  'day-on': b => { const { sp, id } = sheets.at(-1), n = +b.dataset.v; setDay(sp, id, d => ({ on: d.on?.includes(n) ? d.on.filter(x => x !== n) : [...(d.on || []), n] })); drawSheet() },

  // exercise sheet
  'd-sets': b => { const d = D(), n = d.sets.length + +b.dataset.d; if (n < 1 || n > 12) return; d.sets = n > d.sets.length ? [...d.sets, { ...d.sets.at(-1) }] : d.sets.slice(0, n); drawSheet() },
  'd-work': b => { D().sets[0].work = stepT(D().sets[0].work, +b.dataset.d, 'work'); same(); drawSheet() },
  'd-rest': b => { D().sets[0].rest = stepT(D().sets[0].rest, +b.dataset.d, 'rest'); same(); drawSheet() },
  'd-setwork': b => { D().sets[0].work = +b.dataset.v; same(); drawSheet() },
  'd-setrest': b => { D().sets[0].rest = +b.dataset.v; same(); drawSheet() },
  'd-each': b => { const s = D().sets[b.dataset.i], k = b.dataset.k; s[k] = stepT(s[k], +b.dataset.d, k); drawSheet() },
  'd-toggle': () => { D().each = !D().each; same(); drawSheet() },
  'd-main': b => { const s = sheets.at(-1), d = s.draft; s.touched.main = true; d.main = b.dataset.v; d.also = d.also.filter(m => m !== d.main); drawSheet() },
  'd-kind': b => { sheets.at(-1).touched.kind = true; D().kind = b.dataset.v; drawSheet() },
  'd-day': b => { const d = D(), v = b.dataset.v; d.days = d.days.includes(v) ? d.days.filter(x => x !== v) : [...d.days, v]; drawSheet() },
  'd-also': b => { const d = D(), m = b.dataset.v; d.also = d.also.includes(m) ? d.also.filter(x => x !== m) : [...d.also, m]; drawSheet() },
  'd-more': () => { sheets.at(-1).more = true; drawSheet() },
  'd-save'() {
    const { isNew, draft } = sheets.at(-1), { each, days, ...d } = draft, s = store.split()
    d.name = d.name.trim()
    if (!d.name) { toast('Give the exercise a name'); return $('#exname').focus() }
    if (!d.main) { $('.picks', sheetBox).scrollIntoView({ block: 'center' }); return toast('Pick the muscle it targets') }
    sheets.pop()
    store.save(d)
    if (s) {
      const now = s.days.map(x => ({ ...x, list: days.includes(x.id) ? (x.list.includes(d.id) ? x.list : [...x.list, d.id]) : x.list.filter(i => i !== d.id), ...(x.pairs && !days.includes(x.id) ? { pairs: without(x, d.id).pairs } : {}) }))
      if (now.some((x, i) => x.list.length !== s.days[i].list.length)) store.save({ ...s, days: now })
    }
    const from = sheets.at(-1)
    if (isNew && from?.kind === 'pick' && !from.sp) ACT['pick-flip']({ dataset: { id: d.id } })
    if (isNew && from?.kind === 'pick' && store.mine().length === 1) sheets.pop() // it was opened only to make the first one
    drawSheet(true)
    if (isNew) { const into = s?.days.filter(x => days.includes(x.id)).map(x => x.name); toast(into?.length ? `${d.name} added to ${into.join(', ')}` : `${d.name} added`) }
  },
  'd-delete'() { const { id, name } = D(); sheets = sheets.filter(s => s.draft?.id !== id && !(s.kind === 'about' && s.id === id)); store.remove(id); drawSheet(true); toast(`${name} deleted`, { action: 'Undo', run: () => { store.restore(id); drawSheet() } }) },

  // profile
  'me-bw': b => { const v = toUnit(store.me().bw) + +b.dataset.d; if (v > 25) setMe({ bw: fromUnit(v) }) },
  'me-set': b => setMe({ [b.dataset.k]: b.dataset.v }),
  'me-flip': b => setMe({ [b.dataset.k]: !store.me()[b.dataset.k] }),
  'me-swap': b => setMe({ swap: Math.min(60, Math.max(0, store.me().swap + 5 * b.dataset.d)) }),
  // ranks after time away
  span: b => { ui.span = b.dataset.v; render() },
  stay: b => setMe({ stay: b.dataset.id }),
  askfresh: () => open('fresh'),
  fresh: () => { const { from } = store.me(); sheets = []; drawSheet(); setMe({ from: Date.now() }); toast('Ranks start fresh from now', { action: 'Undo', run: () => setMe({ from }) }) },
  unfresh: () => { setMe({ from: 0 }); toast('Your old ranks are back') },
  'me-ready': b => setMe({ ready: Math.min(60, Math.max(0, store.me().ready + 5 * b.dataset.d)) }),

  // leaving the timer
  keep: () => open('keep'),
  load: () => open('load'),
  noadd: () => setMe({ noadd: true }),
  'bk-file': () => { const s = sheets.at(-1); saveFile().then(ok => ok && sheets.at(-1) === s && (close(), toast('Backup saved')), () => { s.text = true; if (sheets.at(-1) === s) drawSheet(); toast('No file could be saved here. Copy the text instead') }) },
  'bk-copy'() {
    const s = sheets.at(-1), box = $('#bktext')
    const fallback = () => { s.text = true; if (sheets.at(-1) === s) { drawSheet(); $('#bktext').focus(); $('#bktext').select() } }
    if (box) { box.focus(); box.select(); if (document.execCommand('copy')) return toast('Backup copied') }
    navigator.clipboard?.writeText ? navigator.clipboard.writeText(pack()).then(() => toast('Backup copied'), fallback) : fallback()
  },
  'bk-pick': () => $('#bkfile').click(),
  'bk-load'() { const box = $('#bkpaste'); box.value.trim() ? loadBackup(box.value) : (toast('Paste the copied text first'), box.focus()) },
  'q-finish': () => { close(); player.finish() },
  'q-drop': () => { close(); const undo = player.discard(); render(); if (undo) toast('Workout discarded', { action: 'Undo', run: undo }) },
}
// Dragging rows. Anything the list doesn't show, such as a deleted exercise that can still be undone, stays at the end.
sortable(sheetBox, {
  day: rows => { const { sp, id } = sheets.at(-1), keys = rows.flatMap(k => k.split('+')); setDay(sp, id, d => ({ list: [...keys, ...d.list.filter(i => !keys.includes(i))] })); drawSheet() },
  split: keys => { const d = D(); d.days = keys.map(k => d.days.find(x => x.id === k)); drawSheet() },
  order: keys => { player.reorder(keys); drawSheet() },
})
// A typed bodyweight is saved once the tap that left the field has landed, because saving redraws the page under it.
let typed = null
const flush = () => { if (typed != null) { const bw = typed; typed = null; setMe({ bw }) } }
phone.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]')
  flush()
  if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b)
})
phone.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && sheets.length) leave()
  if (ev.key === 'Enter' && ev.target.matches('input')) {
    // In a new split, Enter walks down the days and adds another at the end.
    const days = [...sheetBox.querySelectorAll('[data-day]')], i = days.indexOf(ev.target)
    if (ev.target.id === 'spname') days[0].focus()
    else if (i >= 0) days[i + 1] ? days[i + 1].focus() : ev.target.value.trim() ? ACT['s-add']() : ev.target.blur()
    else ev.target.blur()
  }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('g[data-act]')) { ev.preventDefault(); ACT.muscle(ev.target) }
})
phone.addEventListener('input', ev => {
  const { id, value, dataset } = ev.target
  if (id === 'search') { ui.q = value; $('#exlist').innerHTML = V.exList(ui) }
  if (id === 'picksearch') { const s = sheets.at(-1); s.q = value; $('#picklist').innerHTML = V.pickList(picking(s)) }
  if (id === 'spname') D().name = value
  if (dataset.set) { const [i, j, k] = dataset.set.split('.'), v = Math.max(0, parseFloat(value.replace(',', '.')) || 0); D().groups[i].sets[j][k] = k === 'w' ? fromUnit(Math.min(v, 3000)) : Math.min(Math.round(v), 3600) }
  if (dataset.day) D().days.find(d => d.id === dataset.day).name = value
  if (id === 'exname') {
    const s = sheets.at(-1), d = s.draft, g = guess(value)
    d.name = value
    if (!s.isNew) return
    // A name Heft knows picks its muscle, until the person picks one themselves.
    if (!s.touched.main) { d.main = g?.main ?? ''; for (const b of sheetBox.querySelectorAll('[data-act="d-main"]')) b.setAttribute('aria-pressed', b.dataset.v === d.main) }
    if (!s.touched.kind) { d.kind = g?.kind ?? 'lift'; for (const b of sheetBox.querySelectorAll('[data-act="d-kind"]')) b.setAttribute('aria-pressed', b.dataset.v === d.kind) }
  }
})
phone.addEventListener('change', ev => {
  const { id, value } = ev.target
  if (id === 'dayname') { const { sp, id: dd } = inDay(); if (value.trim()) setDay(sp, dd, () => ({ name: value.trim() })); else ev.target.value = V.day(sp, dd).name }
  if (id === 'bkfile' && ev.target.files[0]) { ev.target.files[0].text().then(loadBackup, () => toast('That file could not be opened')); ev.target.value = '' }
  if (id !== 'bw') return
  const v = parseFloat(value.replace(',', '.')), was = store.me().bw, now = v >= 25 && v <= 700 ? fromUnit(v) : was
  ev.target.value = toUnit(now)
  if (now !== was) { typed = now; setTimeout(flush, 300) }
})

player.onLeave(why => { if (why === 'quit' || why === 'order') open(why); else render(true) })
// The workout moves on while its order is open, so what is left to do may have changed.
player.onStep(() => { const s = sheets.at(-1); if (s?.kind === 'order' || s?.now && s.kind === 'pair') drawSheet() })
// The line on an exercise's page: point at it or slide along it.
sheetBox.addEventListener('pointermove', ev => { const s = ev.target.closest?.('[data-line]'); if (s) V.readLine(s, ev.clientX) })
sheetBox.addEventListener('pointerdown', ev => { const s = ev.target.closest?.('[data-line]'); if (s) V.readLine(s, ev.clientX) })
for (const t of ['pointerout', 'pointercancel']) sheetBox.addEventListener(t, ev => { const s = ev.target.closest?.('[data-line]'); if (s && !s.contains(ev.relatedTarget)) V.readLine(s) })
store.onChange(() => { forget(); render(); if (['muscle', 'about'].includes(sheets.at(-1)?.kind)) drawSheet() })

/* ---------- start ---------- */
function boot(was = {}) {
  if (was.ui?.v === 2) { Object.assign(ui, was.ui); sheets = was.sheets || [] } // anything else was left open on the first version
  if (!player.running()) sheets = sheets.filter(s => !['order', 'quit'].includes(s.kind) && !s.now)
  render(true)
  if (sheets.length) drawSheet(true)
  player.draw()
  connect()
}
new ResizeObserver(() => document.documentElement.style.setProperty('--fit', Math.max(.55, Math.min(1, (innerHeight - 40) / 876)))).observe(document.body)
window.claude?.hot?.snapshot?.(() => ({ ui, sheets }))
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {})
