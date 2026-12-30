const fs = require('fs'),
  es = require('esbuild'),
  icons = require('lucide')
const read = (f) => fs.readFileSync(f, 'utf8')
const font = (f) => fs.readFileSync('node_modules/' + f + '.woff2').toString('base64')
const names =
  'MousePointer2 Scan MousePointerOff ArrowUpFromLine Package Images Download Aperture Focus Crop RotateCw Maximize2 Signal GalleryHorizontalEnd Plus Minus Users UsersRound Send CircleDot Milestone View Headphones LogIn DoorOpen Soup BookMarked Waypoints Footprints Wind CookingPot Shield RadioTower PersonStanding MountainSnow Mountain Compass Footprints MoveRight ArrowLeft ArrowRight ChevronRight ChevronLeft Trophy Settings2 Settings Volume2 VolumeX Maximize Minimize UserRound PenLine Tent TentTree Backpack Sun CloudRain CloudMoon Moon MoonStar Sunrise Trees Map MapPin BookOpen Camera Clock Clock3 Thermometer Droplets BatteryMedium Heart HeartPulse Zap Flame Utensils Apple Brain Eye Ghost Wind Coffee CupSoda ShoppingBag Cat HandHeart Flag Radio Flashlight FlashlightOff Play Pause X Check Lock LockKeyhole Route Navigation Navigation2 LocateFixed RotateCcw HelpCircle CircleHelp House Save TriangleAlert Info CircleCheck CirclePlus Timer Medal BadgeCheck Sparkles Snowflake Gauge PersonStanding Shirt ChevronDown ChevronUp ChevronFirst CircleDot Plus Minus SkipForward ArrowUp MoveUp CircleArrowUp ScanLine KeyRound Star Menu Lightbulb Archive TreePine PackageOpen Wallet MessageCircle ScanEye DoorOpen MountainSun Cable Plug CloudSun Waves SunMedium Cloud Haze CloudFog Image Trash2 CircleArrowRight MapPinned MoveDiagonal Loader Landmark'.split(
    ' ',
  )
let svgs = {}
for (let n of names)
  if (icons[n])
    svgs[n] = icons[n]
      .map(
        ([tag, att]) =>
          '<' +
          tag +
          ' ' +
          Object.entries(att)
            .map(([a, b]) => a + '="' + b + '"')
            .join(' ') +
          '/>',
      )
      .join('')
// Gabungkan semua aset lokal sekali saja. Versi HTML tidak memerlukan server aset.
const art = Object.fromEntries(
  [
    'menu',
    'tokoh',
    'barang',
    'rute',
    'pohon',
    'fajar',
    'clay',
    'gravel',
    'bark',
    'roof',
    'planks',
    'plaster',
    'water',
    'falls',
    'cliff',
    'cloth',
    'leaves',
  ].map((name) => [
    name,
    'data:image/webp;base64,' + fs.readFileSync('assets/' + name + '.webp').toString('base64'),
  ]),
)
let css = (read('style.css') + '\n' + read('glass.css') + '\n' + read('fajar.css'))
  .replace('%ANTON%', font('@fontsource/anton/files/anton-latin-400-normal'))
  .replace(
    '%PLUS%',
    font('@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal'),
  )
let licenses = ['three', 'lucide', '@fontsource/anton', '@fontsource-variable/plus-jakarta-sans']
  .map((x) => x + '\n' + read('node_modules/' + x + '/LICENSE'))
  .join('\n\n')
async function main() {
  for (let test of process.argv.includes('--test') ? [true, false] : [false]) {
    // Load project modules from the working directory.
    const localModules = {
      name: 'local',
      setup(build) {
        const files = {
          'app.js': 'app.js',
          './app.js': 'app.js',
          './trail.js': 'trail.js',
          './party.js': 'party.js',
          './controls.js': 'controls.js',
          './gear.js': 'gear.js',
          './nature.js': 'nature.js',
          './backup.js': 'backup.js',
          './scene.js': 'scene.js',
          three: 'node_modules/three/build/three.module.js',
        }
        build.onResolve({ filter: /.*/ }, ({ path }) => ({ path: files[path], namespace: 'local' }))
        build.onLoad({ filter: /.*/, namespace: 'local' }, ({ path }) => ({ contents: read(path) }))
      },
    }
    let js = (
      await es.build({
        entryPoints: ['app.js'],
        bundle: true,
        write: false,
        target: 'es2020',
        minify: true,
        define: { ICONS: JSON.stringify(svgs), ART: JSON.stringify(art), TEST: String(test) },
        plugins: [localModules],
        legalComments: 'inline',
      })
    ).outputFiles[0].text
    let html =
      '<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><meta name="theme-color" content="#07121c"><title>Pendaki Terakhir 2.3 • Misteri Gunung Prau</title><style>' +
      css +
      '</style><body><div id="stage"><canvas id="world"></canvas><main id="ui"></main><div id="overlay"></div><div id="toast" role="status"></div></div><script>' +
      js.replace(/<\/script/gi, '<\\/script') +
      '</script>\n<!--\n' +
      licenses.replaceAll('--', '—') +
      '\n--></body></html>'
    fs.mkdirSync('../outputs', { recursive: true })
    fs.writeFileSync(test ? 'test.html' : '../outputs/Pendaki Terakhir.html', html)
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
