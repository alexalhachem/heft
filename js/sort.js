// Hold a row and drag it to change the order. Works for any <ul data-sort="name"> whose rows have a data-key.
// The grip at the end of a row picks it up at once; anywhere else on the row needs a short hold, or a drag with a mouse.
const HOLD = 260, SLOP = 8
let on = {}, wait = null, drag = null, swallow = false

/** handlers: { name: keys => {} }, called with the keys in their new order. */
export function sortable(root, handlers) {
  on = handlers
  root.addEventListener('pointerdown', down)
  root.addEventListener('keydown', key)
  addEventListener('pointermove', move)
  addEventListener('pointerup', up)
  addEventListener('pointercancel', cancel)
  // Once a row is up, the page must not scroll under it. Only a listener that isn't passive can stop that.
  root.addEventListener('touchmove', ev => { if (drag) ev.preventDefault() }, { passive: false })
  root.addEventListener('contextmenu', ev => { if (drag || wait) ev.preventDefault() })
  root.addEventListener('click', ev => { if (swallow) { swallow = false; ev.stopPropagation(); ev.preventDefault() } }, true)
}

function down(ev) {
  const li = ev.target.closest?.('[data-sort] > [data-key]')
  swallow = false
  if (!li || drag || ev.button || !ev.isPrimary) return
  const grip = ev.target.closest('.grip')
  if (!grip && ev.target.closest('input, .plain')) return
  const start = { li, id: ev.pointerId, x: ev.clientX, y: ev.clientY, mouse: ev.pointerType === 'mouse' }
  if (grip && !start.mouse) return lift(start)
  wait = { ...start, timer: setTimeout(() => lift(start), HOLD) }
}
function move(ev) {
  if (wait && ev.pointerId === wait.id && Math.hypot(ev.clientX - wait.x, ev.clientY - wait.y) > (wait.mouse ? 4 : SLOP)) wait.mouse ? lift(wait) : drop()
  if (!drag || ev.pointerId !== drag.id) return
  drag.y = ev.clientY; place()
}
const drop = () => { clearTimeout(wait?.timer); wait = null }

function lift({ li, id, y }) {
  drop()
  if (!li.isConnected) return
  const list = li.parentElement, rows = [...list.children].filter(r => r.dataset.key), box = li.closest('.scroll')
  if (rows.length < 2) return
  // On a computer the phone is drawn scaled, so screen distances are turned back into page distances.
  const scale = li.getBoundingClientRect().height / li.offsetHeight || 1
  const spots = rows.map(r => ({ r, top: r.offsetTop, h: r.offsetHeight }))
  const from = rows.indexOf(li)
  drag = { li, id, list, box, scale, spots, from, to: from, y0: y, y, scroll0: box?.scrollTop ?? 0 }
  list.classList.add('sorting'); li.classList.add('lift')
  navigator.vibrate?.(12)
  place(); drag.frame = requestAnimationFrame(creep)
}
function place() {
  const { li, spots, from, box, scale } = drag, me = spots[from], last = spots.at(-1)
  let dy = (drag.y - drag.y0) / scale + (box ? box.scrollTop - drag.scroll0 : 0)
  dy = Math.max(spots[0].top - me.top - 6, Math.min(last.top + last.h - me.h - me.top + 6, dy))
  const top = me.top + dy, bottom = top + me.h
  let to = from
  spots.forEach((s, i) => { if (i < from && top < s.top + s.h / 2) to = Math.min(to, i); if (i > from && bottom > s.top + s.h / 2) to = Math.max(to, i) })
  drag.to = to
  li.style.transform = `translateY(${dy}px) scale(1.02)`
  spots.forEach((s, i) => { if (i !== from) s.r.style.transform = i >= to && i < from ? `translateY(${me.h}px)` : i <= to && i > from ? `translateY(${-me.h}px)` : '' })
}
/** Scrolls the sheet while a row is held near its top or bottom edge. */
function creep() {
  if (!drag) return
  const { box, y } = drag
  // Only when the row is being moved that way, so picking up one that is already near the edge doesn't scroll.
  if (box) {
    const r = box.getBoundingClientRect(), edge = 48, by = y < r.top + edge ? y - r.top - edge : y > r.bottom - edge ? y - r.bottom + edge : 0
    if (by && by * (y - drag.y0) > 0 && Math.abs(y - drag.y0) > 12) { const was = box.scrollTop; box.scrollTop += Math.max(-9, Math.min(9, by / 5)); if (box.scrollTop !== was) place() }
  }
  drag.frame = requestAnimationFrame(creep)
}
function up(ev) {
  if (wait?.id === ev.pointerId) drop()
  if (!drag || ev.pointerId !== drag.id || drag.done) return
  swallow = true; setTimeout(() => { swallow = false }, 60)
  settle(drag.to)
}
function cancel(ev) { if (wait?.id === ev.pointerId) drop(); if (drag?.id === ev.pointerId && !drag.done) settle(drag.from) }

/** Glides the row into its place, then saves. */
function settle(to) {
  const d = drag, { li, list, spots, from } = d
  d.done = true; cancelAnimationFrame(d.frame)
  if (to === from) spots.forEach(s => { if (s.r !== li) s.r.style.transform = '' })
  const shift = spots.slice(Math.min(from, to), Math.max(from, to) + 1).reduce((t, s) => t + (s.r === li ? 0 : s.h), 0) * Math.sign(to - from)
  li.classList.add('land'); li.style.transform = `translateY(${shift}px)`
  setTimeout(() => {
    drag = null
    for (const s of spots) s.r.style.transform = ''
    list.classList.remove('sorting'); li.classList.remove('lift', 'land')
    if (to !== from && list.isConnected) save(list, spots.map(s => s.r.dataset.key), from, to)
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 170)
}
function save(list, keys, from, to) { keys.splice(to, 0, ...keys.splice(from, 1)); on[list.dataset.sort]?.(keys) }

/** With a keyboard: focus the grip and use the up and down arrows. */
function key(ev) {
  const grip = ev.target.closest?.('.grip'), by = { ArrowUp: -1, ArrowDown: 1 }[ev.key]
  if (!grip || !by || drag) return
  ev.preventDefault()
  const li = grip.closest('[data-key]'), list = li.parentElement, keys = [...list.children].filter(r => r.dataset.key).map(r => r.dataset.key), from = keys.indexOf(li.dataset.key), to = from + by, name = list.dataset.sort
  if (to < 0 || to >= keys.length) return
  save(list, keys, from, to)
  document.querySelector(`[data-sort="${name}"] > [data-key="${CSS.escape(li.dataset.key)}"] .grip`)?.focus({ preventScroll: true })
}
