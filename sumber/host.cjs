// Server LAN sementara. Hanya menyajikan game dan posisi pendaki dalam satu regu.
const http = require('node:http'),
  os = require('node:os'),
  fs = require('node:fs'),
  path = require('node:path'),
  { randomBytes } = require('node:crypto')
const html = fs.readFileSync(
  path.join(__dirname, process.argv.includes('--local') ? '../outputs' : '', 'Pendaki Terakhir.html'),
)
const code = randomBytes(6).toString('hex'),
  users = new Map()
let config = null
const local = process.argv.includes('--local')
const num = (x, low, hi) => (Number.isFinite(x) ? Math.min(hi, Math.max(low, x)) : low)
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  function reply(code, data) {
    res.writeHead(code, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }
  if (req.method === 'GET' && req.url === '/?regu=' + code) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(html)
    return
  }
  if (req.url === '/favicon.ico') {
    res.writeHead(204)
    res.end()
    return
  }
  if (
    req.method !== 'POST' ||
    req.url !== '/regu/' + code ||
    req.headers['content-type'] !== 'application/json' ||
    (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)
  )
    return reply(404, {})
  let body = ''
  req.setEncoding('utf8')
  req.on('data', (part) => {
    body += part
    if (body.length > 2048) req.destroy()
  })
  req.on('end', () => {
    try {
      const p = JSON.parse(body),
        now = Date.now()
      for (const [id, user] of users) if (now - user.at > 18000) users.delete(id)
      if (!users.size) config = null
      if (p.check) return reply(200, { config, count: users.size })
      if (!/^[a-f0-9]{24}$/.test(p.id)) return reply(400, {})
      if (p.quit) {
        users.delete(p.id)
        return reply(200, {})
      }
      let setup = {
        route: Math.floor(num(p.route, 0, 2)),
        horror: !!p.horror,
        rain: !!p.rain,
        story: !!p.story,
      }
      if (!config) config = setup
      if (JSON.stringify(config) !== JSON.stringify(setup)) return reply(409, { config })
      if (users.size >= 4 && !users.has(p.id)) return reply(403, {})
      const old = users.get(p.id)
      const state = {
        name: String(p.name || 'Pendaki').slice(0, 20),
        char: Math.floor(num(p.char, 0, 3)),
        s: num(p.s, 0, 1120),
        off: num(p.off, -12, 12),
        lift: num(p.lift, 0, 1.2),
        face: num(p.face, -1000, 1000),
        light: !!p.light,
        moving: num(p.moving, 0, 6),
        signal: old?.signal || 0,
        type: old?.type || '',
        at: now,
        tag: old?.tag || randomBytes(4).toString('hex'),
      }
      if (p.signal && now - state.signal > 2500) {
        state.signal = now
        state.type = p.signal === 'help' ? 'help' : 'ping'
      }
      users.set(p.id, state)
      let peers = []
      for (const [id, u] of users) if (id !== p.id) peers.push({ ...u, age: now - u.signal })
      reply(200, { peers, config })
    } catch {
      reply(400, {})
    }
  })
})
server.on('error', (e) => {
  console.error('Server tidak bisa dibuka. Tutup server lama dan coba lagi.', e.code)
  process.exitCode = 1
})
server.listen(local ? 0 : 8791, local ? '127.0.0.1' : '0.0.0.0', () => {
  const port = server.address().port,
    url = (h) => 'http://' + h + ':' + port + '/?regu=' + code
  console.log('PENDAKI TERAKHIR   /   REGU LAN\nBuka di komputer ini\n' + url('127.0.0.1'))
  if (!local)
    for (const i of Object.values(os.networkInterfaces()).flat()) {
      if (
        i.family === 'IPv4' &&
        !i.internal &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address)
      )
        console.log('Bagikan ke teman di Wi-Fi yang sama\n' + url(i.address))
    }
  console.log('Jangan tutup jendela ini selama bermain. Tekan Ctrl+C untuk menghentikan server.')
})
