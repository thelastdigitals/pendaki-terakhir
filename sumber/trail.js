// s mengukur posisi sepanjang sumbu pendakian. Panjang lintasan dihitung dari lengkungan jalur.
export const PI = Math.PI,
  { cos, sin, min, max, abs, atan2 } = Math,
  clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
  mix = (a, b, t) => a + (b - a) * t,
  ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
  smooth = (a, b, x) => ease((x - a) / (b - a))
export function rng(seed = 347) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}
export const names = ['Basecamp', 'Pos 1', 'Pos 2', 'Pos 3', 'Camp', 'Puncak'],
  alt = [1983, 2103, 2220, 2402, 2565, 2590]
export const routes = [
  {
    name: 'Patak Banteng',
    grade: 'Sedang',
    note: 'Tanjakan bertahap di hutan pinus.',
    n: 1010,
    k: 1.45,
    period: 136,
  },
  {
    name: 'Dieng',
    grade: 'Mudah',
    note: 'Lebih landai, kabut lebih tebal.',
    n: 950,
    k: 1.05,
    period: 152,
  },
  {
    name: 'Wates',
    grade: 'Sulit',
    note: 'Lebih panjang, curam, dan dingin.',
    n: 1120,
    k: 1.62,
    period: 128,
  },
]
export class Trail {
  constructor(id = 0) {
    this.id = id
    const { n, k, period } = routes[id]
    this.end = n
    this.stops = [0, ...[0.183, 0.41, 0.669, 0.895, 1].map((p) => Math.round(n * p))]
    this.ghosts = [0.284, 0.58, 0.79].map((f) => Math.round(n * f))
    this.friend = Math.round(0.49 * n)
    this.flower = Math.round(0.853 * n)
    this.shift = period / (2 * PI)
    this.k = k
    this.bridge = Math.round(n * 0.111)
    this.hut = Math.round(n * 0.532)
    this.signal = Math.round(n * 0.349)
    this.forks = [0.211, 0.7, 0.917].map((x) => Math.round(x * n))
    this.spans = [0.054, 0.057, 0.056].map((x) => Math.round(x * n))
    this.choose([])
  }
  choose(choices) {
    this.choices = choices
    this.length = [0]
    for (let s = 1; s <= this.end; s++)
      this.length.push(this.length[s - 1] + Math.hypot(1, this.x(s) - this.x(s - 1)))
  }
  fork(s) {
    for (let i = 0; i < 3; i++) if (s >= this.forks[i] && s <= this.forks[i] + this.spans[i]) return i
    return -1
  }
  gap(s, i = this.fork(s)) {
    return i < 0 ? 0 : 6.15 * sin((PI * (s - this.forks[i])) / this.spans[i]) ** 2
  }
  x(s) {
    let i = this.fork(s)
    return this.axis(s) + (i < 0 ? 0 : this.gap(s, i) * (this.choices[i] || 1))
  }
  axis(s) {
    let t = max(0, s - 20),
      a = t / this.shift
    return (
      this.k *
      this.shift *
      (1 - cos(a)) *
      (0.93 + 0.095 * sin(t * 0.012)) *
      (1 - 0.4 * smooth(this.end - 92, this.end, s))
    )
  }
  yaw(s) {
    return atan2(this.x(s + 0.5) - this.x(s - 0.5), 1)
  }
  dist(a, b) {
    return Math.round(
      abs(
        this.length[Math.round(clamp(a, 0, this.end))] - this.length[Math.round(clamp(b, 0, this.end))],
      ),
    )
  }
  elev(s) {
    if (s <= 0) return alt[0]
    if (s >= this.end) return alt[5]
    let i = this.stops.findIndex((v) => v >= s),
      a = this.stops[i - 1] + (i == 1 ? 12 : 6),
      b = this.stops[i] - 6
    let u = clamp((s - a) / (b - a)),
      t = 0.82 * u + 0.18 * ease(u)
    return mix(alt[i - 1], alt[i], t)
  }
  y(s) {
    return (this.elev(s) - 1983) * [0.34, 0.254, 0.428][this.id] + clamp(s - 11, 0, 12) * 0.043
  }
  w(s) {
    return (
      1.77 +
      0.19 * sin(s * 0.31) +
      0.11 * sin(s * 0.78) +
      1.14 * (1 - smooth(5, 19, s)) +
      0.48 * abs(sin(max(0, s - 20) / this.shift))
    )
  }
  ground(s, off) {
    let r = abs(off),
      h = this.y(s)
    if (off > 4 && s > this.end * 0.31 && s < this.end * 0.412)
      return h - smooth(0.31, 0.34, s / this.end) * smooth(0.412, 0.388, s / this.end) * (off - 4) * 1.16
    if (this.fork(s) >= 0 && r < 9.5) return h
    if (r <= this.w(s)) return h
    let a =
      (0.5 + 0.5 * sin(off * 1.6 + s * 0.42)) * 0.15 +
      sin(s * 0.16 + off * 0.29) * 0.45 +
      cos(off * 0.79 - s * 0.23) * 0.48 +
      sin(off * 0.35 + s * 0.07) * 0.92
    let plateau =
      smooth(6, 20, min(...this.stops.map((t) => abs(t - s)), abs(s - this.friend))) * smooth(11, 25, s)
    return (
      h +
      smooth(0, 2, r - this.w(s)) * 0.1 +
      smooth(2.6, 11, r) * (0.2 + a) * plateau +
      max(0, r - 8) *
        (0.16 + 0.13 * sin(s * 0.09)) *
        plateau *
        (1 - smooth(this.end - 160, this.end, s)) -
      smooth(this.end - 38, this.end, s) * max(0, r - 4) * 0.52 -
      max(0, s - this.end - 4) * 1.4
    )
  }
}
