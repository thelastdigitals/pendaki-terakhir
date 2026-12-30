import { snapshot, parseBackup, restore, maxBytes } from './backup.js'
import { preloadNature } from './nature.js'
import { World, coats } from './scene.js'
import {
  Trail,
  routes,
  alt,
  names,
  min,
  max,
  clamp,
  abs,
  mix,
  smooth,
  PI,
  atan2,
  sin,
  cos,
} from './trail.js'
import { itemArt } from './gear.js'
import { TrailControls } from './controls.js'
import { Party } from './party.js'
const $ = (s) => document.querySelector(s),
  ui = $('#ui'),
  ov = $('#overlay'),
  canvas = $('#world'),
  toast = $('#toast'),
  icons = ICONS
const ic = (name, size = 20) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
  (icons[name] || icons.Mountain) +
  '</svg>'
const logo =
  '<svg width="47" height="31" viewBox="0 0 60 38" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2.8"><path d="M1 34 17 13l6 7L34 4l24 30H1Z M13 34l10-14m3-4 7 4 4-6 11 13M24 34l8-10 8 10"/><circle cx="13" cy="6" r="3" fill="currentColor" stroke="none"/></svg>'
const btn = (a, label, i = '', cls = '', sub = '') =>
  `<button type="button" class="${cls}" data-a="${a}">${i ? ic(i) : ''}${label ? '<span>' + label + '</span>' : ''}${sub}</button>`
const ib = (a, i, title, cls = '') =>
  `<button data-a="${a}" class="square ${cls}" title="${title}" aria-label="${title}">${ic(i)}</button>`
const read = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem('pt4.' + k)) ?? d
  } catch {
    return d
  }
}
let warned = false
function write(k, v) {
  try {
    if (v == null) localStorage.removeItem('pt4.' + k)
    else localStorage.setItem('pt4.' + k, JSON.stringify(v))
    return true
  } catch {
    if (!warned) {
      warned = true
      note('Penyimpanan tidak tersedia di peramban ini.')
    }
  }
}
const opts = { quality: 1, sens: 1, sound: true, bob: true, soft: false, ...read('opts', {}) },
  stats = read('stats', { badges: [], best: {} }),
  saveStats = () => write('stats', stats)
let save = read('save', null),
  draft = { story: true, route: 0, char: 0, horror: true, rain: false, name: read('name', '') },
  g = null,
  tr = new Trail(),
  world = null,
  screen = 'menu',
  panel = '',
  timer = 0,
  endTime = 0,
  last = 0,
  t = 0
const altTxt = (v) => Math.round(v).toLocaleString('id-ID'),
  minute = (n) => {
    let m = (1410 + Math.floor(n)) % 1440
    return String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0')
  },
  duration = (n) =>
    String(Math.floor(n / 60)).padStart(2, 0) + ':' + String(Math.floor(n % 60)).padStart(2, 0)
function note(s, i = 'Check') {
  clearTimeout(timer)
  toast.innerHTML = ic(i, 18) + '<span>' + s + '</span>'
  toast.classList.add('on')
  timer = setTimeout(() => toast.classList.remove('on'), 2950)
}
function profile(small = false) {
  const ys = [54, 46, 38, 26, 13, 5],
    xs = [2, 21.2, 40.4, 59.6, 78.8, 98]
  let points = xs.map((p, i) => [p * 5, ys[i]]),
    pts = points.map(([x, y]) => x + ',' + y).join(' ')
  return `<div class="profile ${small ? 'mini' : ''}"><div class="ridge"><svg viewBox="0 0 500 68" width="100%" height="100%" preserveAspectRatio="none"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#ffbe54" stop-opacity=".42"/><stop offset="1" stop-color="#ffb848" stop-opacity=".015"/></linearGradient></defs><polygon points="10,68 ${pts} 490,68" fill="url(#fill)"/><polyline points="${pts}" fill="none" stroke="#ffc15d" stroke-width="1.65" vector-effect="non-scaling-stroke"/></svg>${ys.map((y, i) => `<div class="pt" style="left:${xs[i]}%;top:${(y * 100) / 68}%"><i></i><b>${altTxt(alt[i])}</b></div><span style="left:${xs[i]}%">${small ? ['BC', '1', '2', '3', 'Camp', 'Puncak'][i] : names[i]}</span>`).join('')}${small ? '<div id="you"></div>' : ''}</div></div>`
}
function esc(v) {
  return String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
function menu() {
  input.unlock()
  input.resetMotion()
  party.stop()
  configureRegu()
  window.speechSynthesis?.cancel()
  screen = 'menu'
  panel = ''
  ov.innerHTML = ''
  g = null
  endTime = 0
  if (world) {
    tr = new Trail()
    world.reset(tr, 0)
    world.still = false
  }
  ui.innerHTML = `<div id="home"><div class="corner">${btn('party', party.active ? 'Regu LAN' : 'Mabar', 'Users', 'joinBtn')}${ib('album', 'Images', 'Album perjalanan')}${ib('sound', opts.sound ? 'Volume2' : 'VolumeX', 'Suara')}${ib('full', document.fullscreenElement ? 'Minimize' : 'Maximize', 'Layar penuh')}</div>
 <section class="title"><div class="brand">${logo}<span>GUNUNG PRAU</span><i></i>2.590 MDPL</div>
 <h1>PENDAKI<br> <span>TERAKHIR</span></h1>
 <p class="subtitle"><i></i> MISTERI GUNUNG PRAU <b>2.3</b></p>
 <div class="actions"><label for="name">${ic('UserRound', 19)}<input placeholder="Nama pendaki" id="name" value="${esc(draft.name)}" maxlength="20" autocomplete="off" spellcheck="false" aria-label="Nama pendaki">${ic('PenLine', 16)}</label>
 ${save ? btn('continue', 'Lanjut - ' + names[save.cp], 'Play', 'main') : ''}
 ${btn('start', 'Mulai Mendaki', '', save ? 'new' : 'main', ic('MoveRight', 24))}
 <div class="duo">${btn('badges', 'Pencapaian', 'Trophy')}${btn('settings', 'Pengaturan', 'Settings')}</div>
 </div></section>
 <aside><div class="trailhead">${ic('Route', 17)} PROFIL KETINGGIAN <span>MDPL</span></div>${profile()}</aside></div>`
  $('#name').oninput = (e) => (draft.name = e.target.value)
}

// Satu bidang permainan dipakai untuk layar mendatar asli dan HP yang terkunci tegak.
const stage = $('#stage')
const touchScreen = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
const onPhone = () => touchScreen && min(innerWidth, innerHeight) <= 600
let turned = false
function arrange() {
  turned = onPhone() && innerHeight > innerWidth && CSS.supports('container-type', 'size')
  stage.classList.toggle('turned', turned)
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) {
      try {
        window.screen.orientation?.unlock()
      } catch {}
      await document.exitFullscreen()
      return
    }
    await document.documentElement.requestFullscreen()
    if (onPhone())
      try {
        await window.screen.orientation?.lock('landscape')
      } catch {}
  } catch {
    note('Layar penuh tidak didukung peramban ini.', 'Info')
  }
}
function point(e) {
  return turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY }
}
arrange()

function loading() {
  ui.innerHTML =
    '<div class="loading"><div class="brand">' +
    logo +
    ' MENYIAPKAN JALUR</div>' +
    profile() +
    (touchScreen
      ? '<p>Ketuk ikon jejak kaki untuk mengikuti jalur.</p></div>'
      : '<p>Tekan R untuk mengikuti jalur secara otomatis.</p></div>')
}
loading()
async function init() {
  for (const id of ['menu', 'barang', 'rute'])
    document.documentElement.style.setProperty('--art-' + id, 'url("' + ART[id] + '")')
  const gear = new Image()
  gear.src = ART.barang
  gear
    .decode()
    .then(() => document.documentElement.classList.add('gearReady'))
    .catch(() => {})
  try {
    await Promise.all([document.fonts.ready, preloadNature()])
    world = new World(canvas)
    world.motion = input.motion
    world.resize(opts.quality)
    // Gambar dunia 3D pertama kali ketika pendakian dimulai.
  } catch (e) {
    ui.innerHTML =
      '<div class="loading">Gagal memulai tampilan 3D. Aktifkan WebGL dan akselerasi grafis di peramban, lalu muat ulang.</div>'
    console.error(e)
    return
  }
  window.onresize = () => {
    arrange()
    clearKeys()
    world.resize()
    if (screen !== 'menu') world.render(g, t, 0, false, endTime)
  }
  menu()
  requestAnimationFrame(loop)
}
function loop(ms) {
  let dt = min(0.14, (ms - last) * 0.001)
  if (last) adaptive((ms - last) * 0.001)
  last = ms
  t += dt
  notifyPeers()
  if (screen === 'play' && !panel) update(dt)
  if (screen === 'end' && !panel) ending(dt)
  // Menu memakai latar sendiri, tanpa menggambar ulang ratusan objek di belakangnya.
  if (screen !== 'menu' && (!panel || !world.still)) {
    world.render(g, t, panel ? 0 : dt, screen === 'menu', endTime)
    world.still = !!panel
  }
  requestAnimationFrame(loop)
}
const characters = [
  ['Raka', 'Langkah cepat', '16% lebih cepat, tetapi lebih cepat lapar.', 'Footprints'],
  ['Laras', 'Tahan dingin', 'Panas tubuh bertahan lebih lama.', 'Snowflake'],
  ['Bima', 'Napas panjang', 'Stamina ekstra dan pemulihan lebih cepat.', 'Zap'],
  ['Nara', 'Mata malam', 'Sorot lampu lebih jauh, baterai lebih boros.', 'Flashlight'],
]
const items = {
  tent: ['Tenda', 2.1, 1, 'Tempat berlindung di camp'],
  bag: ['Kantong tidur', 0.87, 1, 'Untuk tidur di dalam tenda'],
  mat: ['Matras', 0.35, 1, 'Istirahat lebih efektif'],
  coat: ['Jaket hangat', 0.68, 1, 'Menahan dingin'],
  lamp: ['Headlamp', 0.15, 1, 'Penerang jalur'],
  water: ['Air minum', 0.5, 3, 'Air +43', 5000],
  noodle: ['Mi instan', 0.1, 1, 'Kenyang +58 · Hangat +15', 12000],
  coffee: ['Kopi hangat', 0.15, 1, 'Hangat +36 · Stamina +24', 7000],
  snack: ['Camilan', 0.08, 2, 'Kenyang +26 · Stamina +18', 6000],
  power: ['Power bank', 0.23, 1, 'Baterai +85'],
  trash: ['Kantong sampah', 0.04, 1, 'Bawa turun sampah'],
  raincoat: ['Jas hujan', 0.38, 1, 'Tahan dingin saat hujan'],
  extra: ['Air tambahan', 1, 1, '2 porsi lagi'],
  battery: ['Baterai', 0.08, 0, 'Baterai +65', 9000],
}
const badges = [
  ['Flag', 'Atap Prau', 'Capai puncak untuk pertama kali.'],
  ['Sunrise', 'Pemburu fajar', 'Tiba di puncak sebelum pukul 05.45.'],
  ['Ghost', 'Melawan sunyi', 'Tuntaskan pendakian dalam mode Horor.'],
  ['Cat', 'Kawan berkumis', 'Beri camilan pada kucing di Pos 2.'],
  ['HandHeart', 'Teman sejalur', 'Bantu pendaki yang kelelahan.'],
  ['Camera', 'Di balik lensa', 'Kumpulkan lima foto dalam satu pendakian.'],
  ['Coffee', 'Pelanggan malam', 'Belanja di salah satu warung.'],
  ['Wind', 'Seteguh pinus', 'Jaga keseimbangan sampai ke ujung jembatan angin.'],
  ['Radio', 'Suara dalam kabut', 'Temukan siaran Nisa di Batu Antena.'],
]
const photos = ['Kentang Dieng', 'Edelweis', 'Papan Pos 3', 'Warung malam', 'Lautan awan']
const meters = [
  ['hp', 'Kesehatan', 'Heart', '#ff8172'],
  ['sta', 'Stamina', 'Zap', '#ffcc61'],
  ['food', 'Kenyang', 'Apple', '#baca73'],
  ['heat', 'Suhu tubuh', 'Thermometer', '#ff9d53'],
  ['water', 'Air', 'Droplets', '#65cdf9'],
  ['bat', 'Baterai', 'BatteryMedium', '#aae1ae'],
  ['calm', 'Ketenangan', 'Brain', '#c29cfb'],
]
const weight = (inv) => Object.entries(inv).reduce((v, [k, n]) => v + n * items[k][1], 0),
  kg = (w) => w.toFixed(2).replace('.', ',') + ' kg',
  money = (n) => 'Rp' + n.toLocaleString('id-ID'),
  on = (v) => (v ? ' selected' : ''),
  mode = (x) => (x.horror ? 'Horor' : 'Santai'),
  season = (x) => (x.rain ? 'Hujan' : 'Kemarau')
const label = (x) => '<h3>' + x + '</h3>',
  pair = (a, b) => '<div class="pair">' + a + b + '</div>',
  line = (a, b, sub = '', i = '') =>
    `<div class="line">${i ? ic(i) : ''}<div class="grow"><b>${a}</b>${sub ? '<small>' + sub + '</small>' : ''}</div>${b}</div>`
function show(id, title, body, bottom = '', back = 'close', over = '', wide = false) {
  input.unlock()
  if (world) world.still = false
  if (panel !== id) toast.classList.remove('on')
  let scroll = panel === id ? $('.content')?.scrollTop : 0
  if (screen === 'play') clearKeys()
  panel = id
  ov.innerHTML = `<div class="dimmer ${id === 'tale' ? 'storyScene' : ''}"><section data-panel="${id}" role="dialog" aria-modal="true" class="modal ${wide ? 'wide' : ''}"><header><div>${over ? '<div class="over">' + over + '</div>' : ''}<h2>${title}</h2></div>${back ? ib(back, back == 'close' ? 'X' : 'ArrowLeft', back == 'close' ? 'Tutup' : 'Kembali') : ''}</header><div class="content">${body}</div>${bottom ? '<footer>' + bottom + '</footer>' : ''}</section></div>`
  for (const item of ov.querySelectorAll('button:is(.choice,.route,.item,.char,.tab)'))
    item.setAttribute('aria-pressed', String(item.classList.contains('selected')))
  $('.content').scrollTop = scroll || 0
}
function closePanel() {
  world.still = false
  panel = ''
  ov.innerHTML = ''
  if (screen === 'play') {
    clearKeys()
    drawHUD()
  }
}
function choices() {
  let chip = (a, v, i, s, yes) => btn(a + ':' + v, s, i, 'choice' + on(yes))
  show(
    'choices',
    'Rencanakan pendakian',
    (party.active && party.config
      ? '<div class="locked">Regu LAN · Mengikuti pilihan pemimpin regu</div>'
      : '') +
      '<div class="planGrid"><div class="planModes">' +
      pair(
        chip('story', 1, 'BookOpen', 'Cerita', draft.story),
        chip('story', 0, 'Mountain', 'Klasik', !draft.story),
      ) +
      '<p class="desc">' +
      (draft.story
        ? 'Cari tiga petunjuk dan temukan Nisa sebelum fajar.'
        : 'Pendakian bebas tanpa misi pencarian atau pilihan cerita.') +
      '</p>' +
      label('Mode') +
      pair(
        chip('mode', 1, 'Ghost', 'Horor', draft.horror),
        chip('mode', 0, 'Trees', 'Santai', !draft.horror),
      ) +
      '<p class="desc">' +
      (draft.horror
        ? 'Jaga tubuh tetap hangat dan waspadai penampakan.'
        : 'Tanpa serangan hantu atau bahaya dingin.') +
      '</p>' +
      label('Musim') +
      pair(
        chip('rain', 0, 'Sun', 'Kemarau', !draft.rain),
        chip('rain', 1, 'CloudRain', 'Hujan', draft.rain),
      ) +
      (draft.rain ? '<p class="desc">Jalur licin. Bawa jas hujan.</p>' : '') +
      '</div><div class="planRoutes">' +
      label('Pilih rute') +
      routes
        .map(
          (a, j) =>
            `<button class="route${on(j == draft.route)}" style="--index:${j}" data-a="route:${j}"><i class="grade grade${j}">${ic(j === 0 ? 'Trees' : j === 1 ? 'CloudFog' : 'MountainSnow', 23)}</i><span>${a.name}<small>${a.note}</small></span><em>${a.grade}</em>${ic(draft.route == j ? 'CircleCheck' : 'CircleDot', 18)}</button>`,
        )
        .join('') +
      '</div></div>' +
      '<div class="mobileProfile">' +
      label('Profil ketinggian · mdpl') +
      profile() +
      '</div>',
    btn('char', 'Pilih Karakter', '', 'main', ic('ArrowRight')),
    'close',
    '01 / 03   ·   TARGET PUNCAK 05.45',
    true,
  )
}
function selectChar() {
  show(
    'char',
    'Pilih karakter',
    '<div class="gridchars">' +
      characters
        .map(
          ([n, a, b, i], j) =>
            `<button class="char${on(j === draft.char)}" data-a="pick:${j}" style="--coat:#${coats[j].toString(16).padStart(6, '0')}"><div class="portrait"><img src="${world.portrait(j)}" alt="Potret ${n}"><i>${ic('Check', 16)}</i></div><strong>${n}</strong><b>${ic(i, 16)} ${a}</b><small>${b}</small></button>`,
        )
        .join('') +
      '</div>',
    btn('pack', 'Siapkan Ransel', 'Backpack', 'main', ic('ArrowRight')),
    'choices',
    '02 / 03   ·   ' + routes[draft.route].name,
    true,
  )
}
const gearGuide = {
  tent: 'Dirikan di camp untuk beristirahat. Bawa juga kantong tidur.',
  bag: 'Diperlukan untuk tidur di dalam tenda dan memulihkan stamina.',
  mat: 'Tidur di atas matras memulihkan lebih banyak suhu tubuh.',
  coat: 'Mengurangi kehilangan panas tubuh saat mendaki.',
  lamp: 'Menerangi jalur. Matikan saat sosok putih mendekat.',
  water: 'Tiga porsi minum. Satu porsi juga bisa dipakai memasak mi.',
  noodle: 'Bisa dimakan langsung atau dimasak dengan air di camp.',
  coffee: 'Memulihkan suhu tubuh dan stamina.',
  snack: 'Mengisi perut dan memulihkan stamina. Bisa dibagi dengan kucing.',
  power: 'Mengisi daya headlamp hingga 85 poin.',
  trash: 'Untuk membawa sampahmu turun dari gunung.',
  raincoat: 'Menahan dingin saat hujan dan mengurangi dampak badai.',
  extra: 'Menambah dua porsi air minum ke dalam ransel.',
  battery: 'Mengisi daya headlamp hingga 65 poin.',
}
function supplyRow(k, name, action, detail) {
  return `<div class="line gearRow">${itemArt(k)}<div class="grow"><b>${name}</b><small>${detail}</small></div>${action}</div>`
}
function suggestedKit() {
  const selected = Object.fromEntries(Object.entries(items).map(([key, def]) => [key, def[2]]))
  selected.raincoat = draft.rain ? 1 : 0
  selected.extra = draft.route === 2 ? 1 : 0
  return selected
}
function gearHandbook() {
  const sections = [
    ['Tempat beristirahat', ['tent', 'bag', 'mat']],
    ['Perlindungan di jalur', ['coat', 'raincoat', 'trash']],
    ['Lampu dan daya', ['lamp', 'power', 'battery']],
    ['Makanan dan minuman', ['water', 'extra', 'noodle', 'coffee', 'snack']],
  ]
  const list = sections
    .map(
      ([title, keys]) =>
        label(title) +
        '<div class="gearBook">' +
        keys
          .map((k) =>
            supplyRow(
              k,
              items[k][0],
              '<span class="gearWeight">' + kg(items[k][1] * (items[k][2] || 1)) + '</span>',
              gearGuide[k],
            ),
          )
          .join('') +
        '</div>',
    )
    .join('')
  if (panel === 'pack') packScroll = $('.content').scrollTop
  show(
    'gearBook',
    'Panduan barang',
    list,
    btn('pack', 'Kembali ke Ransel', 'Backpack', 'main'),
    'pack',
    'BEKAL DAN PERALATAN',
    true,
  )
}
let packScroll = 0
function gearHint() {
  return draft.rain && !draft.inv.raincoat
    ? 'Hujan di jalur. Bawa jas hujan agar tetap hangat.'
    : !draft.inv.lamp
      ? 'Tanpa headlamp, jalur malam lebih sulit terlihat.'
      : !!draft.inv.bag !== !!draft.inv.tent
        ? 'Tidur di camp membutuhkan tenda dan kantong tidur.'
        : !draft.inv.water
          ? 'Air minum juga dibutuhkan untuk memasak di camp.'
          : draft.route === 2 && !draft.inv.extra
            ? 'Jalur Wates panjang. Pertimbangkan dua porsi air tambahan.'
            : 'Ketuk barang untuk memilihnya. Buka Panduan untuk melihat kegunaannya.'
}
function prepare(highlight = '') {
  let inv = draft.inv
  // Target informatif saja. Aturan beban, inventaris, dan keberangkatan tetap sama.
  const load = weight(inv),
    targetKg = 8
  const capacity = `<div class="loadScale ${load > targetKg ? 'overweight' : ''}"><div>${ic('Backpack', 18)}<strong>${kg(load)}</strong> / target ${targetKg} kg <span>${characters[draft.char][0]} · ${mode(draft)} · ${season(draft)}</span></div><div class="loadGauge" role="meter" aria-label="Berat ransel" aria-valuenow="${load.toFixed(2)}" aria-valuemin="0" aria-valuemax="${Math.max(targetKg, load)}" aria-valuetext="${kg(load)} dari target ${targetKg} kg"><i style="width:${Math.min(100, (100 * load) / targetKg)}%"></i></div></div>`
  const purpose = (k) =>
    ({
      tent: 'Wajib untuk tidur',
      bag: 'Wajib untuk tidur',
      water: 'Wajib untuk masak',
      noodle: 'Wajib untuk masak',
      lamp: 'Disarankan',
      raincoat: draft.rain ? 'Disarankan' : 'Opsional',
      extra: draft.route === 2 ? 'Disarankan' : 'Opsional',
    })[k] || 'Opsional'
  const feedback = items[highlight]
    ? `${inv[highlight] ? 'Dibawa' : 'Dilepas'} · ${items[highlight][0]}. ${gearGuide[highlight]}`
    : highlight === 'auto'
      ? 'Rekomendasi diterapkan sesuai rute dan cuaca. Kamu masih bisa mengubahnya.'
      : gearHint()
  const tools = `<div class="kitTools">${capacity}${btn('gearBook', 'Panduan', 'BookOpen', 'guideBtn')}${btn('kit', 'Isi otomatis', 'Sparkles', 'suggest')}</div>`
  show(
    'pack',
    'Siapkan ransel',
    tools +
      '<div class="pack">' +
      Object.entries(items)
        .filter(([k, v]) => v[2])
        .map(
          ([k, [a, w, n, d]]) =>
            `<button data-a="gear:${k}" title="${gearGuide[k]}" class="item${on(inv[k])}" aria-label="${a}, ${kg(w * n)}, ${purpose(k)}. ${gearGuide[k]}">${itemArt(k)}<span class="gearCopy"><b>${k === 'water' ? 'Air 1,5 liter' : a + (n === 2 ? ' × 2' : '')}</b><small>${kg(w * n)}<span class="gearRule"> · ${purpose(k)}</span></small><small class="gearUse">${d}</small></span><i>${inv[k] ? ic('Check', 14) : ''}</i></button>`,
        )
        .join('') +
      '</div>' +
      (save ? '<p class="warn">Berangkat akan menggantikan pendakian yang tersimpan.</p>' : ''),
    '<div class="gearHint" aria-live="polite">' +
      ic('Info', 17) +
      '<span>' +
      feedback +
      '</span></div>' +
      btn('go', 'Berangkat', 'Footprints', 'main', ic('ArrowRight')),
    'char',
    '03 / 03   ·   ' + routes[draft.route].name,
    true,
  )
  const info = $('.gearHint span')
  for (const el of document.querySelectorAll('.pack .item')) {
    const key = el.dataset.a.split(':')[1]
    const preview = () => (info.textContent = purpose(key) + ' · ' + gearGuide[key])
    el.onfocus = preview
    el.onblur = () => (info.textContent = feedback)
    el.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') preview()
    }
    el.onpointerleave = () => (info.textContent = feedback)
  }
}
function achievements() {
  return (
    badges
      .map(([i, a, b], j) => line(a, ic(stats.badges.includes(j) ? 'CircleCheck' : 'Lock', 17), b, i))
      .join('') +
    label('Akhir cerita · ' + stats.ends.length + ' / 3') +
    conclusions
      .map(([a], j) =>
        line(
          stats.ends.includes(j) ? a : 'Belum ditemukan',
          ['Baik', 'Buruk', 'Rahasia'][j],
          '',
          stats.ends.includes(j) ? 'BookOpen' : 'Lock',
        ),
      )
      .join('') +
    label('Waktu terbaik tiap rute') +
    routes
      .map((a, j) => line(a.name, stats.best[j] ? duration(stats.best[j]) : '—', '', 'Timer'))
      .join('')
  )
}
let pendingImport = null
function exportRun() {
  try {
    const raw = snapshot(save, stats, collection, draft.name)
    const blob = new Blob([raw], { type: 'application/json' })
    if (blob.size > maxBytes) throw new Error('size')
    const href = URL.createObjectURL(blob),
      link = document.createElement('a')
    link.href = href
    link.download = 'Pendaki-Prau-' + new Date().toISOString().slice(0, 10) + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(href), 30000)
  } catch {
    note('Cadangan tidak bisa dibuat. Periksa ruang penyimpanan.', 'Info')
  }
}
async function readBackup(file) {
  pendingImport = null
  if (!file) return
  try {
    if (file.size > maxBytes) throw new Error('size')
    const data = parseBackup(await file.text(), items)
    if (panel !== 'settings' || screen !== 'menu') return
    pendingImport = data
    const run = data.save?.current
    show(
      'import',
      'Pulihkan progres?',
      line('Pendaki', esc(run?.name || data.name || 'Pendaki')) +
        line('Lokasi', run ? routes[run.route].name + ' · ' + names[run.cp] : 'Tanpa pendakian aktif') +
        line('Koleksi', data.album.length + ' foto · ' + data.stats.badges.length + ' pencapaian') +
        '<p class="warn">Simpanan, album, dan rekor di peramban ini akan diganti. Unduh cadangan lama dahulu jika ingin menyimpannya.</p>' +
        btn('exportRun', 'Unduh progres saat ini', 'Download'),
      pair(btn('settings', 'Batal'), btn('restoreRun', 'Pulihkan', 'RotateCw', 'main')),
      'settings',
      'CADANGAN PROGRES',
    )
  } catch {
    note('Berkas tidak cocok. Pilih cadangan JSON dari Pendaki Terakhir.', 'Info')
  }
}
function settings() {
  pendingImport = null
  const toggle = (a, b, sub = '') =>
    line(
      b,
      `<button aria-label="${b}" class="switch${on(opts[a])}" data-a="toggle:${a}" role="switch" aria-checked="${opts[a]}"><i></i></button>`,
      sub,
    )
  show(
    'settings',
    'Pengaturan',
    label('Kualitas grafis') +
      '<div class="pair">' +
      ['Rendah', 'Sedang', 'Tinggi']
        .map((v, i) => btn('quality:' + i, v, '', on(i === opts.quality)))
        .join('') +
      '</div>' +
      '<p class="desc">Kualitas otomatis turun saat gambar tersendat.</p>' +
      line(
        'Sensitivitas kamera',
        '<input aria-label="Sensitivitas kamera" type="range" id="sens" min=".35" max="2" step=".05" value="' +
          opts.sens +
          '">',
      ) +
      toggle('sound', 'Suara') +
      toggle('bob', 'Ayunan kamera') +
      toggle(
        'soft',
        'Kurangi efek horor',
        'Suara dan getaran lebih lembut. Hantu bergerak lebih pelan.',
      ) +
      (screen === 'menu'
        ? label('Cadangan progres') +
          '<p class="desc">Pindahkan perjalanan, foto, dan pencapaian antarperangkat.</p>' +
          pair(btn('exportRun', 'Ekspor', 'Download'), btn('importRun', 'Impor', 'Archive')) +
          '<input type="file" accept=".json,application/json" hidden id="restoreFile">' +
          btn('reset', 'Reset progres', 'Trash2', 'danger')
        : ''),
    btn('close', 'Selesai', '', 'main'),
  )
  if ($('#restoreFile'))
    $('#restoreFile').onchange = (e) => {
      const file = e.target.files[0]
      e.target.value = ''
      readBackup(file)
    }
  $('#sens').oninput = (e) => {
    opts.sens = +e.target.value
    write('opts', opts)
  }
}
function pause() {
  if (screen !== 'play') return
  show(
    'pause',
    'Pendakian dijeda',
    '<p class="pauseUser">' +
      esc(g.name) +
      ' · ' +
      routes[g.route].name +
      ' · ' +
      minute(g.minute) +
      '</p><div class="stack">' +
      btn('resume', 'Lanjut', 'Play', 'main') +
      pair(btn('map', 'Peta', 'Map'), btn('journal', 'Jurnal', 'BookOpen')) +
      pair(btn('help', 'Kontrol', 'CircleHelp'), btn('settings', 'Pengaturan', 'Settings')) +
      (touchScreen
        ? btn(
            'full',
            document.fullscreenElement ? 'Keluar layar penuh' : 'Layar penuh',
            document.fullscreenElement ? 'Minimize' : 'Maximize',
            'wideOption',
          )
        : '') +
      (!g.crossing
        ? btn('center', 'Kembali ke Jalur', 'LocateFixed')
        : !g.crossing.rope
          ? btn('bridgeRope', 'Ulangi dengan tali · 5 menit', 'Shield')
          : '') +
      btn('retry', 'Ulangi dari Checkpoint', 'RotateCcw') +
      btn('home', 'Kembali ke Menu', 'House') +
      '</div>',
    '',
    'resume',
    mode(g) + ' · ' + season(g),
  )
}
const controls = [
  ['Space', 'Lompat', 'Menghabiskan 3 stamina. Tunggu hingga mendarat sebelum melompat lagi.'],
  [
    'Ctrl',
    'Kunci atau lepas kamera',
    'Gerakkan mouse untuk melihat sekeliling. Jika diblokir, seret dengan tombol kanan atau tengah. Panel dan Esc melepaskan kursor.',
  ],
  ['C', 'Ubah sudut pandang', 'Ketuk tombol mata di dekat tombol jeda.'],
  ['WASD / ← ↑ ↓ →', 'Bergerak mengikuti arah kamera', 'Geser joystick kiri untuk berjalan.'],
  ['Shift', 'Tahan untuk berlari', 'Tahan tombol Lari.'],
  [
    'Mouse',
    'Seret untuk memutar kamera. Gulir untuk memperbesar.',
    'Geser sisi kanan layar untuk memutar kamera.',
  ],
  ['E', 'Bicara, belanja, atau istirahat', 'Ketuk tombol interaksi yang muncul di dekat objek.'],
  ['F', 'Nyalakan atau matikan headlamp', 'Ketuk ikon senter.'],
  [
    'R',
    'Ikuti jalur otomatis. Tekan lagi untuk berhenti atau melanjutkan.',
    'Ketuk ikon jejak kaki untuk jalan otomatis.',
  ],
  ['B / M / J', 'Ransel, peta, dan jurnal', 'Ketuk ransel atau buka menu jeda untuk peta dan jurnal.'],
  [
    'V',
    'Foto bebas',
    'Ketuk kamera di bawah jeda. Seret layar, atur perbesaran, lalu tekan P atau ketuk tombol rana. Unduh foto dari Album.',
  ],
  ['P', 'Potret objek terdekat', 'Ketuk ikon kamera saat muncul.'],
  ['Esc', 'Jeda atau tutup panel', 'Ketuk ikon jeda di sudut kanan atas.'],
]
function help() {
  show(
    'help',
    'Panduan pendakian',
    label('Sebelum pukul 05.45') +
      '<p>Lapor di meja registrasi, lewati gerbang, lalu ikuti jalur tanah sampai puncak. Waktu berhenti selama panel terbuka.</p>' +
      (g.horror
        ? '<p class="warn">Saat sosok putih muncul, matikan headlamp dan diam selama 3 detik. Cahaya dan langkah lari membuatnya mendekat.</p>'
        : '') +
      label('Kontrol') +
      controls.map(([k, a, b]) => line(a, '<kbd>' + k + '</kbd>', b)).join('') +
      label('Kondisi pendaki') +
      meters
        .map(([k, n, i, c]) => line(n, '<b style="color:' + c + '">' + Math.round(g[k]) + '</b>', '', i))
        .join(''),
    btn('resume', 'Lanjut', '', 'main'),
    'close',
  )
}
let bagTab = 'supply'
function bagPanel(tab = bagTab) {
  const changed = tab !== bagTab
  bagTab = tab
  const stock = Object.entries(g.inv).filter(([, n]) => n > 0)
  const supplies = stock.filter(([k]) => !!effects[k])
  const equipment = stock.filter(([k]) => !effects[k])
  const useTab = tab === 'supply'
  const rows = (useTab ? supplies : equipment)
    .map(([k, n]) => {
      let [name, w, , detail] = items[k]
      return supplyRow(
        k,
        name + ' × ' + n,
        useTab ? btn('use:' + k, 'Pakai', '', 'miniBtn') : '',
        kg(w * n) + ' · ' + detail,
      )
    })
    .join('')
  const tabs = pair(
    btn('bagTab:supply', 'Konsumsi & logistik · ' + supplies.length, 'Apple', 'tab' + on(useTab)),
    btn('bagTab:gear', 'Peralatan · ' + equipment.length, 'Backpack', 'tab' + on(!useTab)),
  )
  show(
    'inventory',
    'Ransel',
    '<div class="bagTop"><div class="bagLoad">' +
      ic('Backpack', 17) +
      kg(weight(g.inv)) +
      '<span>' +
      money(g.cash) +
      '</span></div>' +
      '<div class="allmeters">' +
      meters
        .map(
          ([k, n, i, c]) =>
            '<span title="' +
            n +
            '" style="color:' +
            c +
            '">' +
            ic(i, 15) +
            '<em>' +
            n +
            '</em>' +
            Math.round(g[k]) +
            '</span>',
        )
        .join('') +
      '</div>' +
      tabs +
      '</div>' +
      '<div class="bagRows">' +
      (rows ||
        '<p>' +
          (useTab
            ? 'Perbekalan habis. Mampir ke warung di Pos 2 atau Pos 3.'
            : 'Belum ada peralatan yang dibawa.') +
          '</p>') +
      '</div>',
    btn('resume', 'Kembali ke Jalur', '', 'main'),
    'resume',
    esc(g.name),
    true,
  )
  if (changed) $('.content').scrollTop = 0
}

// Skala mendatar membagi ruang per etape agar label di dekat puncak tetap terbaca.
function horizontalMap() {
  const X = (s) => {
      const i = clamp(tr.stops.findIndex((n) => s <= n) - 1, 0, 4)
      return 53 + 118 * (i + clamp((s - tr.stops[i]) / (tr.stops[i + 1] - tr.stops[i])))
    },
    Y = (s) => 116 - (46 * s) / tr.end + clamp(tr.x(s) * 1.45, -17, 17)
  let curve = ''
  for (let i = 0; i <= tr.end; i += 2) curve += X(i).toFixed(1) + ',' + Y(i).toFixed(1) + ' '
  const stops = tr.stops
    .map((s, i) => {
      let x = X(s),
        y = Y(s),
        ty = i % 2 ? 26 : 150,
        color = i <= g.cp ? '#ffc763' : '#bcced7'
      return `<path d="M${x} ${y}V${i % 2 ? 52 : 130}" stroke="#94b6bf" stroke-dasharray="2 3" opacity=".58"/>
    <circle cx="${x}" cy="${y}" r="6" stroke="${color}" fill="${i <= g.cp ? color : '#122132'}" stroke-width="2"/>
    <text x="${x}" y="${ty}" fill="${color}" font-weight="800" font-size="14">${names[i]}</text>
    <text x="${x}" y="${ty + 16}" fill="#afc6d6" font-size="11">${altTxt(alt[i])} mdpl</text>`
    })
    .join('')
  let terrain = Array.from(
    { length: 16 },
    (_, i) =>
      `<path d="M-15 ${26 + i * 14}q70 -43 140 -18t150 -3t160 -15t130 -25t160 -10" fill="none" stroke="#83c8c9" stroke-width=".9" opacity=".09"/>`,
  ).join('')
  const forks = tr.forks
    .map((s, i) => {
      const x1 = X(s),
        x2 = X(s + tr.spans[i])
      return `<path d="M${x1} ${Y(s)} Q${(x1 + x2) / 2} ${Y(s) + 27 * (g.paths[i] === 1 ? -1 : 1)} ${x2} ${Y(s + tr.spans[i])}" fill="none" stroke="#7fa1ad" stroke-dasharray="4 3" stroke-width="1.7"/>`
    })
    .join('')
  const peers = party.peers
    .map((p) => `<circle cx="${X(p.s)}" cy="${Y(p.s)}" r="5" fill="#a5eb92" stroke="#15252d"/>`)
    .join('')
  return `<svg class="mapLandscape" viewBox="0 0 696 182" role="img" aria-label="Posisi dan jalur pendakian" text-anchor="middle">${terrain}
  <defs><clipPath id="coveredRoute"><rect width="${X(g.s)}" height="182"/></clipPath></defs>${forks}
  <polyline fill="none" points="${curve}" stroke="#b1cbd4" stroke-dasharray="5 4" stroke-width="2.3"/>
  <polyline fill="none" points="${curve}" stroke="#ffbd4e" stroke-width="3" clip-path="url(#coveredRoute)"/>${stops}${peers}
  <circle class="radar" cx="${X(g.s)}" cy="${Y(g.s)}" r="8"/><circle cx="${X(g.s)}" cy="${Y(g.s)}" r="12" fill="#4ff2fc42" stroke="#a6ffff"/><circle cx="${X(g.s)}" cy="${Y(g.s)}" r="5" fill="#79faff" stroke="#091623" stroke-width="2"/>
 </svg>`
}
function mapPanel() {
  let X = (s) => 46 + tr.x(s) * 1.94,
    Y = (s) => 364 - (322 * s) / tr.end,
    path = ''
  for (let s = 0; s <= tr.end; s += 2) path += X(s) + ',' + Y(s) + ' '
  let svg =
    `<svg width="100%" viewBox="0 0 344 396" class="map" role="img" aria-label="Posisi dan jalur pendakian"><defs><clipPath id="walkedUp"><rect x="0" y="${Y(g.s)}" width="344" height="396"/></clipPath></defs><polyline fill="none" points="${path}" stroke="#b8c9d8" stroke-dasharray="4 3" stroke-width="2"/><polyline fill="none" points="${path}" stroke="#FBBF24" stroke-width="3" clip-path="url(#walkedUp)"/>` +
    tr.forks
      .map((at, i) => {
        let lane = (k) =>
          Array.from({ length: 17 }, (_, j) => {
            let s = at + (tr.spans[i] * j) / 16
            return 46 + (tr.axis(s) + k * tr.gap(s)) * 1.94 + ',' + Y(s)
          }).join(' ')
        return [-1, 1]
          .map(
            (k) =>
              '<polyline fill="none" points="' +
              lane(k) +
              '" stroke="' +
              (g.paths[i] === k ? '#65e6f7' : '#c2cfda') +
              '" stroke-opacity="' +
              (g.paths[i] === k ? '1' : '.52') +
              '" stroke-width="1.65"/>',
          )
          .join('')
      })
      .join('') +
    party.peers
      .map(
        (p) =>
          '<circle cx="' +
          (46 + 1.94 * (tr.axis(p.s) + p.off)) +
          '" cy="' +
          Y(p.s) +
          '" r="4" fill="#98ff94"/>',
      )
      .join('') +
    tr.stops
      .map(
        (s, i) =>
          `<path d="M${X(s)} ${Y(s)} H193" stroke="#59717c" stroke-dasharray="3 4"/><circle cx="${X(s)}" cy="${Y(s)}" r="6" fill="${i <= g.cp ? '#ffc465' : '#203b46'}" stroke="#ffcc7c"/><text x="204" y="${Y(s) - 2}" fill="#fff">${names[i]} · ${altTxt(alt[i])}</text><text x="204" y="${Y(s) + 12}" font-size="10" fill="#ffbf65">${['Registrasi', 'Api unggun', 'Warung & kucing', 'Warung terakhir', 'Istirahat', 'Lautan awan'][i]}</text>`,
      )
      .join('') +
    `<circle class="radar" cx="${X(g.s) + g.off}" cy="${Y(g.s)}" r="8"/><circle cx="${X(g.s) + g.off}" cy="${Y(g.s)}" r="10" fill="#66f0ff63" stroke="white"/><circle cx="${X(g.s) + g.off}" cy="${Y(g.s)}" r="4" fill="#8fffff"/></svg>`
  show(
    'map',
    routes[g.route].name,
    svg +
      horizontalMap() +
      '<div class="mapInfo">' +
      label('Terakhir dilewati') +
      '<strong>' +
      names[g.cp] +
      '</strong><p>' +
      target()[0] +
      ' · ' +
      Math.round(tr.dist(g.s, target()[1])) +
      ' m</p><div class="summary"><span>● &nbsp; Posisi kamu</span>' +
      (party.peers.length ? '<span style="color:#98ff94">● Regu</span>' : '') +
      altTxt(tr.elev(g.s)) +
      ' mdpl</div></div>',
    btn('resume', 'Tutup Peta', '', 'main'),
    'close',
    'PETA JALUR  ·  ' + Math.round((100 * g.s) / tr.end) + '%',
  )
}
function journal() {
  show(
    'journal',
    'Jurnal ' + esc(g.name),
    (g.story
      ? label('Misteri Gunung Prau') +
        evidence() +
        '<p class="desc">' +
        (g.rescued
          ? 'Nisa sudah ditemukan.'
          : 'Pesan terakhir Nisa, “Aku selalu menandai jalan pulang dengan dua simpul biru.”') +
        '</p>'
      : '') +
      label('Catatan perjalanan') +
      g.notes.map(([ts, text]) => line(esc(text), esc(ts))).join('') +
      label('Foto · ' + Object.keys(g.photos).length + ' / 5') +
      '<div class="gallery">' +
      photos
        .map(
          (p, i) =>
            '<div>' +
            (g.photos[i] ? '<img alt="' + p + '" src="' + g.photos[i] + '">' : ic('Camera', 24)) +
            '<span>' +
            p +
            '</span></div>',
        )
        .join('') +
      '</div>' +
      btn('album', 'Album perjalanan', 'Images', 'cat') +
      label('Pencapaian') +
      achievements(),
    '',
    'close',
    routes[g.route].name,
    true,
  )
}
// Semua panel melalui show(). Mode kamera dimatikan di sana, termasuk jika izin masih diproses.
const input = new TrailControls({
  canvas,
  enabled: () => screen === 'play' && !panel && !!g && !g.crossing && !g.inside,
  player: () => g,
  trail: () => tr,
  world: () => world,
  sensitivity: () => opts.sens,
  feedback: note,
  changed: () => {
    if (screen === 'play' && $('#hud')) drawHUD()
  },
})
const keys = new Set()
let joy = { x: 0, y: 0 },
  sprint = false,
  auto = false,
  stickId = null,
  camDrag = null,
  prevHud = '',
  sinceSave = 0,
  tipTime = 0,
  bannerTime = 0,
  lastPrompt = '',
  prevStep = 0
function clearKeys() {
  leanTouch = 0
  keys.clear()
  sprint = false
  stickId = null
  camDrag = null
  joy.x = joy.y = 0
  let k = $('#stick i')
  if (k) k.style.transform = ''
}
function record(txt) {
  g.notes.push([minute(g.minute), txt])
}
function award(id) {
  if (!stats.badges.includes(id)) {
    stats.badges.push(id)
    g.earned.push(id)
    saveStats()
    record('Pencapaian · ' + badges[id][1])
    beep('award')
  }
}
// Simpan dua keadaan terpisah agar Lanjut dan Ulangi dari Checkpoint tetap berbeda.
function persist(cp = false) {
  if (screen !== 'play' || !g || g.cp === 5) return
  const state = JSON.parse(JSON.stringify(g))
  if (cp || !save) save = { base: state, current: state, cp: g.cp }
  else save.current = state
  write('save', save)
  sinceSave = 0
}
function start(fresh) {
  input.resetMotion()
  clearKeys()
  auto = false
  endTime = 0
  if (fresh) {
    let inv = { ...draft.inv }
    inv.water += inv.extra * 2
    delete inv.extra
    g = {
      ...draft,
      inv,
      name: draft.name.trim() || characters[draft.char][0],
      s: 0,
      off: 0,
      face: 0,
      minute: 0,
      sec: 0,
      cp: 0,
      reported: false,
      gate: false,
      light: !!inv.lamp,
      moving: 0,
      cash: 50000,
      hp: 100,
      sta: draft.char === 2 ? 132 : 100,
      food: 100,
      heat: 100,
      water: 100,
      bat: 100,
      calm: 100,
      hurt: 0,
      shake: 0,
      seen: [],
      haunt: null,
      photos: {},
      albumSynced: true,
      notes: [],
      earned: [],
      helped: false,
      fed: false,
      rested: false,
      tired: false,
    }
    record('Tiba di basecamp dan bersiap mendaki.')
  } else g = JSON.parse(JSON.stringify(save.current))
  screen = 'play'
  panel = ''
  ov.innerHTML = ''
  g.moving = 0
  g.bob = opts.bob
  g.soft = opts.soft
  tr = new Trail(g.route)
  migrate()
  party.start()
  window.speechSynthesis?.getVoices()
  if (fresh && g.story) record('Nisa belum kembali. Cari tanda dua simpul biru.')
  world.reset(tr, g.char)
  world.still = false
  world.turn = tr.yaw(g.s)
  world.face = g.face
  if (fresh) persist(true)
  sinceSave = 0
  tipTime = fresh ? 18 : 0
  bannerTime = 0
  prevStep = 0
  hud()
  world.render(g, t, 0)
  startAudio()
  if (g.crossing) pause()
  if (g.finale === 1) showLost()
}
function restartCheckpoint(evac = false) {
  input.resetMotion()
  let elapsed = g.sec,
    minuteAt = g.minute,
    earned = g.earned
  g = JSON.parse(JSON.stringify(save.base))
  migrate()
  g.earned = earned
  g.sec = max(g.sec, elapsed)
  if (evac) {
    g.hp = 90
    g.water = max(g.water, 65)
    g.food = max(g.food, 65)
    g.heat = 86
    g.calm = 90
    g.bat = max(g.bat, 49)
    g.minute = minuteAt + 12
    record('Dievakuasi ke ' + names[g.cp] + '.')
  }
  world.turn = tr.yaw(g.s)
  world.pitch = 0
  world.face = g.face
  auto = false
  tipTime = bannerTime = 0
  g.haunt = null
  persist(evac)
  closePanel()
  hud()
  banner(names[g.cp], altTxt(tr.elev(g.s)) + ' mdpl')
}
function target() {
  if (g.crossing) return ['Seberangi jembatan', tr.bridge + 11, 0]
  if (bridgeAhead()) return ['Jembatan angin', tr.bridge - 11, 0]
  if (g.inside) return ['Di dalam tenda', g.s, 0]
  const step = nextStory()
  if (step && step[0] < tr.stops[g.cp + 1]) return [step[2], step[0], 0]
  if (!g.reported) return ['Lapor ke penjaga', 4, -2.4]
  if (!g.gate) return ['Lewati gerbang', 12, 0]
  return [
    [
      'Capai Pos 1',
      'Temukan warung Pos 2',
      'Capai warung Pos 3',
      'Capai area camp',
      g.minute < 375 ? 'Puncak sebelum 05.45' : 'Capai Puncak Prau',
    ][g.cp],
    tr.stops[g.cp + 1],
    0,
  ]
}
function nearby() {
  if (g.crossing) return ''
  if (bridgeAhead() && abs(g.s - (tr.bridge - 11)) < 0.5) return 'bridge'
  if (g.inside) return 'camp'
  const step = nextStory()
  if (step && abs(g.s - step[0]) < 0.55) return 'mission'
  if (g.haunt) return ''
  let s = g.s
  if (!g.reported && s >= 1 && s < 8.5) return 'guard'
  if (s < 7) return s > 1 && !g.reported ? 'guard' : ''
  if (abs(s - tr.friend) < 4.5) return 'friend'
  for (let i = 1; i <= 4; i++)
    if (abs(s - tr.stops[i]) < 5.4) return ['', 'hiker', 'shop2', 'shop3', 'camp'][i]
  return ''
}
function photoId() {
  let dest = [tr.stops[2], tr.flower, tr.stops[3], tr.stops[2], tr.end]
  return dest.findIndex((s, i) => (i === 4 ? screen === 'end' : abs(g.s - s) < 5.5) && !g.photos[i])
}
function capture() {
  let id = photoId()
  if (id < 0 || g.haunt) return note('Dekati objek bertanda kamera.', 'Camera')
  world.render(g, t, 0, false, endTime)
  g.photos[id] = world.photo(id)
  remember(g.photos[id], photos[id])
  beep('photo')
  record('Foto · ' + photos[id])
  if (Object.keys(g.photos).length === 5) award(5)
  note(
    id === 1 ? 'Edelweis diabadikan. Biarkan tumbuh, jangan dipetik.' : 'Foto tersimpan · ' + photos[id],
    'Camera',
  )
  if (screen === 'play') {
    persist()
    drawHUD()
  } else {
    let b = $('[data-a="photo"]')
    if (b) b.remove()
  }
}
function hud() {
  const tool = (a, i, k, n) => btn(a, '', i, 'tool', `<kbd>${k}</kbd><small>${n}</small>`)
  ui.innerHTML = `<div id="hud"><div class="viewTools">${ib('map', 'Map', 'Buka peta', 'mapTouch')}${ib('camera', 'Eye', 'Ubah kamera (C)')}${ib('finder', 'Camera', 'Foto bebas (V)')}${party.active ? btn('party', '<b id="mates">Regu</b>', 'Radio', 'team') : ''}</div><div class="quest glass"><div>${ic('Flag', 16)}<b id="objective"></b></div><small id="distance"></small></div>
 <div id="compass"><b id="north"></b><div class="ticks"></div><i id="dir">▲</i></div>
 <div class="meta glass"><div>${ic('Clock', 15)} <b id="clock"></b><span id="air"></span></div><small>${routes[g.route].name} · <b id="height"></b> mdpl</small></div>
 ${ib('pause', 'Pause', 'Jeda', 'pause')}<div class="vitals glass" id="meterBox">${meters.map(([k, n, i, c]) => `<div title="${n}" style="--c:${c}">${ic(i, 17)}<div><i id="v${k}"></i></div><b id="n${k}"></b></div>`).join('')}</div>
 <div class="lowprofile">${profile(true)}</div>
 <span id="aimDot" aria-hidden="true"></span>
 <div id="tools">${tool('jump', 'ArrowUpFromLine', 'Space', 'Lompat')}${tool('lock', 'Scan', 'Ctrl', 'Kamera')}${tool('auto', 'Footprints', 'R', 'Otomatis')}${tool('light', 'Flashlight', 'F', 'Lampu')}${tool('inventory', 'Backpack', 'B', 'Ransel')}${tool('map', 'Map', 'M', 'Peta')}${tool('journal', 'BookOpen', 'J', 'Jurnal')}</div>
 <div id="crossing"><button data-lean="-1" aria-label="Condong kiri">${ic('ArrowLeft', 26)}<kbd>A</kbd></button>
 <div class="beamHUD"><span id="windDir"></span><div class="balanceBar"><i id="tilt"></i></div><strong id="windMessage"></strong><div class="travelBar"><i id="traversed"></i></div></div>
 <button data-lean="1" aria-label="Condong kanan">${ic('ArrowRight', 26)}<kbd>D</kbd></button></div>
 <div id="prompts"></div><div id="tips"></div><div id="banner"></div><div id="danger"></div>
 <div class="touch" id="stick"><div class="padTrim">${Array(4).fill(ic('ChevronRight', 16)).join('')}</div><i></i></div><button class="touch" id="run">${ic('Zap', 24)}Lari</button></div>`
  prevHud = ''
  lastPrompt = ''
  bindTouch()
  bindBalance()
  drawHUD()
}
function drawHUD() {
  if (screen !== 'play') return
  drawBalance()
  $('#hud').classList.toggle('freeLook', input.isCameraLocked)
  const jumpButton = $('[data-a="jump"]')
  jumpButton.classList.toggle('lit', !input.motion.grounded)
  jumpButton.classList.toggle('weary', g.sta < 3)
  jumpButton.disabled = !input.motion.grounded
  jumpButton.title = g.sta < 3 ? 'Stamina kurang. Berhenti sebentar.' : 'Lompat · 3 stamina'
  $('[data-a="lock"]').classList.toggle('lit', input.isCameraLocked)
  $('[data-a="lock"]').setAttribute('aria-pressed', String(input.isCameraLocked))
  $('#hud').classList.toggle('inTent', !!g.inside)
  $('[data-a="camera"]').classList.toggle('lit', g.first)
  let [txt, tar, dx] = target(),
    s = g.s,
    ds = clamp(tar - s, -9, 9),
    d = tr.dist(s, tar),
    angle = atan2(tr.x(s + ds) + dx - tr.x(s) - g.off, ds) - world.turn
  angle = atan2(sin(angle), cos(angle))
  let dir =
    abs(angle) < 0.73 ? 'di depan' : abs(angle) > 2.39 ? 'di belakang' : angle > 0 ? 'kanan' : 'kiri'
  let deg = Math.round((world.turn * 180) / PI),
    temp = Math.round(
      12 -
        (tr.elev(s) - 1983) * 0.009 -
        (g.route === 2 ? 3 : 0) -
        (g.rain ? 2 : 0) +
        2 * smooth(272, 378, g.minute) -
        sin(g.sec * 0.1),
    )
  let near = nearby(),
    pid = photoId()
  const text = (sel, x) => {
    let el = $(sel)
    if (el.textContent !== String(x)) el.textContent = x
  }
  text('#objective', txt)
  text('#distance', !g.reported && near === 'guard' ? 'Meja registrasi · Bicara' : d + ' m · ' + dir)
  text('#clock', minute(g.minute))
  text(
    '#air',
    temp +
      '°C · ' +
      (g.gust > 0 || (g.story && !g.safe && abs(g.s - tr.hut) < 13)
        ? 'Badai'
        : g.rain
          ? 'Hujan'
          : g.route === 1
            ? 'Kabut'
            : 'Cerah'),
  )
  text('#height', altTxt(tr.elev(s)))
  text(
    '#north',
    ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'][((Math.round(deg / 45) % 8) + 8) % 8] +
      '  ' +
      (((deg % 360) + 360) % 360) +
      '°',
  )
  $('#dir').style.transform = 'rotate(' + angle + 'rad)'
  $('#dir').style.visibility = g.horror && g.gate && d > 33 ? 'hidden' : 'visible'
  for (let [k, n] of meters) {
    let val = Math.round(g[k]),
      v = $('#v' + k)
    v.parentElement.parentElement.classList.toggle('low', g[k] < limit(k) * 0.25)
    if (v.dataset.v != val) {
      v.dataset.v = val
      v.style.width = (val / (k === 'sta' && g.char === 2 ? 132 : 100)) * 100 + '%'
      text('#n' + k, val)
    }
  }
  let j = min(4, max(0, tr.stops.findIndex((x) => x >= s) - 1)),
    u = (s - tr.stops[j]) / (tr.stops[j + 1] - tr.stops[j])
  let marker = $('#you')
  marker.style.left = 2 + 19.2 * (j + u) + '%'
  marker.style.top = ((54 - ((tr.elev(s) - 1983) * 49) / 607) * 100) / 68 + '%'
  let prompt = String(g.inside) + near + '|' + pid + '|' + !!g.haunt
  if (prompt !== lastPrompt) {
    $('#prompts').innerHTML =
      (near
        ? btn(
            'interact',
            {
              guard: 'Bicara',
              bridge: 'Seberangi',
              shop2: 'Warung Pos 2',
              shop3: 'Warung Pos 3',
              camp: g.inside ? 'Tenda' : 'Kelola Camp',
              mission: 'Periksa',
              hiker: 'Sapa pendaki',
              friend: 'Pendaki lelah',
            }[near],
            'MessageCircle',
            'context',
            '<kbd>E</kbd>',
          )
        : '') +
      (pid >= 0 && !g.haunt ? btn('photo', photos[pid], 'Camera', 'context', '<kbd>P</kbd>') : '')
    lastPrompt = prompt
  }
  let state = [auto, g.light, !!g.haunt, tipTime > 0, near].join('/')
  if (prevHud !== state) {
    prevHud = state
    $('[data-a="light"]').classList.toggle('lit', g.light)
    $('[data-a="auto"]').classList.toggle('lit', auto)
    $('[data-a="light"]').setAttribute('aria-pressed', String(g.light))
    $('[data-a="auto"]').setAttribute('aria-pressed', String(auto))
    $('#tips').innerHTML = g.haunt
      ? ''
      : auto
        ? touchScreen
          ? 'Ketuk jejak kaki untuk berhenti'
          : 'Jalan otomatis · tekan R untuk berhenti'
        : tipTime > 0 && !near
          ? '<span>WASD: Gerak • Space: Lompat • Shift: Lari • Ctrl: Kunci/Lepas Kamera</span><b>Geser joystick untuk jalan atau ketuk ikon jejak kaki.</b>'
          : ''
  }
  let h = g.haunt
  text(
    '#danger',
    h
      ? g.light
        ? 'Matikan headlamp (F) dan diam!'
        : g.moving
          ? 'Berhenti bergerak!'
          : 'Tetap diam · ' + max(1, Math.ceil(3 - h.wait)) + ' dtk'
      : '',
  )
  $('#hud').classList.toggle('haunt', !!h)
  $('#hud').style.setProperty(
    '--fear',
    g.shake > 0 ? '.4' : h ? String(0.08 + (1 - h.range / 13) * 0.19) : '0',
  )
}
function banner(a, b) {
  $('#banner').innerHTML = '<strong>' + a + '</strong><span>' + b + '</span>'
  bannerTime = 3
  $('#banner').classList.add('on')
  beep('bell')
}
function speak() {
  if (nearby() === 'bridge') return bridgePrompt()
  let n = nearby()
  if (!n) return note('Dekati penjaga, pendaki, atau warung.', 'Info')
  auto = false
  if (n === 'guard')
    show(
      'guard',
      'Pak Adi',
      (g.story
        ? '<div class="dispatch">23.17 · RADIO NISA<br>“Aku terpisah dari rombongan. Carilah dua simpul biru. Ada yang memanggil namaku dari balik pohon…”</div>'
        : '') +
        '<p>Selamat malam, ' +
        esc(g.name) +
        '. Tetap di jalur dan bawa turun semua sampahmu. Kalau kabut turun, jangan ikuti suara yang memanggil dari balik pohon.</p><p>' +
        (g.horror
          ? 'Kalau ada sosok putih setelah Pos 1, matikan headlamp dan diam selama tiga detik. Jangan lari.'
          : 'Ikuti penunjuk arah menuju puncak. Kamu bisa beristirahat di warung Pos 2 dan Pos 3.') +
        '</p>',
      btn('report', g.reported ? 'Siap, Pak' : 'Catat Nama & Buka Gerbang', 'Check', 'main'),
      'close',
      'PENJAGA BASECAMP',
    )
  else if (n === 'hiker')
    show(
      'hiker',
      'Tio',
      '<p>Anginnya makin kencang. Aku mau menghangatkan tangan sebentar. Kalau dengar suara aneh, jangan berkeliaran mencari sumbernya, ya.</p>',
      btn('resume', 'Sampai bertemu di atas!', '', 'main'),
      'close',
      'POS 1 · PENDAKI',
    )
  else if (n === 'friend')
    show(
      'friend',
      'Dita',
      g.helped
        ? '<p>Terima kasih, tenagaku sudah kembali. Hati-hati di tanjakan berikutnya!</p>'
        : '<p>Bekalku jatuh di tikungan tadi. Kakiku mulai gemetar. Ada sedikit air atau camilan?</p>',
      g.helped
        ? btn('resume', 'Lanjutkan', '', 'main')
        : pair(btn('give:water', 'Beri air', 'Droplets'), btn('give:snack', 'Beri camilan', 'Apple')),
      'close',
      'PENDAKI DI JALUR',
    )
  else if (n === 'camp') campPanel()
  else if (n === 'mission') storyPanel()
  else shop(n === 'shop2' ? 2 : 3)
}
function shop(n) {
  show(
    'shop' + n,
    n === 2 ? 'Warung Bu Yani' : 'Warung Pak Jati',
    '<p>' +
      (n === 2
        ? 'Coba lihat kentang Dieng itu, baru turun dari kebun. Setelah ini ada tanjakan panjang. Kalau melihat sosok putih, matikan lampu dan diam.'
        : 'Ini warung terakhir. ' +
          (g.rain
            ? 'Hujan bikin jalur licin. Kenakan jas hujan.'
            : 'Angin di camp lebih dingin. Simpan kopi untuk nanti.')) +
      '</p>' +
      line('Sisa uang', money(g.cash), '', 'Wallet') +
      ['noodle', 'coffee', 'snack', 'water', 'battery']
        .map((k) =>
          supplyRow(
            k,
            items[k][0] + ' <em>× ' + (g.inv[k] || 0) + '</em>',
            btn('buy:' + k, money(items[k][4]), 'ShoppingBag', 'miniBtn'),
            items[k][3],
          ),
        )
        .join('') +
      (n === 2
        ? g.fed
          ? '<p>Si Belang mendengkur di samping ranselmu.</p>'
          : btn('cat', 'Beri camilan pada kucing', 'Cat', 'cat')
        : ''),
    btn('resume', 'Kembali ke Jalur', '', 'main'),
    'close',
    'POS ' + n + ' · ' + altTxt(alt[n]) + ' MDPL',
  )
}
const effects = {
  water: { water: 43 },
  noodle: { food: 58, heat: 15 },
  snack: { food: 26, sta: 18 },
  coffee: { heat: 36, sta: 24 },
  battery: { bat: 65 },
  power: { bat: 85 },
}
function limit(k) {
  return k === 'sta' && g.char === 2 ? 132 : 100
}
function use(k) {
  if (!g.inv[k]) return
  if ((k === 'battery' || k === 'power') && !g.inv.lamp)
    return note('Kamu tidak membawa headlamp.', 'Info')
  if (!Object.keys(effects[k]).some((s) => g[s] < limit(s) - 0.5))
    return note('Kondisimu masih penuh. Simpan untuk nanti.', 'Info')
  for (let [key, v] of Object.entries(effects[k])) g[key] = min(limit(key), g[key] + v)
  g.inv[k]--
  persist()
  beep('bell')
  bagPanel()
  note(items[k][0] + ' digunakan.')
}
// Satuan dt adalah detik aktif. Jam permainan dan kebutuhan tubuh berhenti di dalam panel.
function update(dt) {
  if (g.crossing) return crossFrame(dt)
  if (g.inside) {
    g.moving = 0
    g.minute += dt * 0.55
    g.sec += dt
    sinceSave += dt
    if (sinceSave > 7) persist()
    drawHUD()
    return
  }
  input.look(dt)
  let s = g.s,
    inv = g.inv,
    w = weight(inv),
    force = keys.has('ShiftLeft') || keys.has('ShiftRight') || sprint
  g.bob = opts.bob
  let dx =
    (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
    (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) +
    joy.x
  let dy =
    (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
    (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) +
    joy.y
  let drive = clamp(Math.hypot(dx, dy))
  if (drive > 0.08) auto = false
  if (g.sta < 1) g.tired = true
  if (g.sta > 28) g.tired = false
  let run = force && !g.tired,
    pace =
      (run ? 4.48 : 2.566) *
      (g.char === 0 ? 1.16 : 1) *
      (1.072 - w * 0.012) *
      (g.rain ? 0.918 : 1) *
      (g.route === 2 ? 0.977 : 1)
  if (g.food < 10 || g.water < 10) pace *= 0.81
  if (g.slip > 0) pace *= 0.12
  if (g.gust > 0) pace *= 0.69
  if (g.story && tr.fork(s) === 0 && g.paths[0] === 1) pace *= 1.13
  let a = world.turn + atan2(dx, dy),
    next,
    off
  let wasAuto = auto
  if (auto) {
    drive = 1
    a = tr.yaw(s + 1.7)
    let travel = pace * dt * cos(a)
    next = s + travel
    off = g.off * Math.exp(-dt * 2.76)
    if (!g.reported && s >= 3.65) {
      next = max(3.65, s - travel)
      a = PI
    }
    for (let x of [3.65, ...tr.stops.slice(1), tr.friend, tr.flower]) {
      if ((x == 3.65 && g.reported) || (x === tr.friend && g.helped) || (x === tr.flower && g.photos[1]))
        continue
      if ((s < x && next >= x) || (x == 3.65 && next === x)) {
        next = x
        auto = false
        break
      }
    }
    if (!g.reported && next === 3.65) {
      auto = false
      a = -0.67
    }
    let delta = tr.yaw(next + 3) - world.turn
    if (!input.isCameraLocked) world.turn += atan2(sin(delta), cos(delta)) * (1 - Math.exp(-dt * 4.6))
  } else {
    let travel = dt * pace * drive
    next = s + cos(a) * travel
    off = g.off + sin(a) * travel + tr.x(s) - tr.x(next)
    if (
      drive > 0.1 &&
      dy > 0.6 &&
      abs(dx) < 0.15 &&
      !camDrag &&
      !input.isCameraLocked &&
      abs(world.turn - tr.yaw(s)) < 0.87
    ) {
      world.turn += (tr.yaw(s + 3) - world.turn) * (1 - Math.exp(-dt * 3.1))
    }
  }
  g.s = clamp(next, 0, g.reported ? tr.end : 10.65)
  let margin = g.s < 13 ? 1.69 : min(2.31, tr.w(g.s) + 0.11)
  if (abs(g.s - tr.bridge) < 9.7) margin = 1.03
  if (abs(g.s - tr.friend) < 0.91) off = max(-1.19, off)
  if (abs(g.s - tr.flower) < 1) off = max(-1.45, off)
  g.off = clamp(off, -margin, margin)
  input.step(dt)
  if (drive > 0.075) g.face = a
  g.moving = drive * pace
  if (wasAuto && !auto) g.moving = 0
  if (!g.reported && s < 10.65 && g.s === 10.65)
    note('Gerbang terkunci. Tekan R untuk kembali ke penjaga.', 'Lock')
  let forward = g.s > s,
    moving = g.moving > 0.07
  g.sec += dt
  g.minute += dt * 0.55
  tipTime -= dt
  sinceSave += dt
  g.shake = max(0, g.shake - dt * 0.24)
  if (bannerTime > 0) {
    bannerTime -= dt
    if (bannerTime <= 0) $('#banner').classList.remove('on')
  }
  if (!g.gate && g.reported && g.s >= 12) {
    g.gate = true
    record('Melewati gerbang.')
    banner('Jalur ' + routes[g.route].name, 'Menuju Pos 1')
    persist(true)
  }
  if (bridgeAhead() && forward && g.s >= tr.bridge - 11) return bridgePrompt()
  trouble(dt, s, run)
  if (enterEvent()) return
  if (g.story && g.finale === 1 && !g.rescued) {
    showLost()
    return
  }
  if (g.gate && g.cp < 5 && g.s >= tr.stops[g.cp + 1]) {
    g.cp++
    record('Tiba di ' + names[g.cp] + ' · ' + altTxt(alt[g.cp]) + ' mdpl')
    if (g.cp === 5) {
      summit()
      return
    }
    auto = false
    banner(names[g.cp], altTxt(alt[g.cp]) + ' mdpl  ·  Progres tersimpan')
    persist(true)
  }
  if (g.horror && !g.haunt)
    for (let [i, v] of tr.ghosts.entries()) {
      if (g.s >= v && !g.seen.includes(i)) {
        auto = false
        g.haunt = { range: 10, wait: 0, age: 0 }
        g.seen.push(i)
        g.moving = 0
        world.turn = atan2(tr.x(g.s + 10) - tr.x(g.s) - g.off, 10)
        g.face = world.turn
        beep('ghost')
        record('Sosok putih muncul di antara pohon.')
        break
      }
    }
  if (g.haunt) {
    let h = g.haunt
    h.age += dt
    h.wait = !moving && !g.light ? h.wait + dt : 0
    if (h.age > 1.7)
      h.range -= ((g.light ? 1.27 : 0) + (moving ? (run ? 2.1 : 0.83) : 0)) * (opts.soft ? 0.6 : 1) * dt
    g.calm = max(0, g.calm - dt * 2)
    if (h.wait >= 3) {
      g.haunt = null
      g.calm = min(100, g.calm + 9)
      note('Sosok itu menghilang. Jalur aman.', 'Moon')
    } else if (h.range <= 1.27) {
      g.haunt = null
      g.shake = opts.soft ? 0.024 : 0.098
      g.hp -= 36
      g.calm = max(0, g.calm - 28)
      note('Udara menusuk tubuhmu. Kesehatan −36.', 'Heart')
    }
  } else g.calm = min(100, g.calm + dt * 0.33)
  let cozy = tr.stops.slice(0, 5).some((v) => abs(v - g.s) < 5.3)
  let drift =
    (0.113 +
      (g.s / tr.end) * 0.105 +
      (g.rain ? (inv.raincoat ? 0.027 : 0.1) : 0) +
      (g.route === 2 ? 0.039 : 0) +
      0.021 * sin(g.sec * 0.1)) *
    (inv.coat ? 0.666 : 1.41) *
    (g.char === 1 ? 0.54 : 1)
  g.heat = clamp(g.heat + dt * (cozy ? 1.55 + Number(!!inv.coat) * 0.5 : -drift), 0, 100)
  let steep = forward ? clamp((tr.y(s + 1) - tr.y(s)) / 0.28) : 0
  let energy = !moving
    ? 10
    : run
      ? -(6.2 + w * 0.35 + 2.7 * steep) * 0.856
      : 3.71 - steep * 3.35 - w * 0.095
  if (!input.motion.grounded) energy = min(energy, 0)
  if (energy > 0 && g.char === 2) energy *= 1.46
  g.sta = clamp(g.sta + dt * energy, 0, limit('sta'))
  g.food = max(
    0,
    g.food -
      dt *
        (0.061 + (moving ? 0.07 : 0) + (moving && run ? 0.058 : 0) + w * 0.0031) *
        (g.char === 0 ? 1.29 : 1),
  )
  g.water = max(0, g.water - dt * (0.069 + (moving ? 0.108 : 0) + (moving && run ? 0.109 : 0)))
  if (g.light) {
    g.bat = max(0, g.bat - dt * (g.char === 3 ? 0.263 : 0.164))
    if (!g.bat) {
      g.light = false
      note('Headlamp padam. Gunakan power bank di ransel.', 'BatteryMedium')
    }
  }
  g.hurt = g.food <= 0 || g.water <= 0 ? g.hurt + dt : 0
  if ((g.horror && g.heat < 9) || g.hurt > 18) g.hp -= dt * 1.12
  if (g.hp <= 0) {
    g.hp = 0
    auto = false
    show(
      'evac',
      'Kamu dievakuasi ke pos terdekat',
      '<p>Tim jalur membawamu kembali ke ' + names[g.cp] + '. Pemulihan memakan waktu 12 menit.</p>',
      btn('evac', 'Kembali ke Checkpoint', 'Heart', 'main'),
      '',
    )
    return
  }
  if (
    g.horror &&
    !g.haunt &&
    forward &&
    tr.ghosts.some((v, i) => !g.seen.includes(i) && s < v - 14 && g.s >= v - 14)
  ) {
    note('Suara langkah lain terdengar di balik kabut…', 'Wind')
    tone(870, 410, 1.45, opts.soft ? 0.034 : 0.089, 0, true)
  }
  if (!g.haunt && Math.floor(g.sec / 13) !== Math.floor((g.sec - dt) / 13)) {
    let warning =
      g.water < 14
        ? 'Air tubuh menipis. Minum dari ransel.'
        : g.food < 14
          ? 'Kamu lapar. Makan dari ransel.'
          : g.heat < 18 && g.horror
            ? 'Kedinginan! Minum kopi atau cari api unggun.'
            : g.bat < 14 && g.light
              ? 'Baterai menipis. Buka ransel untuk mengisi daya.'
              : ''
    if (warning) note(warning, 'TriangleAlert')
  }
  if (sinceSave > 7) persist()
  soundscape(dt, cozy)
  drawHUD()
}
function summit() {
  input.unlock()
  input.resetMotion()
  clearTimeout(timer)
  toast.classList.remove('on')
  screen = 'end'
  auto = false
  g.light = false
  g.moving = 0
  g.face = 0
  world.turn = 0
  world.pitch = 0
  world.zoom = 4.5
  endTime = 0.001
  save = null
  write('save', null)
  if (g.story) {
    unlockEnding()
    record('Akhir cerita · ' + conclusions[g.finale][0])
  }
  award(0)
  if (g.minute < 375) award(1)
  if (g.horror) award(2)
  g.best = !stats.best[g.route] || stats.best[g.route] > g.sec
  if (g.best) stats.best[g.route] = g.sec
  saveStats()
  record('Pendakian selesai.')
  beep('bell')
  ui.innerHTML =
    '<div class="peak"><div class="over">2.590 MDPL · ' +
    minute(g.minute) +
    '</div><h2>Puncak Prau</h2></div><div class="sunbuttons">' +
    btn('photo', 'Lautan awan', 'Camera', '', '<kbd>P</kbd>') +
    btn('results', 'Lihat Hasil', 'ArrowRight', 'main') +
    '</div>'
}
function ending(dt) {
  endTime += dt
  if (endTime > 2) soundscape(dt, false, true)
  if (endTime >= 8) souvenir()
  if (endTime > 13 && !g.viewing) results()
}
function souvenir() {
  if (!g.souvenir && screen === 'end') {
    g.souvenir = remember(frameJpg(), 'Puncak Prau')
  }
}
function results() {
  endTime = max(8, endTime)
  souvenir()
  let n = Object.keys(g.photos).length,
    success = g.minute < 375
  show(
    'results',
    g.story ? conclusions[g.finale][0] : success ? 'Mendahului fajar' : 'Puncak setelah fajar',
    (g.story
      ? '<div class="dispatch">' +
        (g.finale === 2 ? 'AKHIR RAHASIA' : 'AKHIR BAIK') +
        '<p>' +
        conclusions[g.finale][1] +
        '</p></div>'
      : '') +
      '<p>' +
      esc(g.name) +
      (success
        ? ', kamu sampai sebelum matahari terbit. Dari puncak, kamu menyaksikan pagi menyingsing.'
        : ', matahari sudah terbit saat kamu tiba. Kamu tetap berhasil mencapai puncak!') +
      '</p>' +
      line('Jam tiba', minute(g.minute), '', 'Sunrise') +
      line('Durasi mendaki', duration(g.sec), '', 'Clock') +
      line('Rute', routes[g.route].name, '', 'Route') +
      line('Karakter', characters[g.char][0], '', 'UserRound') +
      line('Mode · musim', mode(g) + ' · ' + season(g), '', 'CloudSun') +
      line('Foto', n + ' / 5', '', 'Camera') +
      line(g.best ? 'Rekor baru' : 'Waktu terbaik', duration(stats.best[g.route]), '', 'Timer') +
      label('Pencapaian baru') +
      (g.earned.length
        ? g.earned
            .map((i) => '<span class="medal">' + ic('Trophy', 16) + badges[i][1] + '</span>')
            .join('')
        : '<p>Belum ada pencapaian baru.</p>') +
      btn('album', 'Album perjalanan', 'Images', 'cat') +
      btn('view', 'Lihat Pemandangan', 'Sunrise', 'cat') +
      btn('journal', 'Buka Jurnal', 'BookOpen', 'cat'),
    pair(btn('again', 'Main Lagi', '', 'main'), btn('home', 'Kembali ke Menu')),
    '',
    'GUNUNG PRAU  ·  2.590 MDPL',
  )
}
function setAuto() {
  if (nearby() === 'bridge') return bridgePrompt()
  if (g.inside) return campPanel()
  if (g.story && nearby() === 'mission') return storyPanel()
  if (g.haunt) return note('Tunggu sampai sosok itu menghilang.', 'Ghost')
  auto = !auto
  tipTime = 0
  if (auto) {
    if (!input.isCameraLocked) world.pitch = 0
    if (!g.reported && abs(g.s - 3.65) < 0.1) {
      auto = false
      speak()
      return
    }
  }
  drawHUD()
}
function setLamp() {
  if (!g.inv.lamp) return note('Headlamp tidak dibawa.', 'Info')
  if (!g.bat) return note('Baterai habis. Buka ransel untuk mengisi daya.', 'BatteryMedium')
  g.light = !g.light
  beep('tick')
  drawHUD()
}
function back() {
  if (panel === 'finder') return leaveFinder()
  if (panel === 'print') return openAlbum()
  if (panel === 'album') {
    frameIndex = 0
    if (albumParent === 'results') return results()
    if (albumParent === 'journal') return journal()
    if (albumParent === 'finder') return finder()
    return closePanel()
  }
  if (panel === 'results') {
    endTime = 8
    g.viewing = true
    closePanel()
    return
  }
  if (panel === 'evac' || panel === 'lost') return
  if (panel === 'receiver') return storyPanel()
  if (panel === 'cook') return campPanel()
  if (panel === 'pause' || panel === 'inventory') return closePanel()
  if (panel === 'char') return choices()
  if (panel === 'gearBook') return action('pack')
  if (panel === 'pack') return selectChar()
  if (panel === 'reset' || panel === 'import') return settings()
  if (screen === 'end') {
    if (panel === 'journal') return results()
    return
  }
  if (['help', 'settings'].includes(panel) && screen === 'play') return pause()
  if (['journal', 'map'].includes(panel) && panelParent === 'pause') {
    panelParent = ''
    return pause()
  }
  closePanel()
}
let panelParent = ''
function action(data) {
  let [a, k] = data.split(':'),
    v = Number(k)
  if (opts.sound) beep('tick')
  if (
    panel === 'choices' &&
    party.active &&
    party.config &&
    ['story', 'route', 'mode', 'rain'].includes(a)
  )
    return note('Regu sudah berangkat. Pilihan mengikuti pemain pertama.', 'Users')
  switch (a) {
    case 'albumBack':
      back()
      break
    case 'album':
      openAlbum()
      break
    case 'print':
      showPrint(v)
      break
    case 'adjacent':
      showPrint(frameIndex + v)
      break
    case 'download':
      downloadFrame()
      break
    case 'finder':
      finder()
      break
    case 'take':
      take()
      break
    case 'flip':
      world.photoFirst = !world.photoFirst
      world.pitch = 0
      world.still = false
      break
    case 'lines':
      rig.grid = !rig.grid
      $('.finderGrid').hidden = !rig.grid
      break
    case 'bridgeRope':
      g.first = g.crossing.wasFirst
      g.crossing = null
      beginCross(true)
      break
    case 'balance':
    case 'rope':
      beginCross(a === 'rope')
      break
    case 'receiver':
      openReceiver()
      break
    case 'dial':
      tune(g.channel + v)
      break
    case 'lockSignal':
      receiveSignal()
      break
    case 'story':
      draft.story = !!v
      choices()
      break
    case 'party':
      partyPanel()
      break
    case 'ping':
    case 'boost':
      if (!party.peers.length) return note('Belum ada teman di regu.', 'Radio')
      if (a === 'boost' && !party.peers.some((p) => tr.dist(g.s, p.s) <= 20))
        return note('Dekati temanmu hingga 20 m.', 'Radio')
      if (Date.now() < (party.cooldown || 0))
        return note('Tunggu sejenak sebelum mengirim sinyal lagi.', 'Clock')
      party.cooldown = Date.now() + 3500
      party.event = a === 'ping' ? 'ping' : 'help'
      closePanel()
      note('Sinyal terkirim.', 'Radio')
      break
    case 'camera':
      if (!g.inside) {
        g.first = !g.first
        world.pitch = 0
        note(g.first ? 'Kamera orang pertama' : 'Kamera orang ketiga', 'Eye')
        drawHUD()
      }
      break
    case 'fork':
    case 'event':
    case 'lost':
    case 'retrace':
    case 'secret':
    case 'savefriend':
      storyChoice(a, k)
      break
    case 'toCamp':
      campPanel()
      break
    case 'pitch':
      g.pitchStep++
      g.minute += 1
      if (g.pitchStep === 3) {
        g.pitched = true
        record('Tenda didirikan.')
        beep('bell')
      }
      persist()
      campPanel()
      break
    case 'enter':
      tentMode(true)
      break
    case 'exitTent':
      tentMode(false)
      break
    case 'stove':
      stove()
      break
    case 'boil':
      cook()
      break
    case 'newLost':
    case 'leaveLost':
      save = null
      write('save', null)
      menu()
      if (a === 'newLost') action('start')
      break
    case 'close':
      back()
      break
    case 'resume':
      closePanel()
      break
    case 'start':
    case 'again':
      if (a === 'again') menu()
      write('name', draft.name)
      draft.inv = Object.fromEntries(
        Object.entries(items).map(([key, x]) => [key, ['extra', 'raincoat'].includes(key) ? 0 : x[2]]),
      )
      choices()
      break
    case 'continue':
      start(false)
      break
    case 'choices':
      choices()
      break
    case 'route':
      draft.route = v
      choices()
      break
    case 'rain':
      draft.rain = !!v
      choices()
      break
    case 'mode':
      draft.horror = !!v
      choices()
      break
    case 'char':
      selectChar()
      break
    case 'pick':
      draft.char = v
      selectChar()
      break
    case 'gearBook':
      gearHandbook()
      break
    case 'pack': {
      const returnToKit = panel === 'gearBook'
      prepare()
      if (returnToKit) $('.content').scrollTop = packScroll
      break
    }
    case 'kit':
      if (panel !== 'pack') return
      draft.inv = suggestedKit()
      prepare('auto')
      break
    case 'gear':
      draft.inv[k] = draft.inv[k] ? 0 : items[k][2]
      prepare(k)
      break
    case 'go':
      if (party.active) {
        party.check().then(() => {
          if (panel !== 'pack') return
          if (party.count >= 4) {
            note('Regu penuh. Tunggu sampai ada tempat kosong.', 'Users')
            return
          }
          if (party.config && Object.entries(party.config).some(([k, v]) => draft[k] !== v)) {
            Object.assign(draft, party.config)
            choices()
            note('Pengaturan disesuaikan dengan regu. Pilih karakter untuk bergabung.', 'Users')
            return
          }
          start(true)
        })
        break
      }
      start(true)
      break
    case 'badges':
      show(
        'badges',
        'Pencapaian',
        achievements(),
        '',
        'close',
        stats.badges.length + ' / ' + badges.length + ' TERBUKA',
      )
      break
    case 'settings':
      settings()
      break
    case 'toggle':
    case 'sound':
      if (a === 'sound') k = 'sound'
      opts[k] = !opts[k]
      write('opts', opts)
      if (k === 'sound') {
        if (!opts.sound) window.speechSynthesis?.cancel()
        if (opts.sound && g) startAudio()
        if (audioCtx) master.gain.value = opts.sound ? 0.48 : 0
        let b = $('[data-a="sound"]')
        if (b) b.innerHTML = ic(opts.sound ? 'Volume2' : 'VolumeX')
      }
      if (panel === 'settings') settings()
      break
    case 'quality':
      opts.quality = v
      write('opts', opts)
      world.resize(v)
      world.still = false
      fpsCount = 0
      fpsSeconds = 0
      settings()
      break
    case 'exportRun':
      if (screen === 'menu') exportRun()
      break
    case 'importRun':
      if (screen === 'menu' && panel === 'settings') $('#restoreFile').click()
      break
    case 'restoreRun':
      if (screen !== 'menu' || panel !== 'import' || !pendingImport) return
      try {
        restore(pendingImport, localStorage)
      } catch {
        return note('Gagal menyimpan. Periksa izin dan ruang penyimpanan.', 'Info')
      }
      save = pendingImport.save
      collection = pendingImport.album
      albumSaved = true
      draft.name = pendingImport.name
      Object.assign(stats, pendingImport.stats)
      pendingImport = null
      menu()
      note('Progres berhasil dipulihkan.')
      break
    case 'reset':
      show(
        'reset',
        'Hapus progres?',
        '<p>Pendakian aktif, foto, pencapaian, dan rekor waktu akan dihapus dari perangkat ini. Pengaturan tetap tersimpan.</p>',
        pair(btn('settings', 'Batal'), btn('erase', 'Hapus', '', 'danger')),
        'settings',
      )
      break
    case 'erase':
      save = null
      stats.badges = []
      stats.best = {}
      stats.ends = []
      collection = []
      albumSaved = true
      write('album', null)
      write('save', null)
      saveStats()
      menu()
      note('Progres dihapus.')
      break
    case 'full':
      fullscreen()
      break
    case 'pause':
      pause()
      break
    case 'help':
      help()
      break
    case 'map':
    case 'journal':
      panelParent = panel
      if (a === 'map') mapPanel()
      else journal()
      break
    case 'jump':
      input.jump()
      break
    case 'lock':
      input.toggle()
      break
    case 'bagTab':
      bagPanel(k)
      break
    case 'inventory':
      bagPanel('supply')
      break
    case 'center':
      input.resetMotion()
      g.inside = false
      g.off = 0
      g.face = world.turn = tr.yaw(g.s)
      world.pitch = 0
      world.zoom = 4.84
      auto = false
      closePanel()
      break
    case 'retry':
    case 'evac':
      restartCheckpoint(a === 'evac')
      break
    case 'home':
      persist()
      menu()
      break
    case 'light':
      setLamp()
      break
    case 'auto':
      setAuto()
      break
    case 'interact':
      speak()
      break
    case 'photo':
      capture()
      break
    case 'report':
      if (!g.reported) {
        g.reported = true
        record('Lapor kepada Pak Adi.')
        persist(true)
        banner('Gerbang dibuka', 'Ikuti jalur tanah · R atau ikon jejak kaki')
      }
      closePanel()
      break
    case 'give':
      if (!g.inv[k]) return note('Bekal ini habis. Coba yang lain.', 'Info')
      g.inv[k]--
      g.helped = true
      award(4)
      record('Berbagi bekal dengan Dita.')
      persist()
      speak()
      break
    case 'cat':
      if (!g.inv.snack) return note('Beli camilan dahulu di warung.', 'Info')
      g.inv.snack--
      g.fed = true
      award(3)
      persist()
      shop(2)
      note('Si Belang mengeong pelan.', 'Cat')
      break
    case 'rest':
      if (!g.inside || !g.inv.bag || g.rested) return
      g.inside = false
      g.minute += 20
      g.sta = limit('sta')
      g.heat = min(100, g.heat + (g.inv.mat ? 69 : 44))
      g.calm = 100
      g.rested = true
      record('Istirahat 20 menit di camp.')
      persist()
      closePanel()
      note('Kamu terbangun pukul ' + minute(g.minute) + '.', 'Tent')
      break
    case 'buy': {
      let [item, , , desc, price] = items[k]
      if (g.cash < price) return note('Uangmu tidak cukup.', 'Wallet')
      g.cash -= price
      g.inv[k] = (g.inv[k] || 0) + 1
      award(6)
      persist()
      shop(panel === 'shop2' ? 2 : 3)
      note(item + ' masuk ransel.', 'ShoppingBag')
      break
    }
    case 'use':
      use(k)
      break
    case 'results':
      endTime = max(endTime, 8)
      results()
      break
    case 'view':
      endTime = 8
      closePanel()
      g.viewing = true
      break
  }
}
document.addEventListener('fullscreenchange', () => {
  for (let b of document.querySelectorAll('[data-a="full"]'))
    b.innerHTML =
      ic(document.fullscreenElement ? 'Minimize' : 'Maximize') +
      (b.classList.contains('wideOption')
        ? document.fullscreenElement
          ? 'Keluar layar penuh'
          : 'Layar penuh'
        : '')
})
document.addEventListener('click', (e) => {
  let b = e.target.closest('button[data-a]')
  if (b && (!panel || ov.contains(b))) action(b.dataset.a)
})
const keysAction = {
  KeyC: 'camera',
  KeyR: 'auto',
  KeyF: 'light',
  KeyE: 'interact',
  KeyB: 'inventory',
  KeyJ: 'journal',
  KeyM: 'map',
  KeyP: 'photo',
  KeyV: 'finder',
  Escape: 'pause',
}
window.addEventListener('keydown', (e) => {
  if (input.key(e)) return
  if (e.code === 'Space' && panel) return
  if ((e.target.isContentEditable || e.target.matches?.('input, textarea, select')) && !panel) {
    if (e.key === 'Enter') action('start')
    return
  }
  if (panel === 'finder' && ['KeyP', 'KeyC'].includes(e.code)) {
    e.preventDefault()
    if (!e.repeat) action(e.code === 'KeyP' ? 'take' : 'flip')
    return
  }
  if (panel === 'print' && ['ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault()
    showPrint(frameIndex + (e.code === 'ArrowLeft' ? -1 : 1))
    return
  }
  if (panel === 'receiver' && ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.code)) {
    e.preventDefault()
    tune(g.channel + (['ArrowLeft', 'ArrowDown'].includes(e.code) ? -1 : 1))
    return
  }
  if (e.repeat) return
  let a = keysAction[e.code]
  if (panel) {
    if (e.code === 'Escape' || panel === a || (a === 'interact' && panel === 'guard'))
      action(panel === 'guard' && a === 'interact' ? 'report' : 'close')
    return
  }
  if (screen === 'end' && a === 'pause') {
    results()
    return
  }
  if (screen === 'end' && a === 'photo') {
    if (!g.photos[4]) capture()
    return
  }
  if (screen !== 'play') return
  if (g.crossing && a && !['pause', 'light'].includes(a)) return
  if (a) {
    e.preventDefault()
    action(a)
  } else keys.add(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
function bindTouch() {
  let stick = $('#stick'),
    run = $('#run')
  function steer(e) {
    let b = stick.getBoundingClientRect(),
      x = (e.clientX - b.left - b.width / 2) / (b.width * 0.33),
      y = (e.clientY - b.top - b.height / 2) / (b.height * 0.33),
      d = max(1, Math.hypot(x, y))
    joy.x = (turned ? y : x) / d
    joy.y = (turned ? x : -y) / d
    stick.querySelector('i').style.transform =
      'translate(' + joy.x * b.width * 0.276 + 'px,' + -joy.y * b.height * 0.276 + 'px)'
  }
  stick.onpointerdown = (e) => {
    stickId = e.pointerId
    stick.setPointerCapture(stickId)
    steer(e)
  }
  stick.onpointermove = (e) => {
    if (e.pointerId === stickId) steer(e)
  }
  stick.onlostpointercapture = () => {
    stickId = null
    joy.x = joy.y = 0
    stick.querySelector('i').style.transform = ''
  }
  run.onpointerdown = (e) => {
    sprint = true
    run.setPointerCapture(e.pointerId)
  }
  run.onlostpointercapture = () => (sprint = false)
}
canvas.onpointerdown = (e) => {
  if (screen !== 'play' || (panel && panel !== 'finder') || g.crossing || camDrag || input.isCameraLocked)
    return
  if (e.pointerType === 'mouse') e.preventDefault()
  canvas.setPointerCapture(e.pointerId)
  camDrag = { id: e.pointerId, ...point(e) }
}
canvas.onpointermove = (e) => {
  if (camDrag?.id !== e.pointerId) return
  const pt = point(e)
  world.turn -= (pt.x - camDrag.x) * opts.sens * 0.006
  world.pitch = clamp(world.pitch + (pt.y - camDrag.y) * opts.sens * 0.003, -0.266, 0.71)
  world.still = false
  camDrag.x = pt.x
  camDrag.y = pt.y
}
canvas.onlostpointercapture = () => (camDrag = null)
canvas.onwheel = (e) => {
  if (panel === 'finder') return setLens(world.lens - 0.002 * e.deltaY)
  if (screen === 'play' && !panel && !g.crossing)
    world.zoom = clamp(world.zoom + 0.003 * e.deltaY, 2.862, 7.012)
}
window.addEventListener('blur', () => {
  clearKeys()
  if (screen === 'play' && !panel) {
    persist()
    pause()
  }
})
window.addEventListener('pagehide', () => {
  if (panel !== 'evac') persist()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play' && !panel) {
    persist()
    pause()
  }
})
let audioCtx,
  master,
  noiseBuffer,
  breeze,
  nextCricket = 0,
  nextFire = 0
function startAudio() {
  if (!opts.sound) return
  try {
    if (audioCtx) {
      audioCtx.resume()
      return
    }
    let a = (audioCtx = new (window.AudioContext || window.webkitAudioContext)())
    master = a.createGain()
    master.gain.value = 0.48
    master.connect(a.destination)
    noiseBuffer = a.createBuffer(1, a.sampleRate * 3, a.sampleRate)
    let d = noiseBuffer.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    let v = a.createBufferSource(),
      f = a.createBiquadFilter()
    v.buffer = noiseBuffer
    v.loop = true
    v.connect(f)
    f.frequency.value = 348
    f.type = 'lowpass'
    breeze = a.createGain()
    breeze.gain.value = 0.08
    f.connect(breeze).connect(master)
    v.start()
  } catch {
    opts.sound = false
    note('Audio tidak tersedia di perangkat ini.', 'VolumeX')
  }
}
function tone(f, end, sec, v, wait = 0, noise = false) {
  let a = audioCtx
  if (!a || !opts.sound) return
  let o = noise ? a.createBufferSource() : a.createOscillator(),
    gain = a.createGain(),
    start = a.currentTime + wait,
    filter = noise ? a.createBiquadFilter() : o
  if (noise) {
    o.buffer = noiseBuffer
    filter.type = 'bandpass'
    o.connect(filter)
  }
  filter.frequency.setValueAtTime(f, start)
  filter.frequency.exponentialRampToValueAtTime(end, start + sec)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(v, start + sec * 0.126)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + sec)
  filter.connect(gain).connect(master)
  o.start(start)
  o.stop(start + sec + 0.05)
}
function beep(id) {
  if (id === 'tick') tone(690, 403, 0.055, 0.058)
  if (id === 'bell' || id === 'award') {
    tone(1120, 1110, 1.16, 0.118)
    tone(1665, 1660, 0.75, 0.054, 0.006)
  }
  if (id === 'photo') {
    tone(2600, 555, 0.105, 0.82, 0, true)
    tone(1631, 367, 0.124, 0.49, 0.13, true)
  }
  if (id === 'ghost') {
    tone(1650, 540, 2.85, opts.soft ? 0.06 : 0.21, 0, true)
    tone(261, 172, 3.2, opts.soft ? 0.033 : 0.119)
  }
}
function soundscape(dt, cozy, morning = false) {
  if (!audioCtx || !opts.sound) return
  breeze.gain.value = (g.rain ? 0.25 : 0.087) + 0.032 * sin(t * 0.7)
  if (t > nextCricket) {
    nextCricket = t + 1.38 + Math.random() * 3.5
    for (let j = 0; j < 3; j++)
      tone(
        morning ? 1450 : 4310,
        morning ? 3010 + j * 164 : 4650,
        morning ? 0.247 : 0.11,
        morning ? 0.048 : 0.023,
        j * (morning ? 0.242 : 0.136),
      )
  }
  if (cozy && t > nextFire) {
    tone(2400, 283, 0.075, 0.108, 0, true)
    nextFire = t + 0.08 + Math.random() * 0.43
  }
  if (g.moving) {
    prevStep += dt * g.moving
    if (prevStep > 0.843) {
      prevStep = 0
      tone(498, 152, 0.193, 0.47, 0, true)
      tone(2010, 768, 0.156, 0.092, 0.031, true)
    }
  }
}
let fpsCount = 0,
  fpsSeconds = 0
function adaptive(delta) {
  if (audioCtx && master) master.gain.value = opts.sound && screen !== 'menu' ? (panel ? 0.184 : 0.48) : 0
  if (screen === 'menu' || panel || document.hidden || delta > 1 || world.quality === 0) return
  fpsCount++
  fpsSeconds += delta
  if (fpsSeconds >= 5) {
    if (fpsCount / fpsSeconds < 23) world.resize(world.quality - 1)
    fpsCount = 0
    fpsSeconds = 0
  }
}
// Hanya untuk pengujian simulasi. Bagian ini dibuang dari HTML rilis.
if (TEST)
  window.dev = {
    input,
    party,
    get g() {
      return g
    },
    get tr() {
      return tr
    },
    get state() {
      return [screen, panel, auto]
    },
    get stats() {
      return stats
    },
    get world() {
      return world
    },
    action,
    render() {
      world.render(g, t, 0, screen === 'menu', endTime)
    },
    step(n) {
      for (let i = 0; i < n; i++) {
        if (screen === 'play' && !panel) update(0.1)
        else if (screen === 'end' && !panel) ending(0.1)
        else break
      }
    },
    advance() {
      for (let i = 0; i < 10000 && auto && screen === 'play' && !panel; i++) update(0.1)
      world.render(g, t, 0, false, endTime)
    },
    get end() {
      return endTime
    },
    get opts() {
      return opts
    },
  }

// Misteri Gunung Prau. Pilihan, bukti, dan peristiwa disimpan bersama checkpoint.
const party = new Party()
const conclusions = [
  [
    'Pulang berdua',
    'Nisa membuka telapak tangannya. Di sana ada kompas milikmu yang ia pinjam kemarin. Kalian menghadap timur, lalu mengabari basecamp lewat radio.',
  ],
  [
    'Jejak yang berputar',
    'Pita biru yang sama muncul untuk ketiga kalinya. Radio hanya memantulkan suaramu sendiri. Sampai pagi, kamu masih berputar di hutan dan Nisa belum ditemukan.',
  ],
  [
    'Nama terakhir',
    'Buku induk mencatat Bayu, relawan 17, gugur saat mencari seorang pendaki dua belas tahun lalu. Pak Adi mengenali suara terakhir di radio. Setelah Nisa melapor selamat, nama Bayu di lembar pencarian perlahan memudar.',
  ],
]
const clues = ['Karcis regu 17', 'Nama Bayu', 'Frekuensi 147']
const parts = ['Bentangkan alas', 'Kaitkan kedua tiang', 'Kencangkan pasak']
function evidence() {
  return `<div class="evidence">${clues.map((c, i) => '<span class="' + (g.clues.includes(i) ? 'yes' : '') + '">' + ic(g.clues.includes(i) ? 'Check' : 'Lock', 14) + (g.clues.includes(i) ? c : 'Petunjuk ' + (i + 1)) + '</span>').join('')}</div>`
}
function giveClue(i) {
  if (!g.clues.includes(i)) {
    g.clues.push(i)
    record('Petunjuk · ' + clues[i])
    beep('bell')
  }
}
function nextStory() {
  if (!g.story || !g.gate || g.rescued) return
  const [a, b, c] = tr.forks
  return [
    [a, 'fork0', 'Simpang sungai'],
    [a + Math.round(tr.spans[0] * 0.5), 'ticket', 'Cari jejak Nisa'],
    [tr.signal, 'guide', 'Pendaki berjas kuning'],
    [tr.hut, 'storm', 'Pondok angin'],
    [b, 'fork1', 'Simpang tebing'],
    [b + Math.round(tr.spans[1] * 0.5), 'receiver', 'Cari pemancar'],
    [c, 'fork2', 'Simpang terakhir'],
    [c + Math.round(tr.spans[2] * 0.52), 'rescue', 'Temukan Nisa'],
  ].find(([v, id]) => !g.done.includes(id))
}
function markStory(id, text) {
  if (!g.done.includes(id)) g.done.push(id)
  record(text)
  persist()
  closePanel()
  beep('bell')
}
function sceneCard(id, title, desc, body, icon = 'Radio', over = 'PENCARIAN NISA') {
  show(
    'tale',
    title,
    '<div class="storyhead">' + ic(icon, 29) + '<p>' + desc + '</p></div>' + body,
    btn('resume', 'Lihat Sekitar', 'Eye'),
    'close',
    over,
  )
}
function storyPanel() {
  let event = nextStory()
  if (!event) return
  auto = false
  let [s, id] = event
  if (id.startsWith('fork')) {
    let i = Number(id.slice(4))
    let detail = [
      [
        'Di sebatang pinus ada dua potongan pita biru. Nisa selalu membuat dua simpul saat menandai arah.',
        'Pita biru',
        'Tepi jurang · jejak kecil di tanah',
        'Tiang putih',
        'Jalur lebar · lebih cepat',
      ],
      [
        'Pada papan tua terukir pesan, “Jika radio mati, cari antena di atas batu.”',
        'Padang rumput',
        'Terlindung dari angin',
        'Batu antena',
        'Jalur berbatu · angin kencang',
      ],
      [
        'Di balik kabut terdengar suaramu sendiri memanggil. Di sisi lain, dua simpul biru terikat pada dahan patah.',
        'Ikuti suara',
        'Terus ke dalam hutan tanpa penanda',
        'Ikuti dua simpul',
        'Ada jejak sepatu menuju ceruk batu',
      ],
    ][i]
    let choice = (side, a, b) =>
      btn(
        'fork:' + side,
        '<b>' + a + '</b><small>' + b + '</small>',
        side < 0 ? 'ArrowLeft' : 'ArrowRight',
        'choosePath',
      )
    return sceneCard(
      id,
      event[2],
      detail[0],
      '<div class="stack">' +
        choice(-1, detail[1], detail[2]) +
        choice(1, detail[3], detail[4]) +
        '</div>' +
        evidence(),
      'Milestone',
      'PERSIMPANGAN ' + (i + 1) + ' / 3',
    )
  }
  if (id === 'ticket')
    return sceneCard(
      id,
      g.paths[0] < 0 ? 'Karcis basah' : 'Jejak yang pudar',
      g.paths[0] < 0
        ? 'Di bawah tali biru, kamu menemukan karcis relawan bernomor 17. Tanggalnya dua belas tahun lalu.'
        : 'Hanya ada bekas telapak sepatu yang tersapu embun. Ada suara radio dari arah Pos 2.',
      btn('event:ticket', g.paths[0] < 0 ? 'Simpan karcis' : 'Catat jejak', 'BookOpen', 'main full'),
    )
  if (id === 'guide')
    return sceneCard(
      id,
      'Orang asing di punggung bukit',
      '“Aku yang menuntun Nisa ke ceruk. Ingat dua simpul biru. Nanti, cari pemancar di batu antena.” Di dada jas kuningnya tertulis angka 17.',
      "<div class='stack'>" +
        btn('event:guide', 'Tanyakan namanya', 'MessageCircle', 'main') +
        btn('event:skip', 'Langsung berangkat', 'Footprints') +
        '</div>',
      'UserRound',
      'JALUR MENUJU POS 2',
    )
  if (id === 'storm')
    return sceneCard(
      id,
      'Badai di lereng',
      g.rain
        ? 'Hujan menampar atap seng. Di bawah pondok ada bangku kering.'
        : 'Angin gunung menyapu tanah dan ranting. Pondok tua bisa menahan embusannya.',
      "<div class='stack'>" +
        btn('event:wait', 'Berlindung · 12 menit', 'House', 'main') +
        btn('event:push', 'Terobos · kehilangan suhu dan stamina', 'Wind') +
        '</div>',
      'CloudRain',
      'PONDOK ANGIN',
    )
  if (id === 'receiver')
    return sceneCard(
      id,
      g.paths[1] > 0 ? 'Radio darurat' : 'Sisi bukit yang sepi',
      g.paths[1] > 0
        ? 'Ada suara terputus-putus di balik desis radio. Di balik pemancar, dua angka masih terbaca, 1 dan 4. Angka terakhir tertutup karat.'
        : 'Batu antena tampak di seberang lembah. Sinyal radio terlalu lemah di sini.',
      g.paths[1] > 0
        ? btn('receiver', 'Setel Radio', 'Radio', 'main full')
        : btn('event:receiver', 'Catat di jurnal', 'Radio', 'main full'),
    )
  if (id === 'rescue') {
    if (g.paths[2] < 0) {
      return sceneCard(
        id,
        'Tidak ada jalan di depan',
        'Suara itu kini datang dari belakang. Jejakmu sendiri melingkar di tanah. Kamu bisa kembali ke simpang sebelum terlalu jauh.',
        "<div class='stack'>" +
          btn('retrace', 'Kembali ke simpang · 10 menit', 'RotateCcw', 'main') +
          btn('lost', 'Tetap ikuti suara', 'Trees', 'danger') +
          '</div>',
        'TriangleAlert',
        'JALUR TANPA TANDA',
      )
    }
    return sceneCard(
      id,
      'Nisa di ceruk batu',
      '“Akhirnya kamu datang! Mas berjas kuning tadi bilang dia belum boleh pulang. Radio ini terus berbunyi sejak dia pergi.”',
      evidence() +
        "<div class='stack'>" +
        btn('savefriend', 'Dampingi Nisa ke puncak', 'HandHeart', 'main') +
        (g.clues.length === 3
          ? btn('secret', 'Panggil Bayu di frekuensi 147', 'Radio')
          : '<p class="desc">Ada tiga petunjuk untuk mengenali pendaki terakhir.</p>') +
        '</div>',
      'HandHeart',
      'PENCARIAN NISA',
    )
  }
}
function storyChoice(a, k) {
  let event = nextStory()
  if (!event || panel !== 'tale') return
  let [s, id] = event
  if (a === 'fork') {
    let i = +id.slice(-1)
    g.paths[i] = +k
    tr.choose(g.paths)
    if (i === 1 && +k > 0) g.heat = max(0, g.heat - 6)

    markStory(id, event[2] + ' · belok ' + (+k < 0 ? 'kiri' : 'kanan') + '.')
    world.turn = tr.yaw(s + 6)
    note('Ikuti jalur ' + (+k < 0 ? 'kiri' : 'kanan') + '. Tekan R atau ketuk jejak kaki.', 'Footprints')
    return
  }
  if (a === 'event') {
    if (id === 'ticket' && g.paths[0] < 0) giveClue(0)
    if (id === 'receiver' && g.paths[1] > 0) {
      giveClue(2)
      award(8)
    }
    if (id === 'guide' && k === 'guide') {
      giveClue(1)
      note('“Namaku Bayu. Jangan lupakan aku.”', 'UserRound')
    }
    if (id === 'storm') {
      if (k === 'wait') {
        g.minute += 12
        g.sta = limit('sta')
        g.heat = min(100, g.heat + 21)
        g.safe = true
        note('Angin mereda. Tenagamu pulih.', 'House')
      } else {
        g.heat = max(0, g.heat - (g.inv.raincoat ? 9 : 18))
        g.sta = max(0, g.sta - 36)
        g.gust = 18
        note('Angin menerpa lereng. Langkahmu melambat.', 'Wind')
      }
    }
    markStory(
      id,
      {
        ticket: 'Menelusuri tanda di tepi sungai.',
        guide: 'Jas kuning menghilang ke balik kabut.',
        storm: k === 'wait' ? 'Berlindung di pondok.' : 'Menerobos badai.',
        receiver: 'Menelusuri jalur pemancar.',
      }[id],
    )
    return
  }
  if (a === 'retrace') {
    g.s = tr.forks[2]
    g.minute += 10
    g.paths.length = 2
    g.done = g.done.filter((x) => x !== 'fork2')
    tr.choose(g.paths)
    world.turn = tr.yaw(g.s)
    g.off = 0
    record('Kembali ke persimpangan terakhir.')
    persist()
    storyPanel()
    return
  }
  if (a === 'lost') {
    g.finale = 1
    record('Tersesat dalam kabut.')
    showLost()
    return
  }
  g.rescued = true
  g.finale = a === 'secret' && g.clues.length === 3 ? 2 : 0
  markStory(id, 'Nisa ditemukan dalam keadaan selamat.')
  note('Nisa ikut bersamamu. Capai puncak!', 'HandHeart')
}
function unlockEnding() {
  if (!stats.ends.includes(g.finale)) {
    stats.ends.push(g.finale)
    saveStats()
  }
}
function showLost() {
  unlockEnding()
  auto = false
  persist()
  show(
    'lost',
    conclusions[1][0],
    '<p>' +
      conclusions[1][1] +
      '</p>' +
      evidence() +
      line('Waktu terakhir', minute(g.minute), '', 'Clock') +
      btn('retry', 'Ulangi dari Camp', 'RotateCcw', 'main full'),
    pair(btn('newLost', 'Main Lagi'), btn('leaveLost', 'Kembali ke Menu')),
    '',
    'AKHIR BURUK   ·   02 / 03',
  )
}
function enterEvent() {
  if (!g.story) return
  let step = nextStory()
  if (!step || g.s <= step[0]) return false
  g.s = step[0]
  g.moving = 0
  g.off = 0
  auto = false
  world.turn = tr.yaw(g.s + 3)
  world.face = g.face = world.turn
  persist()
  storyPanel()
  return true
}
function trouble(dt, s, run) {
  g.gust = max(0, (g.gust || 0) - dt)
  g.slip = max(0, (g.slip || 0) - dt)
  if (g.rain && g.moving > 0.4 && run && !g.slip) {
    for (let f of [0.147, 0.382, 0.559, 0.817])
      if (s < tr.end * f && g.s >= tr.end * f && !(g.safe && f === 0.559)) {
        g.slip = 0.83
        g.shake = 0.057
        g.sta = max(0, g.sta - 10)
        g.off = clamp(g.off + 0.4, -1.3, 1.3)
        auto = false
        tone(950, 119, 0.48, 0.41, 0, true)
        note('Terpeleset! Berjalan pelan di tanah basah.', 'TriangleAlert')
      }
  }
  if (g.horror) {
    for (let [j, v] of tr.ghosts.entries())
      if (s < v - 27 && g.s >= v - 27 && !g.called.includes(j)) {
        g.called.push(j)
        callName()
      }
  }
}
function callName() {
  note('“' + esc(g.name) + '… tunggu aku…”', 'Wind')
  if (!opts.sound) return
  for (let i = 0; i < 4; i++) tone(365, 100, 0.27, opts.soft ? 0.094 : 0.246, i * 0.487, true)
  let synth = window.speechSynthesis
  let voice = synth
    ?.getVoices()
    .filter((v) => v.localService)
    .sort((a, b) => +b.lang.startsWith('id') - +a.lang.startsWith('id'))[0]
  if (voice) {
    let speech = new SpeechSynthesisUtterance(g.name + '… ' + g.name + '…')
    speech.lang = voice.lang
    speech.voice = voice
    speech.pitch = 0.65
    speech.rate = 0.71
    speech.volume = opts.soft ? 0.14 : 0.31
    synth.cancel()
    synth.speak(speech)
  } else whisper(g.name)
}
// Bisikan berbasis forman untuk peramban tanpa suara sintesis lokal.
function whisper(name) {
  if (!audioCtx || !opts.sound) return
  const a = audioCtx,
    shape = {
      a: [760, 1250, 2510],
      e: [530, 1900, 2540],
      i: [290, 2320, 3100],
      o: [520, 820, 2450],
      u: [330, 690, 2290],
      m: [260, 850, 2030],
      n: [370, 1460, 2390],
      s: [2680, 4100, 5500],
      h: [970, 1720, 2400],
      r: [491, 1320, 1690],
      y: [280, 2080, 2610],
      l: [350, 1100, 2370],
    }
  let text =
    name
      .toLowerCase()
      .replace(/ng/g, 'n')
      .replace(/sy/g, 's')
      .replace(/[^a-z]/g, '')
      .slice(0, 14) || 'hei'
  for (let rep = 0; rep < 2; rep++) {
    let when = a.currentTime + 0.58 + rep * (1.05 + text.length * 0.17)
    for (let c of text) {
      let vowel = 'aeiou'.includes(c),
        len = vowel ? 0.249 : 0.101
      const src = a.createBufferSource()
      src.buffer = noiseBuffer
      if ('ptkbdgjc'.includes(c)) tone(2250, 520, 0.096, 0.066, when - a.currentTime, true)
      for (let [i, f] of (shape[c] || shape.h).entries()) {
        const filter = a.createBiquadFilter(),
          amp = a.createGain()
        filter.type = 'bandpass'
        filter.frequency.value = f
        filter.Q.value = 9
        amp.gain.setValueAtTime(0.0001, when)
        amp.gain.exponentialRampToValueAtTime(
          ((vowel ? 0.18 : 0.075) * (opts.soft ? 0.43 : 1)) / (1 + i),
          when + len * 0.31,
        )
        amp.gain.exponentialRampToValueAtTime(0.0001, when + len + 0.07)
        src.connect(filter).connect(amp).connect(master)
      }
      src.start(when)
      src.stop(when + len + 0.1)
      when += len * 0.86
    }
  }
}
function campPanel() {
  let inside = g.inside
  let title = inside ? 'Di dalam tenda' : 'Area camp'
  let content =
    '<p>' +
    (inside
      ? 'Suara angin meredam di balik kain tenda.'
      : 'Bangun tenda untuk berlindung. Kompor tersedia di luar, di samping api unggun.') +
    '</p><div class="stack">'
  if (!inside) {
    if (!g.inv.tent) content += '<p class="warn">Kamu tidak membawa tenda.</p>'
    else if (!g.pitched)
      content += btn('pitch', parts[g.pitchStep] + ' · ' + (g.pitchStep + 1) + '/3', 'Tent', 'main')
    else content += btn('enter', 'Masuk Tenda', 'DoorOpen', 'main')
    content +=
      btn('stove', 'Masak Mi', 'Soup') +
      line('Bekalmu', g.inv.noodle + ' mi · ' + g.inv.water + ' air', '', 'Backpack')
  } else {
    if (!g.rested && g.inv.bag)
      content += btn('rest', 'Tidur sampai ' + minute(g.minute + 20), 'Moon', 'main')
    else
      content +=
        '<p class="warn">' +
        (g.rested ? 'Kamu sudah beristirahat.' : 'Perlu kantong tidur untuk tidur di camp.') +
        '</p>'
    content += btn('exitTent', 'Keluar Tenda', 'DoorOpen')
  }
  show(
    'camp',
    title,
    content + '</div>',
    btn(
      'resume',
      inside ? 'Kembali ke dalam tenda' : 'Lanjutkan Pendakian',
      inside ? 'Tent' : 'Footprints',
    ),
    'close',
    minute(g.minute) + ' · 2.565 MDPL',
  )
}
function tentMode(inside) {
  input.resetMotion()
  bannerTime = 0
  $('#banner').classList.remove('on')
  g.inside = inside
  auto = false
  world.still = false
  persist()
  closePanel()
  drawHUD()
  if (inside) note('Tekan E atau ketuk Tenda untuk tidur dan keluar.', 'Tent')
}
function stove() {
  let enough = g.inv.water > 0 && g.inv.noodle > 0
  let title = ['Isi panci dengan air', 'Masukkan mi dan bumbu', 'Aduk dan sajikan'][g.recipe]
  show(
    'cook',
    'Kompor camp',
    '<div class="stove">' +
      ic('CookingPot', 63) +
      '<div class="steam"></div>' +
      ic('Flame', 38) +
      '</div><div class="recipeStock">' +
      itemArt('water') +
      '<b>Air × ' +
      g.inv.water +
      '</b>' +
      ic('Plus', 16) +
      itemArt('noodle') +
      '<b>Mi × ' +
      g.inv.noodle +
      '</b></div><p>Butuh satu porsi air dan satu bungkus mi. Mi panas memulihkan kenyang, suhu tubuh, dan stamina. Waktu memasak 8 menit.</p>' +
      (enough
        ? ''
        : '<p class="warn">Persediaan air atau mi habis. Warung terakhir berada di Pos 3.</p>'),
    enough ? btn('boil', title, 'Soup', 'main') : btn('toCamp', 'Kembali ke Camp'),
    'toCamp',
    'MEMASAK   ·   ' + (g.recipe + 1) + ' / 3',
  )
}
function cook() {
  if (g.inv.water < 1 || g.inv.noodle < 1) return stove()
  if (++g.recipe < 3) {
    tone(233, 890, 0.775, 0.262, 0, true)
    return stove()
  }
  g.recipe = 0
  g.inv.water--
  g.inv.noodle--
  g.minute += 8
  g.food = min(100, g.food + 82)
  g.heat = min(100, g.heat + 42)
  g.water = min(100, g.water + 20)
  g.sta = limit('sta')
  record('Memasak dan menyantap mi hangat di camp.')
  beep('bell')
  persist()
  campPanel()
  note('Mi matang. Tenaga dan suhu tubuh pulih.', 'Soup')
}

function configureRegu() {
  if (!party.active) return
  party.check().then(() => {
    if (party.config) Object.assign(draft, party.config)
    let b = $('[data-a="party"] span')
    if (b) b.textContent = party.status || 'Regu LAN · ' + party.count + '/4'
    if (panel === 'choices') choices()
  })
}
function partyPanel() {
  if (!party.active) {
    show(
      'party',
      'Mendaki bersama',
      '<p>Main bersama maksimal empat orang di Wi-Fi yang sama. Gunakan paket ZIP untuk menjadi tuan rumah.</p>' +
        line(
          '1 · Ekstrak paket ZIP',
          '',
          'Di Windows, buka Mulai Mabar.cmd pada komputer yang sudah memiliki Node.js.',
        ) +
        line(
          '2 · Buka tautan lokal',
          '',
          'Bagikan alamat Wi-Fi yang muncul hanya kepada teman di jaringanmu.',
        ) +
        line(
          '3 · Berangkat',
          '',
          'Pemain pertama menentukan rute, mode, dan musim. Gunakan radio untuk mengirim sinyal atau menyemangati regu.',
        ),
      btn('close', 'Mengerti', '', 'main'),
      'close',
      'MULTIPLAYER LOKAL',
    )
    return
  }
  const playing = screen === 'play'
  show(
    'party',
    'Regu pendaki',
    '<p>' +
      (party.status ||
        'Teman yang membuka tautan undangan dari server yang sama otomatis bergabung saat berangkat.') +
      '</p>' +
      (playing
        ? line(esc(g.name) + ' · kamu', altTxt(tr.elev(g.s)) + ' m', '', 'UserRound') +
          party.peers
            .map((p) =>
              line(
                esc(p.name),
                tr.dist(g.s, p.s) + ' m',
                p.s > g.s ? 'Di depan' : 'Di belakang',
                'Users',
              ),
            )
            .join('') +
          '<p class="desc">Semangati teman dalam jarak 20 m untuk membantu memulihkan stamina dan ketenangannya. Pilihan cerita dan waktu pendakian masing-masing pemain terpisah.</p>'
        : line('Pemain aktif', party.count + ' / 4') +
          '<p class="desc">Rute, musim, dan mode mengikuti pemain pertama. Gunakan nama berbeda agar mudah dikenali.</p>'),
    playing
      ? pair(btn('ping', 'Kirim Sinyal', 'Radio'), btn('boost', 'Semangati', 'Heart'))
      : btn('close', 'Siap', '', 'main'),
    'close',
    'WI-FI LOKAL',
  )
}
function receive(p) {
  if (!g || screen !== 'play') return
  let d = tr.dist(g.s, p.s)
  if (p.type === 'help' && d <= 20) {
    g.sta = min(limit('sta'), g.sta + 25)
    g.calm = min(100, g.calm + 12)
    note(esc(p.name) + ' menyemangatimu! Stamina +25.', 'Heart')
  } else
    note(
      esc(p.name) + ' mengirim sinyal · ' + d + ' m ' + (p.s > g.s ? 'di depan' : 'di belakang'),
      'Radio',
    )
  beep('bell')
}
function migrate() {
  g.story = !!g.story
  g.crossed ??= g.s > tr.bridge - 11
  g.paths ??= []
  g.clues ??= []
  g.done ??= []
  g.called ??= []
  g.pitchStep ??= 0
  g.recipe ??= 0
  g.pitched ??= false
  g.inside ??= false
  g.rescued ??= false
  g.slip = 0
  g.first ??= false
  tr.choose(g.paths)
}
function notifyPeers() {
  if (!party.active || !g) return
  party.tick(g, tr, !!panel, receive, input.motion.height)
  world.peers = party.peers
  let b = $('#mates')
  if (b) {
    let txt = party.status || 'Regu ' + (1 + party.peers.length) + '/4'
    if (b.textContent !== txt) b.textContent = txt
  }
}

// Dua tantangan dalam jalur Cerita. Statusnya ikut tersimpan ketika pemain menjeda permainan.
let leanTouch = 0
function bridgeAhead() {
  return g.story && g.gate && !g.crossed && g.s < tr.bridge + 11
}
function bridgePrompt(retry = false) {
  input.resetMotion()
  auto = false
  g.moving = 0
  g.off = 0
  g.s = tr.bridge - 11
  world.turn = tr.yaw(g.s + 2)
  world.pitch = 0
  world.face = g.face = world.turn
  const msg = retry
    ? 'Kamu sempat meraih pagar. Dua menit berlalu sebelum kamu kembali ke tepi jembatan.'
    : 'Angin lembah mendorongmu ke tepi. Langkahmu maju otomatis saat menyeberang.'
  show(
    'bridge',
    retry ? 'Hampir terpeleset' : 'Jembatan angin',
    '<p>' +
      msg +
      '</p><div class="demoBeam"><span> A / ← </span><i></i><span> D / → </span></div><p>Jaga penanda tetap di tengah. Tahan <b>A</b> atau <b>D</b> sebentar untuk melawan angin, lalu lepaskan. Di layar sentuh, gunakan dua tombol panah.</p><p class="desc">Atau gunakan tali pengaman untuk menyeberang tanpa tantangan. Waktu bertambah 5 menit.</p>',
    pair(btn('balance', 'Jaga keseimbangan', 'Wind', 'main'), btn('rope', 'Pakai tali', 'Shield')),
    'close',
    'JALUR KE POS 1',
  )
  persist()
}
function beginCross(rope) {
  if (!bridgeAhead()) return
  auto = false
  leanTouch = 0
  g.crossing = { x: 0, v: 0, elapsed: 0, rope, wind: 0, wasFirst: g.first }
  g.first = false
  g.moving = 0
  g.s = tr.bridge - 11
  g.off = 0
  if (rope) g.minute += 5
  world.turn = tr.yaw(g.s + 2)
  world.pitch = 0
  world.zoom = 4.4
  closePanel()
  persist()
  drawBalance()
}
function bindBalance() {
  for (let btn of document.querySelectorAll('[data-lean]')) {
    btn.onpointerdown = (e) => {
      e.preventDefault()
      btn.setPointerCapture(e.pointerId)
      leanTouch = Number(btn.dataset.lean)
    }
    btn.onlostpointercapture = () => {
      if (leanTouch === Number(btn.dataset.lean)) leanTouch = 0
    }
  }
}
function drawBalance() {
  let b = g.crossing,
    box = $('#crossing')
  if (!box) return
  $('#hud').classList.toggle('onBridge', !!b)
  if (!b) return
  box.classList.toggle('rope', !!b.rope)
  box.classList.toggle('leanWarn', abs(b.x) > 0.65)
  $('#windMessage').textContent = b.rope
    ? 'Tali pengaman terpasang'
    : b.elapsed < 1.25
      ? 'Bersiap…'
      : b.x > 0.32
        ? 'Tahan kiri sebentar'
        : b.x < -0.32
          ? 'Tahan kanan sebentar'
          : 'Jaga keseimbangan'
  $('#tilt').style.left = 50 + clamp(b.x, -1, 1) * 49 + '%'
  $('#windDir').textContent = b.rope
    ? ''
    : b.elapsed < 1.25
      ? 'ANGIN LEMBAH'
      : b.wind > 0
        ? 'Angin ke kanan  →'
        : '←  Angin ke kiri'
  $('#traversed').style.width = 100 * clamp((g.s - tr.bridge + 11) / 22) + '%'
  for (let btn of box.querySelectorAll('[data-lean]'))
    btn.classList.toggle('active', b.input === +btn.dataset.lean)
}
function crossFrame(dt) {
  let b = g.crossing
  b.elapsed += dt
  g.sec += dt
  g.minute += dt * 0.55
  b.input =
    leanTouch ||
    Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
  const u = b.elapsed - (b.rope ? 0 : 1.25),
    side = tr.id === 2 ? -1 : 1
  if (u < 0) {
    drawBalance()
    return
  }
  let gust = side * (0.56 + 0.11 * sin(u * 3.7)) * Math.tanh(sin(0.98 * u + 0.21) * 4)
  b.wind = gust
  if (!b.rope) {
    b.v = mix(b.v, (1.27 * b.input + gust) * (g.horror ? 1 : 0.86), 1 - Math.exp(-dt * 7))
    b.x += dt * b.v
    if (abs(b.x) >= 1) {
      g.sta = max(0, g.sta - 8)
      g.minute += 2
      g.first = b.wasFirst
      g.crossing = null
      g.moving = 0
      tone(268, 83, 0.43, 0.29, 0, true)
      drawBalance()
      bridgePrompt(true)
      return
    }
  } else b.x = 0.085 * sin(u * 2.2)
  let a = tr.yaw(g.s + 0.8)
  g.face = a
  g.off = b.x * 1.08
  g.moving = b.rope ? 3.53 : 2.36
  g.s += g.moving * dt * cos(a)
  world.turn = mix(world.turn, tr.yaw(g.s + 2), 1 - Math.exp(-dt * 6))
  soundscape(dt, false)
  g.sta = max(0, g.sta - dt * 0.54)
  if (g.s >= tr.bridge + 11) {
    g.crossed = true
    g.crossing = null
    g.first = b.wasFirst
    g.s = tr.bridge + 11
    g.off = 0
    g.moving = 0
    clearKeys()
    if (!b.rope) award(7)
    record(
      b.rope ? 'Melintasi jembatan dengan tali pengaman.' : 'Menjaga keseimbangan di jembatan angin.',
    )
    persist()
    banner(
      'Berhasil menyeberang',
      touchScreen ? 'Ketuk jejak kaki untuk lanjut ke Pos 1' : 'Lanjut ke Pos 1 · R atau ikon jejak kaki',
    )
  }
  drawHUD()
}
function openReceiver() {
  if (nextStory()?.[1] !== 'receiver') return
  g.channel ??= 139
  const ticks = Array.from(
    { length: 41 },
    (_, i) => '<i class="' + (i % 8 === 0 ? 'long' : '') + '"></i>',
  ).join('')
  show(
    'receiver',
    'Cari sinyal Nisa',
    `
 <div class="radioUnit">
 <div class="radioTop"><b>PR-AU &nbsp; // &nbsp; RX 17</b><span>${ic('Radio', 16)} VHF</span></div>
 <div class="display">
 <div class="readout"><small>MHz</small><strong id="station"></strong><div><em>RX</em><div id="power"></div></div></div>
 <svg class="waveform" viewBox="0 0 368 40" preserveAspectRatio="none"><path fill="none" stroke="currentColor" stroke-width="1.7" id="wave"></path></svg>
 <div class="scale">${ticks}<div id="needle"></div></div>
 <div class="values"><span>135</span><span>139</span><span>143</span><span>147</span><span>151</span><span>155</span></div>
 </div>
 <div class="radioTune">${ib('dial:-1', 'Minus', 'Turunkan frekuensi')}<input id="dial" type="range" min="135" max="155" step="1" aria-label="Frekuensi radio">${ib('dial:1', 'Plus', 'Naikkan frekuensi')}</div>
 <div id="rxText" aria-live="polite"></div></div>
 <p class="desc">Geser penyetel atau tekan ← →. Cari sinyal terkuat hingga pesan terdengar jelas.</p>`,
    btn('lockSignal', 'Kunci Sinyal', 'Radio', 'main'),
    'close',
    'BATU ANTENA  ·  RADIO DARURAT',
  )
  $('#dial').oninput = (e) => tune(+e.target.value)
  tune(g.channel, false)
}
function tune(n, noise = true) {
  g.channel = clamp(n, 135, 155)
  let d = abs(g.channel - 147),
    strength = max(1, 10 - d),
    locked = d === 0
  $('#dial').value = g.channel
  $('#needle').style.left = (g.channel - 135) * 5 + '%'
  $('#station').textContent = g.channel + ',0'
  $('#power').innerHTML = Array.from(
    { length: 10 },
    (_, j) => '<i style="height:' + (6 + 2 * j) + 'px" class="' + (strength > j ? 'on' : '') + '"></i>',
  ).join('')
  let wave = ''
  for (let i = 0; i <= 368; i += 2) {
    let x = i / 368,
      signal = sin(2 * PI * x * 8) * (0.62 + 0.38 * cos(x * PI * 5)),
      staticNoise = sin(193.7 * x + g.channel * 2) * cos(572.3 * x)
    wave += (i ? 'L' : 'M') + i + ' ' + (20 + 18 * mix(signal, staticNoise, clamp(d / 7))).toFixed(1)
  }
  $('#wave').setAttribute('d', wave)
  $('.radioUnit').classList.toggle('lockedOn', locked)
  $('#rxText').textContent = locked
    ? 'NISA   /   “Aku di ceruk setelah camp. Ikuti dua simpul biru. Jangan ikuti suara dari hutan!”'
    : d <= 2
      ? '“… dua sim… biru … hutan …”'
      : d <= 5
        ? '“… aku … camp …”'
        : 'Hanya terdengar desis radio.'
  $('[data-a="lockSignal"]').disabled = !locked
  if (noise) {
    if (locked) beep('bell')
    else tone(1700 - d * 40, 722, 0.129, 0.069 + (0.1 * d) / 12, 0, true)
  }
}
function receiveSignal() {
  if (g.channel !== 147 || panel !== 'receiver') return
  record('Radio 147 MHz · Nisa ada di ceruk setelah camp. Ikuti dua simpul biru.')
  panel = 'tale'
  storyChoice('event', 'receiver')
  note('Pesan Nisa tersimpan di jurnal.', 'Radio')
}

// Foto penjelajahan tetap tersedia sesudah simpanan pendakian selesai.
const isFrame = (src) => typeof src === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(src)
let collection = read('album', []),
  albumParent = '',
  frameIndex = 0,
  rig = null,
  albumSaved = true
collection = (Array.isArray(collection) ? collection : [])
  .filter((item) => isFrame(item?.src))
  .slice(0, 12)
function remember(src, title, details) {
  if (!isFrame(src)) return false
  let entry = {
    src,
    title,
    details:
      details ||
      [routes[g.route].name, altTxt(tr.elev(g.s)) + ' mdpl', minute(g.minute), g.name].join('  ·  '),
  }
  collection.unshift(entry)
  collection.length = min(12, collection.length)
  while (collection.length > 1 && collection.reduce((s, p) => s + p.src.length, 0) > 1850000)
    collection.pop()
  // Simpan album terpisah dari progres pendakian.
  albumSaved = write('album', collection)
  return true
}
function openAlbum() {
  if (!['album', 'print'].includes(panel)) albumParent = panel
  const cards = collection
    .map(
      (p, i) =>
        `<button data-a="print:${i}" class="albumCard"><img src="${p.src}" alt=""><span><b>${esc(p.title)}</b><small>${esc(String(p.details).split('  ·  ').slice(0, 2).join(' · '))}</small></span></button>`,
    )
    .join('')
  const explain = albumSaved
    ? 'Album menyimpan hingga 12 foto terbaru di peramban ini. Pilih foto untuk mengunduhnya.'
    : 'Penyimpanan penuh atau diblokir. Unduh foto baru sebelum menutup halaman.'
  show(
    'album',
    'Album perjalanan',
    cards
      ? `<p class="albumNote">${explain}</p><div class="prints">${cards}</div>`
      : `<div class="noShots">${ic('Aperture', 38)}<h3>Belum ada foto</h3><p>Saat mendaki, tekan V atau ketuk ikon kamera di bawah tombol jeda. Foto dari jurnal dan potret puncak juga akan muncul di sini.</p></div>`,
    '',
    albumParent ? 'albumBack' : 'close',
    'GUNUNG PRAU   ·   ' + collection.length + ' FOTO',
    true,
  )
  if (cards && frameIndex)
    ov.querySelector('[data-a="print:' + frameIndex + '"]')?.scrollIntoView({ block: 'nearest' })
}
function showPrint(i) {
  if (!collection.length) return
  frameIndex = (i + collection.length) % collection.length
  let p = collection[frameIndex]
  show(
    'print',
    esc(p.title),
    `<div class="photoView"><img src="${p.src}" alt="${esc(p.title)}"></div><p class="printInfo">${esc(p.details)}</p>`,
    (collection.length > 1 ? ib('adjacent:-1', 'ChevronLeft', 'Foto sebelumnya') : '') +
      btn('download', 'Unduh JPG', 'Download', 'main') +
      (collection.length > 1 ? ib('adjacent:1', 'ChevronRight', 'Foto berikutnya') : ''),
    'album',
    'FOTO  ' + (frameIndex + 1) + '  /  ' + collection.length,
    true,
  )
}
function downloadFrame() {
  const p = collection[frameIndex]
  if (!p || panel !== 'print') return
  const link = document.createElement('a')
  link.href = p.src
  link.download = 'Prau-' + p.title.replace(/[^A-Za-z0-9]+/g, '-') + '-' + Date.now() + '.jpg'
  document.body.append(link)
  link.click()
  link.remove()
}
function frameJpg() {
  world.render(g, rig?.time ?? t, 0, false, endTime)
  const el = document.createElement('canvas'),
    scale = min(1, 1280 / max(canvas.width, canvas.height))
  el.width = Math.round(canvas.width * scale)
  el.height = Math.round(canvas.height * scale)
  el.getContext('2d').drawImage(canvas, 0, 0, el.width, el.height)
  return el.toDataURL('image/jpeg', 0.86)
}
function finder() {
  input.unlock()
  if (!rig) {
    if (screen !== 'play' || panel || g.crossing || g.inside) return
    if (g.haunt) return note('Tunggu sampai sosok itu pergi.', 'Ghost')
    clearKeys()
    auto = false
    rig = { pitch: world.pitch, turn: world.turn, time: t, grid: true }
    world.lens = 1
    world.photoFirst = g.first
    world.photoTime = rig.time
  }
  panel = 'finder'
  toast.classList.remove('on')
  ui.hidden = true
  world.still = false
  ov.innerHTML = `<div class="finder">
 <div class="finderGrid" ${rig.grid ? '' : 'hidden'}></div>
 <div class="finderTop">${btn('album', 'Album', 'Images', 'joinBtn')}<span>${ic('Aperture', 16)} FOTO BEBAS</span>${ib('close', 'X', 'Keluar dari kamera')}</div>
 <div class="finderBottom"><div class="lensLine"><span>−</span><input type="range" min=".8" max="2.5" step=".1" value="${world.lens}" aria-label="Perbesaran" id="lens"><span id="magnify">${world.lens.toFixed(1)}×</span></div>
 <div class="shutters">${ib('flip', 'Eye', 'Ubah kamera (C)')}${ib('take', 'Camera', 'Ambil foto (P)', 'captureBtn')}${ib('lines', 'Focus', 'Tampilkan atau sembunyikan kisi')}</div>
 </div></div>`
  const shutter = $('.captureBtn')
  shutter.onpointerdown = (e) => {
    if (e.isPrimary && e.button === 0) {
      e.preventDefault()
      take()
    }
  }
  shutter.onclick = (e) => {
    if (e.detail !== 0) e.stopPropagation()
  }
  $('#lens').oninput = (e) => setLens(+e.target.value)
}
function setLens(value) {
  world.lens = Math.round(clamp(value, 0.8, 2.5) * 10) / 10
  $('#lens').value = world.lens
  $('#magnify').textContent = world.lens.toFixed(1) + '×'
  world.still = false
}
function take() {
  if (panel !== 'finder') return
  if (!remember(frameJpg(), g.cp === 0 ? 'Kaki Prau' : names[g.cp]))
    return note('Foto belum berhasil diambil.', 'Camera')
  beep('photo')
  frameIndex = 0
  $('#overlay .finder').animate?.([{ background: '#fffa' }, { background: 'transparent' }], 280)
  note(
    albumSaved ? 'Tersimpan di Album perjalanan.' : 'Unduh foto lewat Album sebelum menutup halaman.',
    'Images',
  )
}
function leaveFinder() {
  world.turn = rig.turn
  world.pitch = rig.pitch
  world.lens = 0
  rig = null
  ui.hidden = false
  toast.classList.remove('on')
  closePanel()
}

// Bersihkan inventaris lama tanpa mengganti misi, pos, atau foto.
for (const run of [save?.current, save?.base]) {
  if (run?.inv) delete run.inv.pole
}
if (save?.current?.photos && !save.current.albumSynced) {
  const prev = save.current
  for (const [i, src] of Object.entries(prev.photos)) {
    if (photos[i] && !collection.some((p) => p.src === src))
      remember(src, photos[i], routes[prev.route].name + '  ·  ' + prev.name)
  }
  save.current.albumSynced = true
  if (save.base) save.base.albumSynced = true
  write('save', save)
}
stats.ends ??= []
window.addEventListener('pagehide', () => party.stop())
init()
