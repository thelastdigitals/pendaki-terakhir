// Semua peta tekstur dipakai bersama oleh potongan jalur dan antarperjalanan.
import * as T from 'three'
import { rng } from './trail.js'

const source = {}
const tex = {}
export const wet = { value: 0 }
const mossMap = { value: null }

export async function preloadNature() {
  await Promise.all(
    [
      'pohon',
      'tokoh',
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
    ].map(async (key) => {
      const img = new Image()
      img.src = ART[key]
      await img.decode()
      source[key] = img
    }),
  )
  for (const [name, image] of Object.entries(source)) {
    if (['pohon', 'tokoh', 'fajar'].includes(name)) continue
    const map = new T.Texture(image)
    if (name !== 'leaves') map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 4
    map.colorSpace = T.SRGBColorSpace
    map.needsUpdate = true
    tex[name] = map
  }
  mossMap.value = tex.clay
  tex.trees = new T.Texture(source.pohon)
  tex.trees.colorSpace = T.SRGBColorSpace
  tex.trees.needsUpdate = true
  // Langit ditulis langsung ke layar oleh shader, dalam ruang warna sRGB.
  tex.sky = new T.Texture(source.fajar)
  tex.sky.needsUpdate = true
  terrain.map = tex.gravel
  timber.map = tex.planks
  stone.map = tex.cliff
}
function cell(img, i, cols, rows, pad) {
  const w = Math.floor(img.width / cols),
    h = Math.floor(img.height / rows)
  const c = document.createElement('canvas')
  c.width = w - 2 * pad
  c.height = h - 2 * pad
  c.getContext('2d').drawImage(
    img,
    Math.round(((i % cols) * img.width) / cols) + pad,
    Math.round((Math.floor(i / cols) * img.height) / rows) + pad,
    c.width,
    c.height,
    0,
    0,
    c.width,
    c.height,
  )
  return c
}
export const portraitImage = (id) => cell(source.tokoh, id, 2, 2, 3).toDataURL('image/webp', 0.93)
export const dawn = () => tex.sky
export const canopy = () => tex.trees
export const materialMap = (name) => tex[name]

// Warna vertex medan menyimpan bobot rumput, cahaya setempat, dan jalur rumput kering.
export const terrain = new T.MeshPhongMaterial({
  side: T.DoubleSide,
  vertexColors: true,
  shininess: 18,
  specular: 0x161619,
})
terrain.onBeforeCompile = (shader) => {
  shader.uniforms.mossMap = mossMap
  shader.uniforms.soaked = wet
  shader.fragmentShader =
    'uniform sampler2D mossMap;uniform float soaked;\n' +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
       vec2 coord = vMapUv;
       vec3 soil=texture2D(map,coord).rgb;
       vec3 turf=texture2D(mossMap,coord*1.38).rgb;
       float cover=smoothstep(.06,.91,vColor.r+.85*(turf.g-soil.g));
       float shadow=clamp(vColor.g*(.84+.28*texture2D(map,coord*.28).r),.52,1.16);
       vec3 earth=mix(soil*vec3(1.16,1.09,1.04),turf*mix(vec3(.50,.78,.63),vec3(1.07,.93,.71),vColor.b),cover);
       diffuseColor.rgb *= earth*shadow*mix(1.,.67,soaked);
     `,
      )
      .replace('#include <color_fragment>', '')
      .replace(
        '#include <specularmap_fragment>',
        `
        float specularStrength = .09 + soaked * (1.-.76*cover) * smoothstep(.055,.21,soil.r)*3.5;
     `,
      )
}
export const timber = new T.MeshLambertMaterial({
  side: T.DoubleSide,
  vertexColors: true,
  flatShading: true,
})
timber.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <uv_vertex>',
    `
    #include <uv_vertex>
    vec3 N=abs(normal);
    vMapUv= (N.y>.65 ? position.xz : N.z>N.x ? position.xy:position.zy)*vec2(.67,.84);
  `,
  )
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <map_fragment>',
    `
    vec3 grain=texture2D(map, vMapUv).rgb;
    diffuseColor.rgb*=vec3(.23)+grain*vec3(2.86,3.76,4.92);
  `,
  )
}
export const stone = new T.MeshLambertMaterial({ side: T.DoubleSide, color: 0xffffff })
stone.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <map_fragment>',
    `
    vec3 rock=texture2D(map, vMapUv).rgb;
    diffuseColor.rgb*=vec3(.23)+rock*4.35;
  `,
  )
}

// Irisan bersilang di sekitar sumbu batang. Berbagi geometri dan atlas RGBA di semua jalur.
export function treeGeo(seed, far = false) {
  const rnd = rng(73 + seed)
  const pts = [],
    uv = [],
    indices = [],
    colors = []
  const species = seed === 1 ? 1 : 0,
    count = far ? 2 : 3
  const h = seed === 0 ? 10.2 : seed === 1 ? 9.4 : 12.6
  for (let f = 0; f < count; f++) {
    const a = (f * Math.PI) / count
    const width = h * (0.445 + rnd() * 0.12)
    const tint = 0.75 + rnd() * 0.38
    const off = pts.length / 3
    for (let i = 0; i <= 4; i++) {
      const y = (h * i) / 4
      for (let j = 0; j < 2; j++) {
        let x = (j - 0.5) * width
        pts.push(x * Math.cos(a), y, x * Math.sin(a))
        uv.push(species * 0.5 + 0.012 + 0.474 * (f % 2 === 0 ? j : 1 - j), 0.002 + (0.996 * i) / 4)
        colors.push(tint * 0.78, tint, tint * 0.96)
      }
      const n = off + i * 2
      if (i < 4) indices.push(n, n + 1, n + 3, n, n + 3, n + 2)
    }
  }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Profil berpenampang lonjong untuk model kain, sol, dan sambungan lengan/kaki.
export function shaped(sections, segments = 12, curve = 1) {
  const pos = [],
    idx = []
  const soften = (v) => Math.sign(v) * Math.pow(Math.abs(v), curve)
  for (const [j, [y, w, d, offset = 0]] of sections.entries()) {
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2,
        n = j * segments + i,
        k = j * segments + ((i + 1) % segments)
      pos.push(w * 0.5 * soften(Math.cos(a)), y, offset + d * 0.5 * soften(Math.sin(a)))
      if (j) idx.push(n - segments, n, k, k, k - segments, n - segments)
    }
  }
  for (let j = 1; j < segments - 1; j++) {
    const m = (sections.length - 1) * segments
    idx.push(0, j, j + 1, m, m + j + 1, m + j)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}
