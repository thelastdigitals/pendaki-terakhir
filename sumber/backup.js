// Format versi 1 berisi progres lokal saja. Tidak ada token regu, preferensi, atau kode.
import { routes } from './trail.js'
const format = 'pendaki-prau/1'
export const maxBytes = 7 * 1024 * 1024
export function snapshot(save, stats, album, name) {
  return JSON.stringify({ format, save, stats, album, name })
}
function requireValid(test) {
  if (!test) throw new Error('Berkas cadangan tidak valid.')
}
const record = (x) => !!x && typeof x === 'object' && !Array.isArray(x)
const number = (x, a, b) => Number.isFinite(x) && x >= a && x <= b
const int = (x, a, b) => Number.isInteger(x) && number(x, a, b)
const list = (x, n, test) => Array.isArray(x) && x.length <= n && x.every(test)
const text = (x, n) => typeof x === 'string' && x.length <= n
const jpeg = (x) => text(x, 2300000) && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(x)
const badges = (x) => list(x, 9, (n) => int(n, 0, 8))
function inspectRun(d, items) {
  if (record(d?.inv)) delete d.inv.pole
  requireValid(
    record(d) && int(d.route, 0, 2) && int(d.char, 0, 3) && int(d.cp, 0, 4) && text(d.name, 20),
  )
  requireValid(number(d.s, 0, routes[d.route].n) && number(d.off, -15, 15) && number(d.face, -1000, 1000))
  for (const key of [
    'hp',
    'sta',
    'food',
    'heat',
    'water',
    'bat',
    'calm',
    'sec',
    'minute',
    'cash',
    'moving',
    'shake',
    'hurt',
  ])
    requireValid(number(d[key], -2, 1e9))
  for (const key of ['rain', 'horror', 'light', 'reported', 'gate'])
    requireValid(typeof d[key] === 'boolean')
  requireValid(
    record(d.inv) && Object.entries(d.inv).every(([k, v]) => Object.hasOwn(items, k) && int(v, 0, 10000)),
  )
  requireValid(
    list(d.notes, 5000, (v) => list(v, 2, (x) => text(x, 450)) && v.length === 2) && badges(d.earned),
  )
  requireValid(list(d.seen, 3, (v) => int(v, 0, 2)))
  requireValid(
    record(d.photos) && Object.entries(d.photos).every(([k, x]) => /^[0-4]$/.test(k) && jpeg(x)),
  )
  requireValid(list(d.paths ?? [], 3, (v) => v === -1 || v === 1))
  requireValid(
    list(d.done ?? [], 12, (v) =>
      ['fork0', 'fork1', 'fork2', 'ticket', 'guide', 'storm', 'receiver', 'rescue'].includes(v),
    ),
  )
  for (const key of ['called', 'clues']) requireValid(list(d[key] ?? [], 3, (n) => int(n, 0, 2)))
  if (d.finale != null) requireValid(int(d.finale, 0, 2))
  if (d.recipe != null) requireValid(int(d.recipe, 0, 2))
  if (d.pitchStep != null) requireValid(int(d.pitchStep, 0, 3))
  if (d.crossing != null) {
    requireValid(record(d.crossing) && typeof d.crossing.rope === 'boolean')
    for (const key of ['x', 'v', 'elapsed', 'wind']) requireValid(number(d.crossing[key], -99, 1e6))
  }
  if (d.haunt != null)
    for (const key of ['range', 'age', 'wait']) requireValid(number(d.haunt[key], -20, 1e6))
  const fields = [
    'name',
    'notes',
    'inv',
    'paths',
    'done',
    'called',
    'clues',
    'photos',
    'seen',
    'earned',
    'haunt',
    'crossing',
  ]
  for (const [key, v] of Object.entries(d)) {
    if (!fields.includes(key)) requireValid(v == null || Number.isFinite(v) || typeof v === 'boolean')
  }
}
export function parseBackup(raw, items) {
  requireValid(raw.length <= maxBytes)
  const v = JSON.parse(raw, (key, val) => {
    requireValid(key !== '__proto__' && key !== 'constructor' && key !== 'prototype')
    return val
  })
  requireValid(v?.format === format && text(v.name, 20))
  requireValid(badges(v.stats?.badges) && list(v.stats.ends, 3, (x) => int(x, 0, 2)))
  requireValid(
    record(v.stats.best) &&
      Object.entries(v.stats.best).every(([k, x]) => /^[0-2]$/.test(k) && number(x, 0, 1e9)),
  )
  requireValid(
    list(v.album, 12, (x) => record(x) && jpeg(x.src) && text(x.title, 150) && text(x.details, 300)),
  )
  if (v.save !== null) {
    const { base, current, cp } = v.save
    inspectRun(base, items)
    inspectRun(current, items)
    requireValid(
      cp === current.cp && cp === base.cp && current.route === base.route && current.char === base.char,
    )
  }
  const { badges: earned, best, ends } = v.stats
  return { name: v.name, save: v.save, album: v.album, stats: { badges: earned, best, ends } }
}
// Tulis hanya sesudah konfirmasi. Jika kuota habis, pulihkan nilai sebelumnya.
export function restore(data, storage) {
  const jobs = ['save', 'stats', 'name', 'album']
    .map((k) => {
      const key = 'pt4.' + k,
        old = storage.getItem(key),
        value = data[k] === null ? null : JSON.stringify(data[k])
      return { key, old, value, change: (value?.length || 0) - (old?.length || 0) }
    })
    .sort((a, b) => a.change - b.change)
  const put = (key, value) => (value === null ? storage.removeItem(key) : storage.setItem(key, value))
  let completed = []
  try {
    for (let job of jobs) {
      put(job.key, job.value)
      completed.push(job)
    }
  } catch (error) {
    for (const job of completed.reverse()) put(job.key, job.old)
    throw error
  }
}
