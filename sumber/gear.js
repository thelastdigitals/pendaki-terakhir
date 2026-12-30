// Ilustrasi vektor mandiri. Semua gambar berbagi bidang 64 × 64, tanpa font atau URL luar.
const path = (d, fill, stroke = 'none', width = 2) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const edge = '#152333',
  glint = '#fff9df'
const ink = (d, color = edge, width = 2) => path(d, 'none', color, width)
const box = (x, y, w, h, c, r = 2) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
const circle = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const tilt = (a, body) => `<g transform="rotate(${a} 32 32)">${body}</g>`
function jacket(rain) {
  const light = rain ? '#ffe670' : '#ff9757',
    main = rain ? '#ffbf29' : '#ec532d',
    dark = rain ? '#ce741c' : '#a52c22'
  return (
    path('M21 16Q19 2 32 3T43 16L51 19L61 49L51 54L45 36L46 59H18L19 36L13 54L3 49L13 19Z', main, edge) +
    path('M20 16Q21 2 32 4Q45 4 44 15L32 24Z', light) +
    path('M23 14Q31 6 41 14L32 23Z', '#2a3544') +
    path('M20 20L18 58H32V24Z', light) +
    path('M45 23L47 46L52 54L60 49L54 47Z', dark) +
    path('M13 19L21 16L10 45L4 47Z', light) +
    path('M4 47L14 51L12 55L3 51ZM50 51L60 47L61 51L52 55ZM18 56H46V60H18Z', '#314156') +
    ink('M32 23V58M22 47L27 42M37 42L42 47', '#593231', 2.2) +
    ink('M34 26V39', glint, 1.5) +
    (rain
      ? ink('M19 31H30M34 31H45M10 31L17 33M46 33L54 31', '#e3feff', 3) +
        path('M48 5Q40 16 48 16Q56 16 48 5Z', '#90edff')
      : ink('M20 29H30M34 29H44M19 36H30M34 36H45M19 51H30M34 51H45', dark, 1.5))
  )
}
const water =
  box(23, 3, 18, 9, '#086acf') +
  box(24, 4, 15, 3, '#8de6ff') +
  path('M25 12H39V16Q46 20 46 25V52Q46 60 39 60H25Q18 60 18 52V25Q18 20 25 16Z', '#a5e7f9', edge) +
  path('M20 24Q25 21 32 24T44 24V53Q44 58 38 58H26Q20 58 20 53Z', '#3ab9ed') +
  path('M36 19L44 23V53Q44 59 35 58Z', '#1681c6') +
  box(17, 29, 30, 19, '#e8f9ff', 3) +
  path('M18 45L26 36L31 41L37 33L46 45V48H18Z', '#187ea9') +
  ink('M24 23V28M24 51V53', glint, 3)
const artwork = {
  tent:
    path('M3 49L22 12L44 16L62 48L41 56Z', '#e99525', edge) +
    path('M22 12L45 16L61 48L41 54Z', '#f3772c') +
    path('M23 13L43 17L52 33L33 32Z', '#ffad36') +
    path('M3 49L22 12L42 54Z', '#ffda56') +
    path('M10 48L22 21L35 51Z', '#192c3e') +
    path('M22 21L23 49L35 51Z', '#435362') +
    path('M3 46L41 51L61 45L62 50L41 57L2 52Z', '#365062') +
    ink('M2 50L22 11L42 55M22 11L1 36M44 16L63 40', '#fff1be', 2) +
    path('M38 27L44 27L49 35L42 35Z', '#713925') +
    ink('M31 15L49 51', '#ffe198', 1.6),
  bag: tilt(
    25,
    box(16, 3, 32, 58, '#145b53', 15) +
      box(17, 4, 27, 53, '#61c891', 13) +
      path('M18 22H46V46Q44 59 31 59Q22 59 18 48Z', '#259d79') +
      circle(32, 17, 11, '#b8f5a9') +
      circle(32, 18, 8, '#163847') +
      ink('M19 32H45M19 40H45M21 48H43', '#106657', 2) +
      ink('M20 24L34 31V54', '#ffcf63', 2.6) +
      box(32, 28, 5, 6, glint, 1),
  ),
  mat: tilt(
    -33,
    box(5, 18, 52, 30, '#4965c1', 6) +
      box(6, 16, 46, 26, '#79a6ff', 5) +
      path('M5 32H54V47H10Q5 46 5 40Z', '#354e91') +
      ink('M10 22H45', '#cbeaff', 3) +
      box(15, 16, 6, 32, '#212e48') +
      box(33, 16, 6, 32, '#212e48') +
      box(14, 29, 8, 6, '#f6ca77', 1) +
      box(32, 29, 8, 6, '#f6ca77', 1) +
      `<ellipse cx="51" cy="32" rx="10" ry="16" fill="#b0d9fc"/>` +
      ink('M52 43Q42 43 45 26Q49 15 55 23Q62 36 52 39Q46 38 49 28Q53 23 54 32', '#3953ab', 3),
  ),
  coat: jacket(false),
  raincoat: jacket(true),
  lamp: tilt(
    -13,
    ink('M6 39Q0 14 22 12Q55 8 57 34', '#496882', 10) +
      ink('M6 39Q0 14 22 12Q55 8 57 34', '#f38937', 3) +
      box(2, 31, 60, 14, '#e87528', 4) +
      box(3, 34, 58, 4, '#ffd068') +
      box(12, 20, 40, 32, '#132330', 9) +
      box(14, 22, 36, 27, '#5f7185', 7) +
      box(21, 17, 14, 6, '#ffbb3b') +
      circle(33, 36, 14, '#223643') +
      circle(33, 36, 11, '#ecead2') +
      circle(33, 36, 8, '#ffcf51') +
      circle(31, 34, 5, '#fffcef') +
      circle(18, 30, 2, '#ffac79'),
  ),
  water: tilt(12, water),
  extra:
    `<g transform="translate(-5,5) scale(.84)">${tilt(-12, water)}</g><g transform="translate(18,7) scale(.84)">${tilt(15, water)}</g>` +
    circle(50, 47, 11, '#118464') +
    ink('M50 41V53M44 47H56', 'white', 3),
  noodle: tilt(
    -9,
    path('M9 8H55L52 22V44L55 57H9L12 44V22Z', '#e73e29', edge) +
      path('M10 9H54L53 14H11ZM11 51H53L54 56H10Z', '#ffb432') +
      path('M12 23L52 15V26L12 36Z', '#fff0b2') +
      ink('M19 25L24 24M29 23L45 19', '#b63820', 3) +
      path('M15 37Q32 28 49 37Q44 51 32 50Q20 51 15 37Z', '#f9fbec') +
      path('M16 37Q30 24 48 36Q34 44 16 37Z', '#ffbc2b') +
      ink('M21 37Q23 30 28 35T37 34T44 36', glint, 2) +
      circle(24, 32, 4, '#8db650') +
      circle(38, 32, 6, '#fff5d2') +
      circle(38, 32, 3, '#ffac17'),
  ),
  coffee:
    ink('M43 27Q62 23 58 37Q55 46 45 46', '#ecf3ed', 5) +
    path('M7 22L11 50Q13 57 28 57Q45 57 47 50L49 22Z', '#32b6ac', edge) +
    path('M33 25H48L46 49Q45 55 33 56Z', '#138684') +
    box(5, 19, 46, 9, '#fff3ca', 4) +
    box(9, 21, 38, 4, '#572f1e') +
    path('M15 45L24 34L29 39L33 33L41 45Z', '#ffefc4') +
    ink('M18 15Q21 12 17 9M29 14Q26 10 30 5M40 15Q43 12 40 8', '#fffbeb', 2.7),
  snack: tilt(
    24,
    box(13, 7, 20, 53, '#7f3325') +
      box(14, 9, 18, 44, '#e3a141') +
      box(14, 19, 18, 19, '#9b4828') +
      box(30, 3, 22, 53, '#e23947') +
      path('M30 10L52 16V41L30 35Z', '#ffa728') +
      box(29, 3, 24, 5, '#ff8577') +
      box(29, 51, 24, 5, '#ff8577') +
      path('M42 13L33 28H40L37 39L49 23H42Z', glint) +
      ink('M16 13H27M34 46H48', glint),
  ),
  power: tilt(
    19,
    box(13, 6, 40, 55, '#263c50', 7) +
      box(12, 4, 37, 53, '#9cb1bd', 7) +
      box(14, 5, 30, 50, '#d9e4e6', 6) +
      box(18, 10, 22, 7, '#203544') +
      [0, 1, 2, 3].map((i) => box(20 + i * 5, 12, 3, 3, '#64f4c1', 0.4)).join('') +
      path('M33 21L20 37H28L24 49L39 31H31Z', '#fa9e21', '#925821', 1) +
      box(25, 56, 12, 3, '#142838', 1),
  ),
  trash:
    path('M21 5L31 9L43 4L38 17Q51 25 56 42Q61 58 48 58H15Q3 58 8 41Q12 29 25 17Z', '#3e866e', edge) +
    path('M29 17L16 48L13 54Q26 60 51 56L55 49Q54 30 36 17Z', '#245960') +
    path('M35 18L53 50L45 54Z', '#153a49') +
    ink('M22 16H40L49 22M17 32L24 23', '#f4cd6c', 3) +
    path('M24 47Q17 31 40 29Q43 49 24 47Z', '#b5e88b') +
    ink('M21 51L34 36', '#266746', 2),
  battery: [0, 1]
    .map(
      (k) =>
        `<g transform="translate(${k ? 10 : -10},${k ? 2 : -2})">${tilt(16, box(28, 5, 9, 6, '#bacbd2') + box(23, 10, 19, 47, '#72c888', 4) + box(23, 10, 19, 13, '#ffd05e', 3) + box(35, 11, 6, 45, '#0003') + box(23, 51, 19, 6, '#c8d2d1', 1) + ink('M32 13V20M29 16.5H35', '#56311e', 2) + path('M34 25L26 38H32L30 47L39 33H33Z', glint))}</g>`,
    )
    .join(''),
}
// Koordinat atlas 4 × 4. SVG tetap menjadi cadangan jika WebP gagal dimuat.
const slots =
  'tent bag mat coat lamp water noodle coffee snack power trash _ raincoat extra battery'.split(' ')
export function itemArt(key) {
  const n = slots.indexOf(key)
  return `<svg class="itemArt" data-item="${key}" style="--sx:${((n % 4) * 100) / 3}%;--sy:${(Math.floor(n / 4) * 100) / 3}%" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round"><ellipse cx="32" cy="58" rx="25" ry="4" fill="#0003"/>${artwork[key]}</svg>`
}
