// A copy of everything, to keep somewhere safe or to move to another Heft. It is plain text, so it also survives copy and paste.
import { store } from './store.js'

export const count = items => { const n = k => items.filter(i => i.k === k && !i.del).length; return { ex: n('ex'), sp: n('sp'), log: n('log') } }
export const pack = () => JSON.stringify({ heft: 2, made: Date.now(), items: store.all() })
export const fileName = () => `heft-backup-${new Date().toLocaleDateString('sv')}.txt`

const KINDS = ['ex', 'sp', 'log', 'me'], ID = /^[a-z0-9][\w-]{0,80}$/i, WORD = /^[\w+ :.-]{0,200}$/
/** Only names may hold any text. Everything else in a backup is a number, a yes or no, or a short code. */
const plain = (v, key) => v == null || typeof v === 'boolean' || typeof v === 'number' && Number.isFinite(v)
  || typeof v === 'string' && (key === 'name' ? v.length <= 500 : WORD.test(v))
  || typeof v === 'object' && Object.entries(v).every(([k, x]) => k !== '__proto__' && plain(x, Array.isArray(v) ? key : k))
const right = i => i && KINDS.includes(i.k) && typeof i.id === 'string' && ID.test(i.id) && (i.k === 'me') === (i.id === 'me') && Number.isFinite(i.at) && plain(i)
  && (i.del || (i.k === 'ex' ? typeof i.name === 'string' && typeof i.main === 'string' && Array.isArray(i.sets) && i.sets.length > 0
    : i.k === 'sp' ? typeof i.name === 'string' && Array.isArray(i.days) && i.days.every(d => d && typeof d.id === 'string' && Array.isArray(d.list))
    : i.k === 'log' ? Number.isFinite(i.start) && Number.isFinite(i.end) && Array.isArray(i.sets) && i.sets.every(s => s && typeof s.ex === 'string') : true))

/** The items in a backup and how many it couldn't read, or null when the text isn't one. */
export function unpack(text) {
  try {
    const b = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
    if (b.heft !== 2 || !Array.isArray(b.items)) return null
    const items = b.items.filter(right)
    return items.length ? { items, skipped: b.items.length - items.length } : null
  } catch { return null }
}

/** Hands the person a file: through Claude inside Claude, the share menu on a phone, a download elsewhere. True once it is saved. */
export async function saveFile() {
  const text = pack(), name = fileName()
  if (window.claude?.use) {
    const downloads = await window.claude.use('downloads')
    if (!downloads) throw new Error('no downloads here')
    try { await downloads.save({ filename: name, data: text }); return true } catch (e) { if (['declined', 'rate_limited'].includes(e?.code)) return false; throw e }
  }
  const file = new File([text], name, { type: 'text/plain' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true } catch (e) { if (e.name === 'AbortError') return false }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name })
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  return true
}
