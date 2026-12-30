// Tiers, muscles and what a good lift looks like. There are no built-in exercises: the person adds their own.

export const TIERS = [
  { id: 'iron',     name: 'Iron',     from: 0,   hi: '#c3ccd8', mid: '#7f8da0', lo: '#47525f', ink: '#aab6c5' },
  { id: 'bronze',   name: 'Bronze',   from: 200, hi: '#ffc09a', mid: '#f5844a', lo: '#c9501f', ink: '#ff9a66' },
  { id: 'silver',   name: 'Silver',   from: 300, hi: '#ffffff', mid: '#b3c1d1', lo: '#62768f', ink: '#dbe4ee' },
  { id: 'gold',     name: 'Gold',     from: 400, hi: '#fff0a3', mid: '#ffc62b', lo: '#ee8f00', ink: '#ffd04a' },
  { id: 'platinum', name: 'Platinum', from: 500, hi: '#c4fbf5', mid: '#40d3d6', lo: '#0f8ea3', ink: '#5fe0e0' },
  { id: 'emerald',  name: 'Emerald',  from: 600, hi: '#a9f7c5', mid: '#2fcf74', lo: '#0b8a48', ink: '#4fe08d' },
  { id: 'diamond',  name: 'Diamond',  from: 700, hi: '#c2e0ff', mid: '#3d98ff', lo: '#1457d6', ink: '#6bb1ff' },
  { id: 'master',   name: 'Master',   from: 800, hi: '#e0c8ff', mid: '#9b5cff', lo: '#5a22cf', ink: '#b78fff' },
  { id: 'legend',   name: 'Legend',   from: 900, hi: '#ffc0b8', mid: '#ff4a63', lo: '#c40f45', ink: '#ff7386' },
]
export const NO_TIER = { id: 'none', name: 'Unranked', from: 0, hi: '#5a5a5f', mid: '#48484a', lo: '#2c2c2e', ink: '#9a9aa1' }

// weight: how much the muscle counts towards the overall rank.
// base: the one-rep max, in bodyweights of an 80 kg man, that scores 900 on a lift Heft doesn't recognise by name.
export const MUSCLES = {
  chest:      { name: 'Chest',      weight: 1.2, base: 1.6,  upper: true },
  back:       { name: 'Back',       weight: 1.3, base: 1.6,  upper: true },
  shoulders:  { name: 'Shoulders',  weight: 1.1, base: 1,    upper: true },
  traps:      { name: 'Traps',      weight: .6,  base: 2.4,  upper: true },
  biceps:     { name: 'Biceps',     weight: .8,  base: .85,  upper: true },
  triceps:    { name: 'Triceps',    weight: .9,  base: 1,    upper: true },
  forearms:   { name: 'Forearms',   weight: .5,  base: .9,   upper: true },
  abs:        { name: 'Abs',        weight: .8,  base: 1.5,  upper: true },
  glutes:     { name: 'Glutes',     weight: 1,   base: 2.6 },
  quads:      { name: 'Quads',      weight: 1.3, base: 2.4 },
  hamstrings: { name: 'Hamstrings', weight: 1,   base: 1.8 },
  calves:     { name: 'Calves',     weight: .5,  base: 3 },
}

export const KINDS = { lift: 'Weight', body: 'Bodyweight', hold: 'Timed hold' }

// Names Heft recognises, so a skull crusher isn't judged like a bench press. First match wins.
// [pattern, muscles (main first), standard, more]. The standard is the one-rep max, in bodyweights of an 80 kg man, that
// scores 900: about the "elite" level of the public tables at strengthlevel.com, read in December 2026 and rounded.
// more: hand = the weight is one dumbbell, db = the standard for one dumbbell when the name says dumbbell,
// kind, frac = share of bodyweight lifted.
const KNOWN = [
  // triceps
  [/skull|crusher|french press|lying tri/, 'triceps', 1],
  [/\bjm\b/, 'triceps chest', 1.5],
  [/close.?grip.*(bench|press)/, 'triceps chest', 1.75],
  [/rope.*(push|press).?down/, 'triceps', 1.1],
  [/(push|press).?down/, 'triceps', 1.35],
  [/machine.*tri\w*\b.*ext|tri\w*\b.*ext.*machine/, 'triceps', 1.65],
  [/(cable|rope).*(tri\w*|overhead).*ext|(tri\w*|overhead).*ext.*(cable|rope)/, 'triceps', 1.1],
  [/tri\w*\b.*ext|overhead.*ext/, 'triceps', .95, { db: .59 }],
  [/dips?\b.*machine|machine.*\bdips?\b|seated dip/, 'triceps chest shoulders', 2.35],
  [/bench dips?\b/, 'triceps chest shoulders', 1.65, { kind: 'body', frac: .65 }],
  [/\bdips?\b/, 'triceps chest shoulders', 2.1, { kind: 'body', frac: 1 }],
  // hips and hamstrings
  [/adduct/, 'quads glutes', 2.4],
  [/abduct/, 'glutes', 2.25],
  [/glute.*kick|kick.?back.*glute/, 'glutes', 1.6],
  [/kick.?back/, 'triceps', .5, { hand: 1 }],
  [/hip thrust|glute bridge/, 'glutes hamstrings', 3.5],
  [/pull.?through/, 'glutes hamstrings', 1.75],
  [/\brdls?\b|romanian|(stiff|straight).?leg.*dead/, 'hamstrings glutes back', 2.5, { db: 1 }],
  [/seated.*(leg|ham(string)?s?)\b.*curl/, 'hamstrings', 1.8],
  [/(leg|ham(string)?s?|nordic)\b.*curl/, 'hamstrings', 1.45],
  [/good morning/, 'hamstrings back glutes', 2.05],
  [/machine.*back.?ext|back.?ext.*machine/, 'back hamstrings glutes', 2.45],
  [/back.?ext|hyper.?ext/, 'back hamstrings glutes', 1.2, { kind: 'body', frac: .5 }],
  [/rack.?pull/, 'back traps glutes', 3.7],
  [/dead.?lift/, 'back hamstrings glutes traps forearms', 3.25],
  // calves and quads
  [/leg press.*cal(f|ves)|cal(f|ves).*leg press|toe press/, 'calves', 4.7],
  [/seated.*cal(f|ves)|cal(f|ves).*seated/, 'calves', 2.35],
  [/cal(f|ves)/, 'calves', 3.25, { db: 1.05 }],
  [/leg press/, 'quads glutes', 5],
  [/hack/, 'quads glutes', 3.5],
  [/(barbell|smith).*(lunge|split)/, 'quads glutes', 1.9],
  [/bulgarian|split squat|lunge|step.?up/, 'quads glutes', .78, { hand: 1 }],
  [/goblet/, 'quads glutes', 1, { one: 1 }],
  [/front squat/, 'quads glutes', 2.1, { db: .81 }],
  [/belt squat/, 'quads glutes', 4.3],
  [/squat/, 'quads glutes', 2.75],
  [/leg.*ext|quad.*ext/, 'quads', 2.25],
  // rear shoulders, then chest flies
  [/(rear|reverse).*(pec|machine)|machine.*(rear|reverse).*(fl|delt)/, 'shoulders traps', 1.5],
  [/cable.*(rear|reverse).*(fl|delt)|(rear|reverse).*(fl|delt).*cable/, 'shoulders traps', .75],
  [/(rear|reverse).*(fly|flies|flye|delt|raise)/, 'shoulders traps', .5, { hand: 1 }],
  [/pec.?(deck|dec)|machine.*fl(y|ye|ies|yes)\b|fl(y|ye|ies|yes)\b.*machine/, 'chest', 1.9],
  [/fl(y|ye|ies|yes)\b|cross.?over/, 'chest', 1.05, { db: .59 }],
  // back
  [/pull.?over/, 'back chest', .9, { db: .81, one: 1 }],
  [/push.?ups?|press.?ups?/, 'chest triceps shoulders', 1.75, { kind: 'body', frac: .65 }],
  [/pull.?ups?|chin.?ups?/, 'back biceps forearms', 2, { kind: 'body', frac: 1 }],
  [/(straight|stiff).?arm|lat prayer/, 'back', 1.3],
  [/pull.?down/, 'back biceps', 1.75],
  // shoulders
  [/upright row/, 'shoulders traps', 1.4],
  [/face.?pull/, 'shoulders traps', 1.2],
  [/machine.*(lateral|side).*raise|(lateral|side).*raise.*machine/, 'shoulders', 1.4],
  [/(lateral|side|front|lat) raise|laterals/, 'shoulders', .45, { hand: 1 }],
  [/arnold/, 'shoulders triceps', .58, { hand: 1 }],
  [/landmine.*press/, 'shoulders chest triceps', 1.4],
  [/machine.*(shoulder|overhead).*press|(shoulder|overhead).*press.*machine/, 'shoulders triceps', 1.8],
  [/shoulder|overhead press|military|\bohp\b|push press|(seated|standing) (dumb\w*|db) press/, 'shoulders triceps', 1.3, { db: .67 }],
  // abs, before the words incline and decline
  [/(cable|rope).*crunch|crunch.*(cable|rope)/, 'abs', 1.6],
  [/machine.*crunch|crunch.*machine/, 'abs', 1.8],
  [/wood.?chop/, 'abs', 1.1],
  [/russian twist/, 'abs', 1.2],
  [/side bend/, 'abs', 1, { hand: 1 }],
  [/sit.?up|crunch/, 'abs', 1.45, { kind: 'body', frac: .45 }],
  [/hang.*(leg|knee)|toes.?to.?bar|captain/, 'abs', 1, { kind: 'body', frac: .5 }],
  [/(leg|knee) raise/, 'abs', 1.3, { kind: 'body', frac: .5 }],
  [/ab wheel|roll.?out/, 'abs', 1.3, { kind: 'body', frac: .6 }],
  [/plank|hollow/, 'abs', 300, { kind: 'hold' }],
  [/dead.?hang/, 'forearms', 180, { kind: 'hold' }],
  [/wall.?sit/, 'quads', 300, { kind: 'hold' }],
  // curls
  [/wrist/, 'forearms', 1.35, { db: .72 }],
  [/reverse.*curl/, 'forearms biceps', .95, { db: .54 }],
  [/(cable|rope).*hammer|hammer.*(cable|rope)/, 'biceps forearms', 1.05],
  [/hammer.*curl|cross.?body.*curl|^hammers?$/, 'biceps forearms', .52, { hand: 1 }],
  [/concentration/, 'biceps', .5, { hand: 1 }],
  [/incline.*curl/, 'biceps', .41, { hand: 1 }],
  [/bayesian/, 'biceps', .72],
  [/cable.*curl|curl.*cable/, 'biceps forearms', 1.2],
  [/machine.*curl|curl.*machine/, 'biceps', 1.25],
  [/curl/, 'biceps forearms', .95, { db: .52 }],
  // chest presses, rows and the rest
  [/incline/, 'chest shoulders triceps', 1.75, { db: .78 }],
  [/decline|bench|chest press|machine press|(dumb\w*|db) press/, 'chest triceps shoulders', 2, { db: .87 }],
  [/(machine|hammer|iso.?lat\w*|plate).*\brows?\b|\brows?\b.*machine/, 'back biceps', 2.3],
  [/\brows?\b/, 'back biceps', 1.75, { db: .92 }],
  [/shrug/, 'traps forearms', 2.8, { db: 1.05 }],
  [/farmer|carry/, 'forearms traps', 1, { hand: 1 }],
]
const seen = new Map()
/** What Heft can tell from an exercise's name, or null. */
export function guess(name) {
  const n = String(name || '').toLowerCase()
  if (seen.has(n)) return seen.get(n)
  const hit = KNOWN.find(([re]) => re.test(n))
  let g = null
  if (hit) {
    const [, m, std, more = {}] = hit, [main, ...also] = m.split(' '), kind = more.kind || 'lift', lift = kind === 'lift'
    const db = lift && !more.hand && /dumb|\bdbs?\b/.test(n), single = lift && !more.hand && !db && /\b(single|one|1).?(arm|leg|hand)/.test(n)
    g = { main, also, kind, frac: more.frac, hand: lift && !more.one && !!(more.hand || db), std: db ? more.db ?? (more.one ? std : std * .45) : single ? std * .6 : std }
  }
  if (seen.size > 500) seen.clear()
  seen.set(n, g)
  return g
}

// swap: seconds to change over in a superset. from: ranks count workouts that ended after this moment (a fresh start).
export const ME = { k: 'me', id: 'me', bw: 75, unit: 'kg', std: 'men', sound: true, auto: true, ready: 10, swap: 15, from: 0, split: '' }
export const WEEK = [[1, 'Mon', 'M'], [2, 'Tue', 'T'], [3, 'Wed', 'W'], [4, 'Thu', 'T'], [5, 'Fri', 'F'], [6, 'Sat', 'S'], [0, 'Sun', 'S']]
