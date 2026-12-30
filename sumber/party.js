// Klien terhubung hanya bila halaman dibuka melalui tautan undangan dari host LAN.
const code = new URLSearchParams(location.search).get('regu')
export class Party {
  active = location.protocol === 'http:' && /^[a-f0-9]{12}$/.test(code || '')
  peers = []
  status = ''
  last = 0
  busy = false
  event = ''
  seen = {}
  count = 0
  config = null
  session = 0
  async call(data) {
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), 4000)
    try {
      let r = await fetch('/regu/' + code, {
        method: 'POST',
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      })
      let a = await r.json()
      return { ...a, code: r.status }
    } finally {
      clearTimeout(timeout)
    }
  }
  async check() {
    if (!this.active) return
    try {
      let msg = await this.call({ check: true })
      this.config = msg.config
      this.count = msg.count
      this.status = ''
    } catch {
      this.status = 'Server tidak terhubung'
    }
  }
  start() {
    if (!this.active) return
    this.id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('')
    this.last = 0
    this.session++
    this.event = ''
    this.seen = {}
    this.peers = []
    this.busy = false
  }
  stop() {
    this.session++
    if (this.active && this.id)
      fetch('/regu/' + code, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: this.id, quit: true }),
        keepalive: true,
      }).catch(() => {})
    this.id = null
    this.peers = []
    this.config = null
  }
  async tick(g, tr, paused, receive, lift = 0) {
    if (!this.active || !g || !this.id || this.busy || performance.now() - this.last < 135) return
    this.busy = true
    this.last = performance.now()
    let session = this.session
    try {
      let { name, route, rain, horror, story, char, s, face, light, moving } = g,
        signal = this.event
      this.event = ''
      const m = await this.call({
        id: this.id,
        name,
        route,
        horror,
        rain,
        story,
        char,
        s,
        face,
        light,
        moving: paused ? 0 : moving,
        lift,
        off: tr.x(s) - tr.axis(s) + g.off,
        signal,
      })
      if (this.session !== session) return
      this.config = m.config
      this.status = m.code === 409 ? 'Rute berbeda · mulai ulang' : m.code === 403 ? 'Regu penuh' : ''
      this.peers = m.peers || []
      for (let p of this.peers)
        if (p.age < 4500 && p.signal && this.seen[p.tag] !== p.signal) {
          this.seen[p.tag] = p.signal
          receive(p)
        }
    } catch {
      if (this.session === session) {
        this.status = 'Menyambung ulang…'
        this.peers = []
      }
    } finally {
      if (this.session === session) this.busy = false
    }
  }
}
