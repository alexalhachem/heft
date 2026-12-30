// Everything the person saves. One item per exercise, split (with its days), finished workout and the profile.
// Kept on the device first, so it works with no signal, then copied to their Claude account when that is available.
import { ME } from './data.js'

const KEY = 'heft.v2', LIVE = 'heft.live2'
const read = key => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }
const write = (key, v) => { try { v == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(v)); return true } catch { return false } }

let saved = read(KEY) || firstVersion()
/** The first Heft came with built-in exercises. Only what the person made themselves is carried over. */
function firstVersion() {
  const old = read('heft.v1') || {}, keep = {}
  if (old.me) { const { fresh, ...me } = old.me; keep.me = me }
  for (const e of Object.values(old)) if (e.k === 'ex' && e.mine && !e.del) keep[e.id] = { k: 'ex', id: e.id, name: e.name, main: e.main, also: e.also || [], kind: { rings: 'body', stopwatch: 'hold' }[e.gear] || 'lift', sets: e.sets, mine: e.mine, at: e.at }
  return keep
}
let col = null, ready = false
const listeners = new Set(), dirty = new Set(), busy = new Set()

export const store = {
  synced: false,
  failed: false,
  onChange: fn => listeners.add(fn),
  me: () => ({ ...ME, ...saved.me }),
  item: id => saved[id],
  /** Every exercise by id, deleted ones too, because old sets still point at them. */
  exercises: () => Object.fromEntries(Object.values(saved).filter(i => i.k === 'ex').map(i => [i.id, i])),
  mine: () => Object.values(saved).filter(i => i.k === 'ex' && !i.del).sort((a, b) => a.name.localeCompare(b.name)),
  splits: () => Object.values(saved).filter(i => i.k === 'sp' && !i.del).sort((a, b) => a.order - b.order),
  /** The split in use now. */
  split: () => { const all = store.splits(); return all.find(s => s.id === store.me().split) || all[0] },
  logs: () => Object.values(saved).filter(i => i.k === 'log' && !i.del).sort((a, b) => b.start - a.start),
  save(item) {
    saved = { ...saved, [item.id]: { ...item, at: Date.now() } }
    store.failed = !write(KEY, saved)
    dirty.add(item.id); push(item.id); emit()
  },
  remove(id) { store.save({ ...store.item(id), del: true }) },
  restore(id) { const { del, ...item } = store.item(id); store.save(item) },
  /** Everything there is, deleted things too, so a backup never brings those back. */
  all: () => Object.entries(saved).map(([id, i]) => ({ ...i, k: i.k ?? 'me', id: i.id ?? id, at: i.at ?? 0 })),
  /** Adds a backup to what is here. Where both have the same thing the newer one stays, except that something deleted here comes back, and nothing here is deleted. Returns what was added or changed. */
  load(items) {
    const bare = !Object.values(saved).some(i => ['ex', 'sp', 'log'].includes(i.k) && !i.del)
    const took = items.map(i => {
      const here = saved[i.id]
      if (!here) return i
      if (i.id === 'me' && bare || here.del && !i.del) return { ...i, at: Date.now() }
      return i.at > (here.at ?? 0) && !(i.del && !here.del) ? i : null
    }).filter(Boolean)
    if (!took.length) return took
    saved = { ...saved, ...Object.fromEntries(took.map(i => [i.id, i])) }
    store.failed = !write(KEY, saved)
    for (const { id } of took) { dirty.add(id); push(id) }
    emit()
    return took
  },
  live: () => live,
  setLive(v) { live = v; write(LIVE, v) },
}
let live = read(LIVE)

const emit = () => listeners.forEach(fn => fn())

async function push(id) {
  if (!col || !ready || busy.has(id)) return
  busy.add(id)
  try {
    while (dirty.has(id)) { dirty.delete(id); await col.doc(id).set(saved[id]) }
  } catch { dirty.add(id) } // stays on the device and is retried on the next load
  busy.delete(id)
}

export async function connect() {
  try {
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')])
    const id = await user?.id?.()
    if (!db || !id) return
    col = db.collection('data/users/' + id)
    col.onSnapshot(snap => {
      if (snap.metadata.fromCache) return
      let changed = false
      const there = {}
      for (const d of snap.docs) {
        const v = d.data(); there[d.id] = v.at
        if (!saved[d.id] || v.at > saved[d.id].at) { saved = { ...saved, [d.id]: v }; changed = true }
      }
      if (!ready) {
        ready = true
        for (const [id, v] of Object.entries(saved)) if (!there[id] || v.at > there[id]) { dirty.add(id); push(id) }
      }
      if (changed) write(KEY, saved)
      if (changed || !store.synced) { store.synced = true; emit() }
    }, () => { store.synced = false; col = null; emit() })
  } catch { /* stays on this device */ }
}
