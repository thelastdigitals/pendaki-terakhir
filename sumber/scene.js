import * as T from 'three'
import {
  stone,
  canopy,
  treeGeo,
  wet,
  dawn,
  shaped,
  terrain,
  timber,
  portraitImage,
  materialMap,
} from './nature.js'
import {
  Trail,
  clamp,
  mix,
  min,
  max,
  cos,
  sin,
  smooth,
  PI,
  abs,
  rng,
  atan2,
  names,
  alt,
} from './trail.js'
const V = T.Vector3,
  C = T.Color,
  group = (parent, x = 0, y = 0, z = 0) => {
    let a = new T.Group()
    parent.add(a)
    a.position.set(x, y, z)
    return a
  }
const unit = new T.BoxGeometry(),
  rockG = new T.DodecahedronGeometry(0.5),
  roundG = new T.IcosahedronGeometry(0.5, 1),
  cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10),
  cap = new T.CylinderGeometry(0.39, 0.49, 1, 9),
  cone = new T.ConeGeometry(0.5, 1, 8),
  tile = new T.PlaneGeometry(1, 1)
const lam = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true }),
  matte = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const vec = new V(),
  q = new T.Quaternion(),
  scale = new V(),
  up = new V(0, 1, 0),
  matrix = new T.Matrix4(),
  color = new C()
// Gabungkan geometri statis berwarna agar jumlah panggilan gambar tetap rendah.
class Batch {
  constructor() {
    this.p = []
    this.c = []
  }
  tri(a, b, d, col) {
    this.p.push(...a, ...b, ...d)
    color.set(col)
    for (let i = 0; i < 3; i++) this.c.push(color.r, color.g, color.b)
  }
  quad(a, b, c, d, col) {
    this.tri(a, b, d, col)
    this.tri(b, c, d, col)
  }
  obj(g, x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) {
    if (rx.isQuaternion) q.copy(rx)
    else q.setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    matrix.compose(vec.set(x, y, z), q, scale.set(w, h, d))
    color.set(col)
    let att = g.attributes.position,
      ix = g.index?.array,
      n = ix?.length || att.count
    for (let i = 0; i < n; i++) {
      vec.fromBufferAttribute(att, ix ? ix[i] : i).applyMatrix4(matrix)
      this.p.push(vec.x, vec.y, vec.z)
      this.c.push(color.r, color.g, color.b)
    }
    return this
  }
  box(...a) {
    return this.obj(unit, ...a)
  }
  ball(...a) {
    return this.obj(rockG, ...a)
  }
  pole(a, b, w, col, g = unit) {
    let p = new V(...a),
      d = new V(...b).sub(p),
      l = d.length()
    p.addScaledVector(d, 0.5)
    return this.obj(g, p.x, p.y, p.z, w, l, w, col, q.setFromUnitVectors(up, d.normalize()))
  }
  geo() {
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.computeVertexNormals()
    return g
  }
  add(p, mat = lam) {
    let m = new T.Mesh(this.geo(), mat)
    m.receiveShadow = mat === lam || mat === terrain || mat === timber
    m.castShadow = mat === lam || mat === timber
    p.add(m)
    return m
  }
}
export const coats = [0xf67019, 0x16baae, 0xe03742, 0x976bfa]
export class World {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.r.shadowMap.enabled = true
    this.r.shadowMap.type = T.PCFShadowMap
    this.r.setClearColor(0x122745)
    this.sc = new T.Scene()
    this.cam = new T.PerspectiveCamera(55, 1, 0.08, 220)
    this.sky = skyModel(this.sc)
    this.hemi = new T.HemisphereLight(0xa6cbff, 0x967688, 1.21)
    this.key = new T.DirectionalLight(0xb2deff, 2.07)
    this.key.position.set(-5, 9, -6)
    this.spot = new T.SpotLight(0xffedc2, 90, 26, 0.52, 0.7, 1.37)
    this.warm = new T.PointLight(0xff9639, 47, 12, 1.66)
    this.light2 = new T.PointLight(0xffa349, 33, 11, 1.66)
    this.rim = new T.DirectionalLight(0xffc181, 0.69)
    this.rim.position.set(5, 3, 5)
    this.spot.shadow.mapSize.set(512, 512)
    this.key.shadow.mapSize.set(1024, 1024)
    Object.assign(this.key.shadow.camera, {
      left: -10,
      right: 10,
      top: 10,
      bottom: -10,
      near: 0.25,
      far: 48,
    })
    this.key.shadow.normalBias = 0.036
    this.key.shadow.bias = -0.0006
    this.sc.add(this.key.target)
    this.spot.shadow.bias = -0.0009
    this.spot.shadow.normalBias = 0.03
    this.spot.shadow.camera.near = 0.25
    this.peers = []
    this.fx = effects(this.sc)
    this.sc.add(this.hemi, this.key, this.rim, this.spot, this.spot.target, this.warm, this.light2)
    this.sc.fog = new T.FogExp2(0x25506a, 0.021)
    this.parts = new Map()
    this.quality = 1
    this.tr = new Trail()
    this.zone = -99
    this.ghost = phantom(this.sc)
    this.avatar(0)
    let r = rng(),
      pos = [],
      rain = []
    for (let i = 0; i < 190; i++) pos.push((r() - 0.5) * 29, r() * 9 - 3, (r() - 0.5) * 26)
    for (let i = 0; i < 670; i++) {
      let x = r() * 27 - 13,
        y = r() * 17 - 6,
        z = r() * 27 - 13
      rain.push(x, y, z, x + 0.061, y - 0.46, z)
    }
    function geo(pos) {
      let g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      return g
    }
    this.dust = new T.Points(
      geo(pos),
      new T.PointsMaterial({
        size: 0.057,
        color: 0xffd586,
        transparent: true,
        opacity: 0.77,
        map: radial,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    this.rain = new T.LineSegments(
      geo(rain),
      new T.LineBasicMaterial({ color: 0xd6e9ff, transparent: true, opacity: 0.36, depthWrite: false }),
    )
    this.sc.add(this.dust, this.rain)
    treeMat.map = canopy()
    this.resize()
    this.reset(this.tr, 0)
  }
  avatar(id) {
    if (this.hero) dispose(this.hero.o)
    this.hero = person(this.sc, coats[id])
    this.hero.id = id
  }
  resize(q = this.quality) {
    if (q !== this.quality) {
      this.quality = q
      this.clear()
    }
    let w = this.r.domElement.clientWidth || innerWidth,
      h = this.r.domElement.clientHeight || innerHeight
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
    this.r.setPixelRatio(
      min(devicePixelRatio, [0.82, 1.25, 1.8][q], Math.sqrt([680000, 1570000, 3450000][q] / (w * h))),
    )
    this.r.setSize(w, h, false)
  }
  clear() {
    for (let a of this.parts.values()) dispose(a)
    this.parts.clear()
  }
  reset(tr, id) {
    this.tr = tr
    this.peers = []
    if (this.extras) dispose(this.extras.root)
    this.extras = features(this.sc, tr)
    this.clear()
    this.zone = -99
    this.turn = 0
    this.pitch = 0
    this.zoom = 4.84
    this.phase = 0
    this.face = 0
    this.hero.poseSpeed = 0
    this.hero.airborne = false
    if (this.hero.id != id) this.avatar(id)
  }
  // Hanya pertahankan potongan medan di sekitar pemain.
  load(s) {
    let n = Math.floor(s / 48),
      q = this.quality
    for (let [k, a] of this.parts)
      if (k < n - 1 || k > n + 2 + (q == 2)) {
        dispose(a)
        this.parts.delete(k)
      }
    let reach = [48, 69, 95][q]
    for (let i = max(-1, n - 1); i <= n + 2; i++)
      if (!this.parts.has(i) && i * 48 < this.tr.end + 12 && i * 48 < s + reach + 6)
        this.parts.set(i, chunk(this.sc, this.tr, i * 48, q))
    for (let [i, g] of this.parts) {
      let dist = max(0, i * 48 - s, s - 48 * (i + 1))
      g.visible = dist <= reach && (i >= n || dist < 22 || cos(this.turn) < 0.45)
      // Kelompok pendek memungkinkan mesin melewati vegetasi di luar pandangan.
      for (const patch of g.detail.children) {
        const ds = patch.userData.mid - s
        patch.visible = abs(ds) < [19, 29, 42][q] && ds * cos(this.turn) > -16
      }
    }
    let tr = this.tr,
      centers = [...tr.stops, tr.friend, tr.flower],
      idx = centers.findIndex((v) => abs(s - v) < (v == tr.flower ? 16 : v == tr.stops[4] ? 32 : 55))
    if (abs(s - tr.flower) < 16) idx = 7
    if (idx !== this.zone) this.location(idx, centers[idx])
  }
  location(i, s) {
    if (this.loc) dispose(this.loc)
    this.loc = group(this.sc)
    this.npcs = []
    this.door = this.fire = this.cat = null
    this.zone = i
    if (i < 0) return
    let tr = this.tr,
      o = this.loc,
      b = new Batch()
    o.position.set(tr.x(s), tr.y(s), -s)
    if (i !== 0 && i !== 5) o.rotation.y = -tr.yaw(s)
    let npc = (x, z, c, dir = PI, pack = true) => {
      let a = person(o, c, pack)
      a.o.position.set(x, 0.11, z)
      a.o.rotation.y = dir
      this.npcs.push(a)
      return a
    }
    if (i === 0) {
      this.door = entry(group(o, 0, 0, -12))
      let hut = group(o, 6.43, 0, -9.02)
      hut.rotation.y = -0.58
      cabin(hut, 0)
      let desk = group(o, -3.21, 0.01, -4.53)
      desk.rotation.y = 0.62
      let m = new Batch(),
        l = new Batch()
      m.box(0, 0.537, 0, 2.464, 1.043, 0.741, 0x814122).box(0, 1.098, 0, 2.657, 0.119, 0.9, 0xb37a43)
      m.box(0.32, 1.167, 0.01, 0.611, 0.048, 0.49, 0xfef2c3, 0, 0.237)
      lantern(desk, m, l, -0.927, 1.452, 0.19, 0.85)
      m.add(desk, timber)
      shade(desk, 0, 0.045, 0, 6.7, 3.5, 0x160c08, 0.94)
      shade(hut, 0, 0.042, 0.4, 12, 11, 0x110c10, 0.9)
      for (let k of [-1, 1]) {
        shade(o, 2.51 * k, 0.04, -12, 3.4, 3.1)
        shade(o, 3.14 * k, 0.039, -1.04, 2.3, 2.4)
      }
      l.add(desk, matte)
      sign(desk, 'REGISTRASI', 0.34, 0.731, 0.39, 1.62, 0.334)
      npc(-3.61, -5.19, 0x4ca984, PI + 0.64, false)
      flag(o, -4.74, 0.023, -5.11)
      npc(3.19, -6.98, 0xbe3030, 1.02)
      npc(3.93, -5.941, 0x456bab, -0.8)
      fence(o, b, 3.21, 2, 3.09, -4.8)
      fence(o, b, -3.11, 0.93, -3.72, -3.43)
      fence(o, b, -3.887, -6.657, -3.281, -12.76)
      let l2 = new Batch()
      for (let k of [-1, 1]) {
        b.box(k * 3.14, 1.021, -1.04, 0.185, 2.108, 0.194, 0x63321e)
        lantern(o, b, l2, 3.14 * k, 2.283, -1.04, 0.902)
      }
      l2.add(o, matte)
    } else if (i == 7) {
      let r = rng(15)
      for (let j = 0; j < 31; j++) {
        let x = -1.98 - r() * 0.52,
          z = r() * 1.44 - 0.73,
          h = r() * 0.544 + 0.441
        b.pole([x, 0.06, z], [x, h, z], 0.027, 0x7dab52)
        for (let k = 0; k < 6; k++)
          b.ball(x + sin(k) * 0.052, h, z + cos(k) * 0.05, 0.084, 0.105, 0.081, 0xffffd3)
        b.ball(x, h + 0.055, z, 0.084, 0.083, 0.084, 0xe0aa48)
      }
      sign(o, 'EDELWEIS', -2.23, 1.28, -0.72, 1.58, 0.313)
      b.box(-2.23, 0.657, -0.774, 0.097, 1.34, 0.071, 0x73452e)
    } else if (i == 6) {
      let h = npc(-1.632, 0, 0x73c0c7, PI + 0.52)
      h.body.rotation.x = -0.47
      h.o.scale.setScalar(0.95)
      b.ball(-2.44, 0.27, -0.22, 1.81, 0.98, 1.42, 0x536564)
    } else {
      let peak = i === 5,
        x = peak ? -2.18 : -2.41,
        z = peak ? -0.46 : -1.406
      b.box(x, 1.242, z, 0.185, 2.51, 0.155, 0x744523)
      sign(
        o,
        peak ? 'PUNCAK PRAU' : names[i].toUpperCase(),
        x,
        2.078,
        z + 0.109,
        peak ? 3.08 : 1.97,
        0.661,
      )
      sign(o, alt[i].toLocaleString('id-ID') + ' MDPL', x, 1.459, z + 0.11, 1.938, 0.446)
      if (peak) {
        flag(o, 2.322, 0.042, -0.393)
        instances(o, boulder, [[2.296, 0.06, -0.42, 1.45, 0.88, 0.99, 0.12, 0x655e54]])
      }
      if (i == 2 || i == 3) {
        let house = group(o, 6.38, 0, -1.917)
        house.rotation.y = -1.08
        cabin(house, i)
        npc(4.109, -0.743, i == 2 ? 0xc64422 : 0x117568, PI - 1.071, false)
        if (i == 2) {
          let cat = (this.cat = group(o, 2.46, 0.214, 0.431)),
            c = new Batch()
          c.ball(0, 0.167, 0, 0.33, 0.49, 0.423, 0xe27c2c).ball(
            -0.063,
            0.49,
            0.062,
            0.384,
            0.334,
            0.339,
            0xf09435,
          )
          c.ball(-0.091, 0.399, 0.159, 0.244, 0.167, 0.176, 0xfff2bf)
          for (let k of [-1, 1])
            c.obj(cone, -0.067 + k * 0.124, 0.651, 0.061, 0.111, 0.215, 0.118, 0xf09435).ball(
              -0.111 + k * 0.078,
              0.514,
              0.202,
              0.046,
              0.078,
              0.046,
              0x101318,
            )
          c.pole([0.066, 0.066, -0.138], [0.28, 0.547, -0.322], 0.082, 0xd78a42, cyl)
          c.add(cat)
        }
      } else if (i == 4) {
        tent(o, 4.292, -0.69, 0xf47a17, -1.071)
        this.own = group(o)
        tent(this.own, -4.476, -2.77, 0x419290, 0.789)
        tent(o, 4.451, -5.34, 0xae3c18, -0.41)
      }
      if (!peak) {
        this.fire = bonfire(o, -2.68, 1.08)
        let h = npc(-3.698, 1.4, 0xb85f23, -1.11)
        h.o.position.y = -0.343
        h.legs.forEach((leg, i) => {
          leg.rotation.x = i ? 1.16 : 1.06
          h.knees[i].rotation.x = -0.94
          h.rig.ankles[i].rotation.x = 0.94 - leg.rotation.x
        })
        b.box(-3.78, 0.224, 1.45, 0.49, 0.545, 1.39, 0x654123)
      }
    }
    b.add(o, timber)
  }
  place(s, d = 0, h = 0) {
    return new V(this.tr.x(s) + d, this.tr.y(s) + h, -s)
  }
  render(g, t, dt, menu = false, finish = 0) {
    if (this.lens && g) {
      g = { ...g, first: this.photoFirst }
      t = this.photoTime
    }
    const { sc, cam, tr, hero, spot, sky, ghost, warm, light2 } = this,
      s = menu ? 0 : g.s,
      d = menu ? (cam.aspect < 0.85 ? -0.97 : -1.52) : g.off
    if (g?.inside && !menu) {
      if (!this.insideScene) this.insideScene = interior()
      cam.position.set(0, 0.84, 1.65)
      cam.lookAt(0, 0.83, -1)
      cam.fov = cam.aspect < 0.85 ? 85 : 72
      cam.updateProjectionMatrix()
      this.r.render(this.insideScene, cam)
      return
    }
    this.load(s)
    if (this.zone === 4) this.own.visible = !!g?.pitched
    hero.o.visible = menu || !g.first || !!finish
    let rainy = !menu && g.rain,
      day = menu ? 0 : max(smooth(250, 391, g.minute), smooth(0, 6, finish)),
      sunset = smooth(0.15, 0.85, day)
    let fog = menu
      ? 0.019
      : [0.031, 0.041, 0.026][this.quality] + (rainy ? 0.011 : 0) + (tr.id == 1 ? 0.012 : 0)
    if (s > tr.end - 79) fog = mix(fog, 0.012, smooth(tr.end - 79, tr.end, s))
    sc.fog.density = fog + (ghost.visible ? 0.006 : 0)
    sc.fog.color.set(rainy ? 0x354958 : 0x27516a).lerp(color.set(0xffc18d), day)
    this.hemi.intensity = (menu ? 1.35 : 0.87) + 1.47 * day
    this.key.intensity = (menu ? 1.74 : 1.27) + day * 1.58
    this.key.color.set(0x9bd1ff).lerp(color.set(0xffca86), day)
    sky.u.day.value = day
    sky.u.gold.value = sunset
    wet.value = rainy ? 1 : 0
    sky.u.haze.value = rainy ? (1 - day) * 0.68 : 0
    this.key.position.set(mix(-5, 6, day), mix(9, 4, day), -6)
    this.hemi.color.set(0xaccaff).lerp(color.set(0xffefd6), day)
    this.rim.color.set(0xffc58b).lerp(color.set(0xffc38d), day)
    this.rim.intensity = menu ? 1.6 : 0.94 + 0.21 * day
    this.key.intensity *= 1 - 0.23 * day
    this.hemi.intensity *= 1 - 0.42 * day
    sky.stars.material.opacity = (1 - day) * (rainy ? 0.16 : 1)
    let portrait = cam.aspect < 0.85,
      walking = menu ? 0 : g.moving || 0
    this.phase += dt * cadence(walking)
    let player = this.place(menu ? 0.13 : s, d, 0.033)
    const motion = !menu && !finish ? this.motion : null
    const height = motion?.height || 0,
      squash = landingRecoil(motion?.landing) * 0.061
    const air = Math.min(1, height * 2.3)
    const landingDip = g?.bob ? squash : 0
    if (motion) player.y = tr.ground(s, d) + 0.033 + height
    this.key.castShadow = this.quality === 2 && !menu
    this.key.target.position.copy(player)
    this.key.position.multiplyScalar(2).add(player)
    hero.o.position.copy(player)
    const build = hero.id === 2 ? 1.12 : hero.id === 1 || hero.id === 3 ? 0.93 : 1
    hero.o.scale.set(build * (1 + squash * 0.32), 1 - squash, build * (1 + squash * 0.32))
    hero.shadow.position.y = (0.032 - height) / (1 - squash)
    hero.shadow.material.opacity = 0.97 - 0.5 * air
    this.face +=
      Math.atan2(sin((menu ? 0.29 : g.face) - this.face), cos((menu ? 0.29 : g.face) - this.face)) *
      (menu ? 1 : 1 - Math.exp(-dt * 12))
    hero.o.rotation.y = -this.face
    hero.anim(this.phase, walking, t, motion, dt)
    hero.shadow.rotation.x = -PI / 2 + (tr.y(s + 0.6) - tr.y(s - 0.6)) / 1.2
    hero.lamp.visible = !menu && g.light && cos(this.turn - this.face) < -0.15
    if (g?.crossing && !g.crossing.rope) {
      let b = g.crossing
      hero.body.rotation.z += -0.34 * b.x + 0.089 * b.wind
      hero.arms[0].rotation.z = -1.23 - b.wind * 0.14
      hero.arms[1].rotation.z = 1.23 - b.wind * 0.14
      for (let arm of hero.arms) arm.rotation.x *= 0.24
    }
    for (let [j, h] of this.npcs.entries()) {
      if (this.zone == 6) continue
      h.body.rotation.y = sin(t * 0.84 + j) * 0.16
      h.body.position.y = 0.918 + 0.012 * sin(t * 2 + j)
      h.arms[0].rotation.x = 0.16 + sin(t * 0.852 + j) * 0.223
    }
    if (this.cat) this.cat.rotation.y = -0.62 + sin(t * 1.8) * 0.33
    if (this.door) this.door.rotation.y = g?.reported && !menu ? 1.566 : 0
    if (this.fire) this.fire.scale.y = 1 + 0.165 * sin(t * 17)
    if (this.zone === 0) {
      warm.position.set(2.51, 2.78, -10.355)
      light2.position.set(-2.56, 2.62, -10.81)
      if (!menu && s < 7) light2.position.set(-2.38, 2.38, -3.31)
      warm.intensity = 47
      light2.intensity = 32
    } else {
      warm.position.copy(this.loc.localToWorld(new V(-2.63, 1.642, 1)))
      light2.position.copy(this.loc.localToWorld(new V(2.52, 2.95, 0.08)))
      warm.intensity = this.fire ? 41 + 3 * sin(16 * t) : 0
      light2.intensity = this.zone >= 2 && this.zone <= 4 ? 49 : 0
    }
    spot.intensity = !menu && g.light ? (g.char == 3 ? 132 : 81) : 0
    spot.distance = g?.char == 3 ? 38 : 26
    spot.castShadow = !!spot.intensity && this.quality > 0
    if (g?.horror && g.light && tr.ghosts.some((v) => v - s < 20 && v - s > 14))
      spot.intensity *= 0.69 + (g.soft ? 0.11 : 0.29) * sin(t * 6.7)
    let facing = g?.first ? this.turn : this.face
    let sx = sin(facing),
      sz = -cos(facing),
      lamp = player.clone().add(new V(0, 1.684 - squash * 1.66, 0))
    spot.position.copy(lamp).add(new V(sx * 0.38, 0, sz * 0.38))
    spot.target.position.copy(lamp).add(new V(sx * 8, -1.68 + tr.y(s - 8 * sz) - tr.y(s), sz * 8))
    if (menu) {
      cam.fov = portrait ? 60 : 52
      let a = portrait ? -0.048 : -Math.min(0.44, cam.aspect * 0.158)
      cam.position.set(0.116 * sin(t * 0.162), portrait ? 2.106 : 1.97, portrait ? 8.766 : 6.72)
      cam.rotation.set(
        (portrait ? -0.158 : 0.061) + sin(t * 0.31) * 0.002,
        -a + cos(t * 0.254) * 0.006,
        0,
        'YXZ',
      )
      sky.u.sun.value
        .set(
          portrait ? -0.076 : cam.aspect > 1.84 ? -0.087 : 0.092,
          portrait ? 0.298 : cam.aspect > 1.84 ? 0.315 : 0.369,
          -1,
        )
        .normalize()
    } else {
      cam.fov = portrait ? 68 : 58
      let expand = 1 - smooth(8, 33, min(...tr.stops.map((v) => abs(s - v))))
      let a = this.turn,
        z = this.zoom * (portrait ? 1.085 + expand * 0.245 : 1),
        bob = g.bob ? sin(this.phase * 2) * walking * 0.009 : 0
      let x = player.x - sin(a) * z,
        cs = s - cos(a) * z,
        y = player.y - 0.44 * height - landingDip + 2.472 + z * 0.133 + this.pitch * z + bob
      let shake = (g.shake || 0) * sin(t * 56)
      cam.position.set(x + shake, max(y, tr.ground(cs, x - tr.x(cs)) + 1.12), -cs)
      let target = player
        .clone()
        .add(
          new V(
            sin(a) * 1.43,
            1.291 -
              height * 0.19 -
              landingDip +
              min(0.442, (tr.y(s + 3) - tr.y(s)) * 0.5) +
              this.pitch * 0.063,
            -cos(a) * 1.43,
          ),
        )
      if (portrait) target.x -= 0.82 * (1 - smooth(3, 9, s))
      if (finish > 0) {
        let v = smooth(0, 4, finish),
          h = sin(t * 0.105) * 0.351
        cam.position.lerp(
          this.place(s, portrait ? -0.81 : h - 1.445, portrait ? 2.93 : 2.14).add(
            new V(0, 0, portrait ? 11.89 : 4.946),
          ),
          v,
        )
        target.lerp(this.place(s, portrait ? 0.06 : 1.12, 1.68).add(new V(0, 0, -5.4)), v)
      }
      cam.lookAt(target)
      if (g.first && !finish) {
        cam.fov = portrait ? 84 : 77
        let head = 1.58 - landingDip + (g.bob ? bob * 1.6 : 0)
        cam.position.copy(player).add(new V(shake, head, 0))
        cam.rotation.set(
          clamp(0.02 - this.pitch + (tr.y(s + 4 * cos(a)) - tr.y(s)) * 0.126, -1.07, 0.91),
          -a,
          0,
          'YXZ',
        )
        spot.target.position.y -= this.pitch * 6
      }
      if (g.crossing && !g.crossing.rope && g.bob) cam.rotateZ(0.033 * g.crossing.x)
      if (g.slip > 0) cam.rotateZ(0.095 * sin(g.slip * 5))
      sky.u.sun.value
        .set(
          mix(0.172, portrait ? 0.156 : 0.474, day),
          mix(0.42, finish ? 0.05 + 0.24 * smooth(2, 8, finish) : 0.037, smooth(0.15, 0.65, day)),
          -1,
        )
        .normalize()
    }
    cam.zoom = this.lens || 1
    cam.updateProjectionMatrix()
    sky.sky.position.copy(cam.position)
    ghost.visible = !!g?.haunt && !menu
    if (ghost.visible) {
      let a = g.haunt
      ghost.position.copy(this.place(s + a.range, 0.55, 0.09 + sin(t * 2) * 0.113))
      ghost.lookAt(player.x, ghost.position.y, player.z)
      ghost.children[0].material.opacity = clamp((3 - a.wait) * 0.65, 0.055, 1) * 0.91
    }
    this.dust.position.set(
      player.x + sin(t * 0.4) * 1.6,
      player.y + sin(t) * 0.47,
      player.z + cos(t * 0.33),
    )
    this.dust.visible = !rainy
    this.rain.visible = rainy && day < 0.91
    if (this.rain.visible) {
      let a = this.rain.geometry.attributes.position
      for (let j = 1; j < a.array.length; j += 6) {
        let y = a.array[j] - dt * 14
        if (y < -4) y += 17
        a.array[j] = y
        a.array[j + 3] = y - 0.48
      }
      a.needsUpdate = true
      this.rain.position.copy(player)
    }
    environment(this, g, t, dt, s, day, player, menu, finish)
    this.r.render(sc, cam)
  }
  portrait(id) {
    this.cards ??= []
    return (this.cards[id] ??= portraitImage(id))
  }
  photo(id) {
    let c = this.cam.clone(),
      o = this.loc,
      from = [
        [1.515, 1.798, 2.076],
        [-0.39, 1.14, 1.04],
        [-0.414, 1.74, 2.88],
        [-1.564, 2.43, 4.571],
        [0, 2.48, -0.4],
      ][id],
      to = [
        [3.991, 1.291, 1.123],
        [-2.17, 0.817, -0.331],
        [-2.39, 1.82, -1.39],
        [4.561, 1.954, -0.72],
        [this.cam.aspect < 0.85 ? 1.54 : 4, 3.27, -10],
      ][id]
    c.position.copy(o.localToWorld(new V(...from)))
    c.lookAt(o.localToWorld(new V(...to)))
    c.fov = 51
    c.aspect = 1.6
    c.updateProjectionMatrix()
    this.hero.o.visible = false
    this.sky.sky.position.copy(c.position)
    this.r.render(this.sc, c)
    let el = document.createElement('canvas')
    el.width = 480
    el.height = 300
    el.getContext('2d').drawImage(this.r.domElement, 0, 0, 480, 300)
    this.hero.o.visible = true
    return el.toDataURL('image/jpeg', 0.83)
  }
}
const common = new Set([terrain, timber, stone, unit, rockG, roundG, cyl, tile, cone, cap, lam, matte])
const pines = [0, 1, 2].map((i) => treeGeo(i)),
  distantPine = treeGeo(0, true),
  pebble = new T.OctahedronGeometry(0.54),
  boulder = new T.IcosahedronGeometry(0.518, 1)
// Variasi bentuk batu tanpa celah di antara segitiga.
const rockPositions = boulder.attributes.position
for (let j = 0; j < rockPositions.count; j++) {
  const x = rockPositions.getX(j),
    y = rockPositions.getY(j),
    z = rockPositions.getZ(j)
  const k = 1 + 0.092 * sin(12 * x + 5 * z) + 0.082 * sin(27 * y - 7 * x)
  rockPositions.setXYZ(j, x * k + 0.18 * y, Math.min(0.38, y * k * 0.87 - x * 0.28), z * k - 0.24 * y)
}
boulder.computeVertexNormals()
;[distantPine, pebble, boulder].forEach((v) => common.add(v))
let tuft = new Batch(),
  sparseGrass
for (let i = 0; i < 17; i++) {
  if (i === 6) sparseGrass = tuft.geo()
  const a = i * 2.4001,
    x = cos(a),
    z = sin(a),
    r = 0.06 + (i % 6) * 0.032
  const h = 0.2 + 0.05 * (i % 7),
    l = 0.31 + (i % 4) * 0.048,
    w = 0.018 + (i % 3) * 0.008
  let stem = [x * r, 0, z * r],
    side = [x * r + z * w, 0, z * r - x * w]
  const k = [x * l * 0.6, h * 0.71, z * l * 0.6],
    v = [k[0] + z * w * 0.68, k[1], k[2] - x * w * 0.68]
  tuft.quad(stem, side, v, k, i % 4 === 0 ? 0x697d36 : 0x344e2b)
  tuft.tri(k, v, [x * l, h, z * l], i % 4 === 0 ? 0xb9ad61 : 0x709142)
}
let grassG = tuft.geo()
;[...pines, grassG, sparseGrass].forEach((g) => common.add(g))
const instLam = new T.MeshLambertMaterial({ side: T.DoubleSide, flatShading: true })
common.add(instLam)
let leaf = instLam.clone()
leaf.vertexColors = true
common.add(leaf)
const treeClock = { value: 0 },
  windPower = { value: 1 }
leaf.onBeforeCompile = (shader) => {
  shader.uniforms.uClock = treeClock
  shader.uniforms.uWind = windPower
  shader.vertexShader =
    'uniform float uClock,uWind;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    transformed.x += uWind*.32*position.y*position.y*sin(uClock*2.42+instanceMatrix[3].x*.85+instanceMatrix[3].z*.59);
  `,
    )
}
let treeMat = new T.MeshLambertMaterial({
  vertexColors: true,
  alphaTest: 0.39,
  side: T.DoubleSide,
  alphaToCoverage: true,
})
common.add(treeMat)
treeMat.onBeforeCompile = (shader) => {
  shader.uniforms.uClock = treeClock
  shader.uniforms.uWind = windPower
  shader.vertexShader =
    'uniform float uClock;uniform float uWind;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  transformed.x += uWind*0.0026*position.y*position.y*sin(uClock*1.52+instanceMatrix[3].x*.21+instanceMatrix[3].z*.46);
  transformed.z += uWind*.007*position.y*cos(uClock+instanceMatrix[3].z*.4);`,
    )
  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    `#include <project_vertex>
 if(length((modelViewMatrix*instanceMatrix*vec4(0.,2.8,0.,1.)).xyz)<2.76){gl_Position=vec4(2.,2.,2.,1.);}`,
  )
}
function instances(p, geo, list) {
  if (!list.length) return
  let a = new T.InstancedMesh(
    geo,
    geo === boulder
      ? stone
      : !geo.attributes.color
        ? instLam
        : geo === grassG || geo === sparseGrass
          ? leaf
          : treeMat,
    list.length,
  )
  a.castShadow = geo !== grassG && geo !== sparseGrass && geo !== roundG && geo !== pebble
  a.receiveShadow = geo !== roundG
  list.forEach(([x, y, z, w, h, d, ry, col], i) => {
    matrix.compose(vec.set(x, y, z), q.setFromAxisAngle(up, ry), scale.set(w, h, d))
    a.setMatrixAt(i, matrix)
    a.setColorAt(i, color.set(col))
  })
  p.add(a)
  return a
}
function chunk(p, tr, start, ql) {
  let g = group(p),
    ground = new Batch(),
    terrainUV = [],
    misc = new Batch(),
    r = rng(4921 + start * 79),
    rocks = [],
    stones = [],
    far = [],
    pine = [[], [], []],
    grass = [],
    last
  for (let s = start; s <= start + 48; s += 1) {
    let row = [],
      perRow = rng(84289 * (s + 109)),
      w = tr.w(s),
      mid = tr.axis(s),
      points = [
        -48,
        -21,
        -12,
        -7,
        -4.6,
        -w - 0.36,
        -w,
        -w * 0.75,
        -w * 0.22,
        w * 0.13,
        w * 0.78,
        w,
        w + 0.36,
        4.6,
        7,
        12,
        21,
        48,
      ]
    const split = tr.gap(s)
    if (split > 0.01) {
      // Kedua cabang menyatu dengan tanah. Sisakan rumput di tengah.
      let a = split
      const right = [
        max(0.12, a - 1.88),
        max(0.35, a - 1.19),
        a + 0.4,
        a + 1.24,
        a + 1.82,
        a + 2.78,
        12,
        21,
        48,
      ]
      points = [...right.map((x) => -x).reverse(), ...right]
    }
    for (let j = 0; j < points.length; j++) {
      let a = points[j],
        path = j >= 6 && j <= 11
      let o = a + (perRow() - 0.5) * (path ? 0.21 : 0.32)
      let h = tr.ground(s, o) + (perRow() - 0.5) * (path ? 0.042 : abs(o) > 7 ? 0.32 : 0.085)
      if (tr.fork(s) >= 0 && abs(o) < 10) h = tr.y(s) - 0.023
      if (abs(s - tr.bridge) < 11)
        h -= smooth(11, 4, abs(s - tr.bridge)) * (6.7 + (tr.y(s) - tr.y(tr.bridge)))
      if (s > tr.end + 1)
        h = tr.y(tr.end) - Math.max(0, abs(o) - 4) * 0.52 - Math.pow(s - tr.end - 1, 1.27) * 0.64
      row.push([mid + o, h, -s])
      if (j && last) {
        const emit = (p) => {
          const s = -p[2],
            offset = abs(p[0] - tr.axis(s))
          const gap = tr.gap(s),
            w = gap > 0.01 ? 1.63 : tr.w(s)
          let cover = smooth(w - 0.44, w + 0.37, abs(offset - gap))
          cover = mix(cover, 1, smooth(tr.end - 0.3, tr.end + 2, s))
          const dry = s > tr.end - 93 || (s > tr.end * 0.69 && s < tr.end * 0.835)
          const lum =
            0.96 +
            0.07 * sin(p[0] * 1.79 + s * 0.69) -
            cover * 0.12 -
            0.12 * sin(s * 0.72 - p[0] * 0.47) ** 2
          ground.p.push(...p)
          terrainUV.push(p[0] * 0.365 + 0.029 * sin(s * 2.1), p[2] * 0.365 + 0.04 * cos(p[0] * 1.5))
          ground.c.push(cover, lum, dry ? 1 : 0)
        }
        // Pertahankan urutan acak untuk penempatan vegetasi versi lama.
        r()
        if (j < 6 || j > 12) r()
        r()
        emit(last[j - 1])
        emit(last[j])
        emit(row[j])
        emit(last[j - 1])
        emit(row[j])
        emit(row[j - 1])
      }
    }
    last = row
    if (s == start + 48) break
    if (s > tr.end) continue
    if (abs(s - tr.bridge) < 11) continue
    if (tr.fork(s) >= 0) {
      for (let k of [-1, 1]) {
        for (let j = 0; j < 8; j++)
          grass.push([
            mid + k * (tr.gap(s) + 1.85 + r() * 3.2),
            tr.y(s),
            -s - r(),
            1,
            0.72 + r(),
            1,
            r() * PI,
            0xfffbee,
          ])
        if (tr.gap(s) > 2.65) {
          const random = rng(107 * s + k + 97),
            v = 0.23 + random() ** 2 * 0.83
          if (random() < 0.56)
            rocks.push([
              mid + k * (0.37 + random() * 0.79),
              tr.y(s) - 0.077,
              -s,
              v * 1.22,
              v,
              v * 0.8,
              s,
              0x60675b,
            ])
          for (let j = 0; j < 12; j++) {
            const size = 0.5 + random() * 0.97
            grass.push([
              mid + k * (tr.gap(s) - 1.56) * random(),
              tr.y(s) - 0.043,
              -s - random(),
              size,
              size,
              size,
              random() * 6.28,
              0xd4dcae,
            ])
          }
        }
        if (s % 3 === 0)
          far.push([mid + k * (10 + r() * 6), tr.y(s) - 0.4, -s, 1, 1.19, 1, 0.1, 0xffffff])
      }
      continue
    }
    let view = (s > tr.end * 0.71 && s < tr.end * 0.82) || (s > tr.end * 0.343 && s < tr.end * 0.39)
    let near =
      abs(s - tr.hut) < 7 ||
      s < 17 ||
      tr.stops.some((v) => abs(v - s) < 8) ||
      abs(s - tr.friend) < 5 ||
      abs(s - tr.flower) < 5
    for (let k of [-1, 1]) {
      for (let i = 0; i < 2 + ql; i++) {
        let d = (i == 0 ? w + r() * 0.9 : w + 0.5 + r() * 4) * k,
          H = tr.ground(s, d),
          size = 0.13 + r() ** 2 * 0.97
        if ((s < 13 && abs(d) > 3.8) || (near && s > 19 && abs(d) < 4.9)) continue
        if (size < 0.21 && i > 0) continue
        rocks.push([
          mid + d,
          H - size * 0.016,
          -s + r() * 0.34,
          size * 1.39,
          size * (0.76 + 0.26 * cos(s * 4.2)),
          size,
          r() * PI,
          [0x5f6262, 0x51535b, 0x787568][i % 3],
        ])
      }
      for (let i = 0; i < 5 + 4 * ql; i++) {
        let d = (w + 0.15 + r() ** 2 * 5) * k,
          size = 0.43 + r() * 0.94
        if ((s < 13 && abs(d) > 4.6) || (near && s > 19 && abs(d) < 4.2 && i % 4)) continue
        grass.push([
          mid + d,
          tr.ground(s, d) - 0.097,
          -s - r() * 0.72,
          size,
          size,
          size,
          r() * 7,
          r() < 0.32 ? 0x92a28b : 0xfffbee,
        ])
      }
      let D = tr.end - s
      // Rumpun pengisi di belakang pagar dan di sekitar tempat singgah.
      if (D < 20 && D >= 0) {
        const seed = rng(3541 + s * 77 + 157 * k)
        for (let j = 0; j < 48; j++) {
          const x = (w + 0.06 + seed() * 4.7) * k,
            size = 0.47 + seed() * 0.92
          grass.push([
            mid + x,
            tr.ground(s, x) - 0.026,
            -s + seed(),
            size,
            size * 0.92,
            size,
            seed() * 6.28,
            seed() > 0.45 ? 0xe8bd88 : 0xf3e8a9,
          ])
          if (j % 11 === 0) {
            let h = tr.ground(s, x),
              l = 0.25 + seed() * 0.25
            misc.pole([mid + x, h, -s], [mid + x + 0.065, h + l, -s], 0.012, 0x9a814c)
            misc.obj(cap, mid + x + 0.079, h + l + 0.054, -s, 0.048, 0.156, 0.053, 0xf2ce8c, 0, 0, -0.21)
          }
        }
      }
      if (near && D > 35) {
        const seed = rng(49157 + s * 41 + 43 * k)
        for (let j = 0; j < (ql ? 24 : 9); j++) {
          const x = (4.3 + seed() * 6.9) * k,
            size = 0.48 + seed() * 0.94
          grass.push([
            mid + x,
            tr.ground(s, x) - 0.04,
            -s - seed(),
            size,
            size * 0.83,
            size,
            seed() * 6.28,
            seed() > 0.6 ? 0xe6c883 : 0xdde6ce,
          ])
        }
      }
      if (view && k === (s > tr.end * 0.7 ? -1 : 1)) {
        if (r() < 0.38) {
          let d = (w + 0.41 + r() * 0.91) * k,
            x = mid + d,
            h = tr.ground(s, d),
            l = 0.28 + r() * 0.43
          misc.pole([x, h, -s], [x, h + l, -s], 0.024, 0x638943)
          misc.ball(x, h + l, -s, 0.146, 0.137, 0.142, r() < 0.6 ? 0xf1ce97 : 0xc0a0ed)
        }
        continue
      }
      if (D > 62 || s < 0)
        for (let j = 0; j < (ql === 0 ? 2 : 3); j++) {
          let d = (j === 0 ? 5.32 + r() * 4.3 + abs(sin(tr.yaw(s))) * 1.71 : 10 + r() * 18) * k
          if ((near && abs(d) < 10.8) || r() < 0.43 || r() < smooth(230, 65, D) * 0.7) continue
          let t = r() * 0.96 + 0.51
          if (s < 65 && s > 0) {
            let angle = (mid + d) / (s + 6)
            if (angle > -0.405 && angle < 0.26) {
              if (s < 23) continue
              t *= 0.29
            } else if (angle < -0.405 && angle > -0.71) t *= 0.78
          }
          let rowOfTrees = abs(d) > 11.5 || (ql == 0 && abs(d) > 8) ? far : pine[Math.floor(r() * 3)]
          rowOfTrees.push([
            mid + d,
            tr.ground(s, d) - 0.25,
            -s,
            t,
            t * (0.77 + r() * 0.56),
            t,
            r() * 7,
            0xffffff,
          ])
        }
    }
    for (let i = 0; i < 3 + ql * 2; i++) {
      let d = (r() * 2 - 1) * w,
        size = 0.024 + r() ** 2 * 0.141
      stones.push([
        mid + d,
        tr.y(s) + 0.018,
        -s - r() * 0.57,
        size * 1.4,
        size * 0.48,
        size,
        r() * PI,
        i % 2 ? 0x594432 : 0xac8f68,
      ])
    }
    if (s > 21 && s < tr.end - 16 && !near) {
      if (s % 59 < 12 && s % 2 === 0)
        misc.box(mid, tr.y(s) + 0.071, -s, w * 1.71, 0.146, 0.245, 0x765137, 0.095)
      if (s % 77 < 22 && s % 2 === 0) {
        let k = sin(s * 0.029) > 0 ? 1 : -1,
          d = (w + 0.36) * k,
          x = mid + d,
          y = tr.y(s)
        misc.box(x, y + 0.55, -s, 0.132, 1.3, 0.136, 0x79492f)
        if (s % 77 < 20)
          for (let j of [0.48, 0.95])
            misc.pole(
              [x, y + j, -s],
              [tr.x(s + 2) + (tr.w(s + 2) + 0.36) * k, tr.y(s + 2) + j, -s - 2],
              0.083,
              0x885838,
            )
      }
      if (s % 39 === 0) {
        let k = s % 78 ? 1 : -1,
          x = mid + k * w,
          y = tr.y(s)
        misc
          .box(x, y + 0.76, -s, 0.18, 1.67, 0.18, 0x6d422c)
          .box(x, y + 1.26, -s, 0.194, 0.09, 0.198, 0xe4c17a)
        let l = new Batch()
        l.box(x, y + 1.52, -s, 0.201, 0.145, 0.204, 0xffd48a)
        l.add(g, matte)
        glow(g, x, y + 1.53, -s, 2.3, 0xffb84c, 0.67)
        if (s % 78) sign(g, '↑', x, y + 1.03, -s + 0.11, 0.53, 0.56)
      }
    }
  }
  let floor = ground.add(g, terrain)
  floor.geometry.setAttribute('uv', new T.Float32BufferAttribute(terrainUV, 2))
  misc.add(g, timber)
  if (ql && start < tr.end - 100) addUnderstory(g, tr, start)
  g.detail = group(g)
  const strips = Array.from({ length: 6 }, (_, i) => {
    const patch = group(g.detail)
    patch.userData.mid = start + 8 * i + 4
    return patch
  })
  for (const [geo, list] of [
    [boulder, rocks],
    [pebble, stones],
    [ql ? grassG : sparseGrass, grass],
  ]) {
    const batches = strips.map(() => [])
    for (const row of list) batches[clamp(Math.floor((-row[2] - start) / 8), 0, 5)].push(row)
    batches.forEach((batch, i) => instances(strips[i], geo, batch))
  }
  pine.forEach((arr, i) => instances(g, pines[i], arr))
  instances(g, distantPine, far)
  return g
}
let shrubGeometry, shrubMaterial
function addUnderstory(parent, tr, start) {
  if (!shrubGeometry) {
    shrubGeometry = new T.PlaneGeometry(1, 1)
    shrubGeometry.translate(0, 0.47, 0)
    const uv = shrubGeometry.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.012 + uv.getX(i) * 0.476, 0.512 + uv.getY(i) * 0.476)
    }
    shrubMaterial = new T.MeshLambertMaterial({
      map: materialMap('leaves'),
      alphaTest: 0.48,
      side: T.DoubleSide,
      alphaToCoverage: true,
    })
    common.add(shrubGeometry)
    common.add(shrubMaterial)
  }
  const random = rng(927 + start * 31)
  const bushes = new T.InstancedMesh(shrubGeometry, shrubMaterial, 24)
  for (let i = 0; i < 12; i++) {
    const s = start + 4 + i * 3.72
    const off = (tr.w(s) + 1.15 + random() * 2.25 + tr.gap(s)) * (i % 2 ? 1 : -1)
    const span = 0.48 + random() * 0.56
    const rotation = random() * PI
    for (let side = 0; side < 2; side++) {
      matrix.compose(
        vec.set(tr.axis(s) + off, tr.ground(s, off) - 0.045, -s),
        q.setFromAxisAngle(up, rotation + (side * PI) / 2),
        scale.set(span, span * 0.76, 1),
      )
      bushes.setMatrixAt(i * 2 + side, matrix)
    }
  }
  parent.add(bushes)
}
function lantern(o, b, l, x, y, z, k = 1) {
  b.box(x, y + 0.32 * k, z, 0.057 * k, 0.45 * k, 0.06 * k, 0x211e1b)
  for (let i of [-1, 1]) {
    b.box(x, y + 0.217 * i * k, z, 0.361 * k, 0.081 * k, 0.36 * k, 0x251c19)
    for (let j of [-1, 1])
      b.box(x + i * 0.138 * k, y, z + j * 0.138 * k, 0.036 * k, 0.395 * k, 0.036 * k, 0x332c24)
  }
  l.box(x, y, z, 0.27 * k, 0.431 * k, 0.27 * k, 0xffe3a0)
  glow(o, x, y, z + 0.17 * k, 3.85 * k, 0xff9020, 0.74)
}
// Segmen kain melengkung mengikuti angin, titik pangkal tetap pada tiang.
const flagCloth = new T.MeshLambertMaterial({
  side: T.DoubleSide,
  vertexColors: true,
  emissive: 0x1e0705,
})
common.add(flagCloth)
flagCloth.onBeforeCompile = (shader) => {
  shader.uniforms.windTime = treeClock
  shader.uniforms.windScale = windPower
  shader.vertexShader =
    'uniform float windTime,windScale;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
 #include <begin_vertex>
 transformed.z+= position.x*.11*windScale*sin(position.x*7.2-windTime*4.15+position.y*.64);
 transformed.y+= position.x*.043*sin(position.x*6.8-windTime*3.95);
 `,
    )
}
function flag(o, x, y, z) {
  const pole = new Batch(),
    fabric = new Batch()
  pole
    .obj(cyl, x, y + 1.27, z, 0.036, 2.54, 0.036, 0x827d75)
    .ball(x, y + 2.55, z, 0.068, 0.068, 0.068, 0xb7a170)
    .add(o)
  const v = (i, j) => [
    i * 0.049,
    2.515 - j * 0.318 - i * 0.003 + 0.027 * sin(i * 0.32),
    sin(i * 0.35) * 0.045,
  ]
  for (let i = 0; i < 22; i++)
    for (let j = 0; j < 2; j++)
      fabric.quad(v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1), j ? 0xfffcf1 : 0xf60c17)
  fabric.add(group(o, x, y, z), flagCloth)
}
function fence(o, b, x, z, x2, z2, n = 4) {
  for (let i = 0; i <= n; i++) {
    let a = mix(x, x2, i / n),
      d = mix(z, z2, i / n)
    b.box(a, 0.563, d, 0.19, 1.17, 0.185, 0x6b4028).box(a, 1.17, d, 0.21, 0.056, 0.209, 0x965a35)
  }
  for (let y of [0.4, 0.88]) b.pole([x, y, z], [x2, y, z2], 0.131, 0x955831)
}
function entry(o) {
  let b = new Batch(),
    l = new Batch()
  for (let k of [-1, 1]) {
    let x = 2.51 * k
    for (let j = 0; j < 4; j++)
      b.box(
        x,
        0.168 + j * 0.282,
        0,
        0.86 - j * 0.074,
        0.292,
        0.823 - j * 0.06,
        j % 2 ? 0x534945 : 0x69605b,
      )
    b.box(x, 2.835, 0, 0.449, 4.31, 0.498, 0x70432a)
    for (let j of [1.3, 1.42, 3.45, 3.58, 4.65]) b.box(x, j, 0, 0.49, 0.077, 0.539, 0x261e1a)
    b.pole([x, 2.89, 0.012], [x - k * 1.44, 4.225, 0.012], 0.231, 0x724126)
    b.pole([x, 3.66, 0], [x + k * 0.83, 4.405, 0], 0.221, 0x855335)
    b.box(x, 3.31, 0.499, 0.148, 0.135, 1.19, 0x9d6736)
    lantern(o, b, l, x, 2.734, 0.842, 1.26)
    b.pole([0, 5.38, 0], [k * 3.72, 4.788, 0], 0.237, 0x542e1e)
    b.box(k * 1.926, 5.096, 0, 4.145, 0.181, 1.246, 0x262329, 0, 0, -k * 0.154)
    b.box(k * 1.926, 5.071, 0.63, 4.15, 0.144, 0.128, 0x895833, 0, 0, -k * 0.154)
    fence(o, b, x, 0, x + k * 6.5, -3.9)
  }
  b.box(0, 4.405, 0, 7.26, 0.359, 0.441, 0x805137).box(0, 4.91, 0, 6.81, 0.236, 0.332, 0x8a5630)
  b.box(0, 4.202, 0.293, 4.56, 1.063, 0.23, 0x34251e)
  sign(o, 'GUNUNG PRAU', 0, 4.21, 0.419, 4.436, 0.916, '#ffe7ad', '#53321c')
  sign(o, '2.590 MDPL', 0, 3.51, 0.315, 1.97, 0.38, '#ffda87', '#40281e')
  b.add(o, timber)
  l.add(o, matte)
  let door = group(o, -2.38, 1.04, 0),
    d = new Batch()
  d.box(2.38, 0, 0, 4.76, 0.167, 0.18, 0xc34828)
  for (let j = 0; j < 6; j++) d.box(0.32 + j * 0.756, 0, 0, 0.346, 0.176, 0.192, 0xe3dfc4)
  d.add(door)
  return door
}
const mappedSurfaces = new Map()
function mappedSurface(name, scale) {
  if (mappedSurfaces.has(name)) return mappedSurfaces.get(name)
  const mat = new T.MeshLambertMaterial({
    map: materialMap(name),
    vertexColors: true,
    side: T.DoubleSide,
  })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
      #include <uv_vertex>
      vec3 axis = abs(normal);
      vMapUv = (axis.y > .57 ? position.xz : axis.z > axis.x ? position.xy : position.zy) * ${scale.toFixed(3)};
    `,
    )
  }
  mat.customProgramCacheKey = () => name
  common.add(mat)
  mappedSurfaces.set(name, mat)
  return mat
}
function cabin(o, shop) {
  const roof = new Batch(),
    renderPosts = new Batch()
  let b = new Batch(),
    l = new Batch(),
    r = rng()
  for (let i = 0; i < 14; i++) {
    let col = i % 2 === 0 ? 0x794126 : 0x925333
    b.box(0, 0.13 + i * 0.229, -0.53, 5.75, 0.211, 4.1, col)
  }
  b.tri([-2.88, 3.18, 1.51], [2.88, 3.18, 1.51], [0, 4.97, 1.51], 0x693721)
  for (let k of [-1, 1]) {
    for (let x of [-2.74, -0.51, 2.74])
      renderPosts.box(x, 1.619, k > 0 ? 1.577 : -2.58, 0.18, 3.24, 0.184, 0x4b291e)
    roof.box(1.693 * k, 4.062, -0.13, 4.057, 0.201, 5.976, 0xc5b7ac, 0, 0, -k * 0.544)
    b.box(1.696 * k, 4.05, 2.89, 4.048, 0.223, 0.191, 0x804321, 0, 0, -k * 0.544)
    b.box(2.733 * k, 1.605, 2.63, 0.16, 3.21, 0.164, 0x512f20)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++)
        l.box(
          k * 2.896,
          1.395 + j * 0.564,
          -1.175 + i * 0.585,
          0.059,
          0.494,
          0.503,
          j ? 0xffcf6a : 0xff9c36,
        )
    glow(o, k * 2.96, 1.7, -0.48, 5, 0xff8522, 0.41)
  }
  b.box(0, 3.217, 2.62, 6.24, 0.259, 0.231, 0x69381c)
  b.box(0, 0.104, 2.38, 6.13, 0.182, 1.867, 0x744a2a)
  b.box(-1.67, 1.263, 1.612, 1.188, 2.427, 0.068, 0x3f2c26)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++)
      l.box(-1.871 + i * 0.42, 1.541 + j * 0.499, 1.66, 0.359, 0.429, 0.039, 0xffc567)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++)
      l.box(0.032 + i * 0.508, 1.281 + j * 0.49, 1.612, 0.431, 0.406, 0.109, j == 0 ? 0xff952c : 0xffcc6c)
  b.box(1.021, 1, 1.77, 2.83, 0.127, 0.419, 0x764229)
  glow(o, 1, 1.771, 1.78, 6, 0xff8527, 0.48)
  glow(o, -1.61, 1.71, 1.771, 3.94, 0xff8025, 0.47)
  for (let i = 0; i <= 14; i++) {
    let x = -2.676 + i * 0.382,
      y = 3.14 - 0.325 * abs(sin((i * PI) / 7))
    l.ball(x, y, 2.787, 0.083, 0.117, 0.083, i % 3 ? 0xffdc82 : 0xffa032)
    glow(o, x, y, 2.81, 0.75, 0xff9c24, 0.67)
    if (i)
      b.pole(
        [x - 0.382, 3.14 - 0.325 * abs(sin(((i - 1) * PI) / 7)), 2.784],
        [x, y, 2.784],
        0.017,
        0x1c1512,
      )
  }
  lantern(o, b, l, -2.68, 2.41, 2.93)
  sign(o, shop ? 'WARUNG  •  POS ' + shop : 'BASECAMP', 0, 3.679, 2.95, 2.696, 0.608)
  if (shop) {
    b.box(0.149, 0.529, 3.41, 4.34, 1.014, 0.849, 0x6a3921).box(
      0.149,
      1.062,
      3.41,
      4.46,
      0.104,
      0.967,
      0xa16134,
    )
    for (let i = 0; i < 17; i++)
      b.ball(1.26 + r() * 0.71, 1.206 + r() * 0.167, 3.146 + r() * 0.55, 0.231, 0.204, 0.249, 0xcb843a)
    for (let i = 0; i < 3; i++)
      b.obj(cyl, -1.35 + i * 0.29, 1.23, 3.518, 0.166, 0.228, 0.166, i ? 0xe5e4cc : 0x24838a)
    for (let k of [-1, 1]) b.box(1.604, 1.177, 3.435 + k * 0.37, 1.15, 0.18, 0.08, 0xa9774e)
  }
  roof.add(o, mappedSurface('roof', 0.44))
  renderPosts.add(o, mappedSurface('bark', 0.66))
  const foundation = new Batch()
  foundation.box(0, 0.038, -0.53, 5.79, 0.22, 4.12, 0xac9c8c)
  foundation.add(o, mappedSurface('plaster', 0.82))
  b.add(o, timber)
  l.add(o, matte)
}
function bonfire(o, x, z) {
  let p = group(o, x, 0.1, z),
    b = new Batch(),
    l = new Batch()
  for (let i = 0; i < 9; i++) {
    b.ball(cos(i * 0.7) * 0.489, 0.048, sin(i * 0.7) * 0.489, 0.34, 0.26, 0.321, 0x575055)
    b.obj(cyl, 0, 0.167, 0, 0.127, 0.76, 0.127, 0x5d3019, PI / 2, i * 0.87)
    l.obj(
      cone,
      cos(i * 2) * 0.129,
      0.301,
      sin(i * 2) * 0.127,
      0.263,
      0.5 + cos(i) * 0.35,
      0.255,
      i % 2 ? 0xff9a24 : 0xffd65d,
      0.162,
      i,
    )
  }
  b.add(p)
  glow(p, 0, 0.428, 0.2, 4.994, 0xff720a, 0.87)
  return l.add(p, matte)
}
// Tenda kubah dengan busur rangka, teras, tali pasak, dan cahaya dari dalam.
function tent(o, x, z, c, yaw) {
  const p = group(o, x, 0.025, z),
    b = new Batch(),
    l = new Batch()
  p.rotation.y = yaw
  const roof = (u, v) => {
    const a = u * PI * 0.5,
      span = 1 - 0.23 * Math.pow(Math.abs(v), 2)
    return [1.47 * sin(a) * span, 0.052 + 1.645 * cos(a) * (1 - 0.27 * v * v), v * 1.59]
  }
  const canvas = new C(c)
  for (let j = -8; j < 8; j++)
    for (let i = -12; i < 12; i++) {
      let u = i / 12,
        v = j / 8
      const tone = canvas.clone().multiplyScalar(0.87 + 0.11 * cos(i * 0.34) + 0.027 * sin(j * 2.27))
      b.quad(
        roof(u, v),
        roof((i + 1) / 12, v),
        roof((i + 1) / 12, (j + 1) / 8),
        roof(u, (j + 1) / 8),
        Math.abs(i + 0.5) > 10.4 ? 0x242a31 : tone,
      )
      if (j === 7 || j === -8) {
        const k = j === 7 ? 1 : -1
        const entry = (n, level) => {
          let r = roof(n / 12, k)
          return [r[0] * (1 + (1 - level) * 0.19), level * r[1], r[2] + k * (1 - level) * 0.34]
        }
        const door = k > 0 && Math.abs(i + 0.5) < 5
        const layer = door ? l : b
        layer.quad(
          entry(i, 0),
          entry(i + 1, 0),
          entry(i + 1, 1),
          entry(i, 1),
          door ? new C(0xff9c3b).multiplyScalar(1.34 - 0.108 * abs(i)) : c,
        )
        b.pole(entry(i, 1), entry(i + 1, 1), 0.036, 0x39352c, cyl)
        if (door && i === 0) b.pole(entry(0, 0), entry(0, 1), 0.032, 0x482311, cyl)
        if (k === 1 && abs(i) === 5) b.pole(entry(i, 0), entry(i, 1), 0.045, 0xe9bb6a, cyl)
      }
    }
  for (const k of [-1, 1]) {
    const rail = (i) => {
      let v = roof(i / 16, (k * i) / 16)
      v[1] += 0.016
      return v
    }
    for (let i = -16; i < 16; i++) b.pole(rail(i), rail(i + 1), 0.026, 0x373533, cyl)
    for (const j of [-1, 1]) {
      const p = roof(k * 0.635, j * 0.63)
      b.pole(p, [k * 1.88, 0.01, j * 1.7], 0.009, 0xf6d192, cyl)
      b.pole([k * 1.88, 0, j * 1.7], [k * 1.902, 0.134, j * 1.7], 0.022, 0x2e3037, cyl)
    }
  }
  b.add(p)
  l.add(p, matte)
  shade(p, 0, 0.034, 0, 5.9, 6.35)
  glow(p, 0, 0.53, 1.944, 2.96, 0xff8832, 0.58)
}
function phantom(p) {
  let o = group(p),
    b = new Batch()
  b.obj(new T.CylinderGeometry(0.19, 0.505, 1.694, 10), 0, 0.963, 0, 1, 1, 1, 0xf2efdd)
  b.ball(0, 1.96, 0.07, 0.467, 0.573, 0.433, 0xc0b9ac)
  b.obj(roundG, 0, 2.043, -0.031, 0.629, 0.71, 0.58, 0x161423)
  for (let k of [-1, 1]) {
    b.obj(cap, 0.31 * k, 1.361, 0, 0.175, 0.903, 0.234, 0xe7e6d7, 0, 0, 0.157 * k)
    b.obj(cap, 0.191 * k, 1.757, 0.203, 0.222, 0.89, 0.191, 0x181522, 0.157, 0, k * 0.079)
  }
  b.add(
    o,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      opacity: 0.93,
    }),
  )
  glow(o, 0, 1.38, -0.41, 5, 0xd1eeff, 0.37)
  o.visible = false
  return o
}
function texture(w, h, paint) {
  let a = document.createElement('canvas')
  a.width = w
  a.height = h
  paint(a.getContext('2d'), w, h)
  let t = new T.CanvasTexture(a)
  t.colorSpace = T.SRGBColorSpace
  return t
}
const radial = texture(128, 128, (c) => {
  let g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let [p, a] of [
    [0, 1],
    [0.09, 0.66],
    [0.25, 0.34],
    [0.57, 0.095],
    [1, 0],
  ])
    g.addColorStop(p, 'rgba(255,255,255,' + a + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
common.add(radial)
function dispose(a) {
  a.removeFromParent()
  a.traverse((o) => {
    if (o.geometry && !common.has(o.geometry)) o.geometry.dispose()
    if (o.material && !common.has(o.material)) {
      if (o.material.map && !common.has(o.material.map)) o.material.map.dispose()
      o.material.dispose()
    }
    if (o.isInstancedMesh) o.dispose()
    if (o.isSkinnedMesh) o.skeleton.dispose()
  })
}
function glow(p, x, y, z, r = 2, col = 0xff972d, alpha = 0.7) {
  let m = new T.SpriteMaterial({
    map: radial,
    color: col,
    blending: T.AdditiveBlending,
    transparent: true,
    opacity: alpha,
    depthWrite: false,
    fog: false,
  })
  let a = new T.Sprite(m)
  a.position.set(x, y, z)
  a.scale.set(r, r, 1)
  p.add(a)
  return a
}
function shade(p, x, y, z, w, d, col = 0x030409, alpha = 0.94) {
  let a = new T.Mesh(
    tile,
    new T.MeshBasicMaterial({
      map: radial,
      color: col,
      transparent: true,
      depthWrite: false,
      opacity: alpha,
    }),
  )
  a.rotation.x = -PI / 2
  a.scale.set(w, d, 1)
  a.position.set(x, y, z)
  p.add(a)
  return a
}
function sign(p, txt, x, y, z, w, h, ink = '#fff2bd', wood = '#442c1e', yaw = 0) {
  let t = texture(768, Math.round((768 * h) / w), (c, W, H) => {
    if (wood) {
      c.fillStyle = wood
      c.fillRect(0, 0, W, H)
      let random = rng()
      for (let i = 0; i < 160; i++) {
        c.fillStyle = random() < 0.5 ? '#ffd88b10' : '#13080530'
        c.fillRect(random() * W, random() * H, random() * W, random() * 5)
      }
      c.strokeStyle = '#efba733f'
      c.lineWidth = 5
      c.strokeRect(9, 9, W - 18, H - 18)
      for (let X of [26, W - 26])
        for (let Y of [22, H - 22]) {
          c.beginPath()
          c.arc(X, Y, 5, 0, PI * 2)
          c.fillStyle = '#bb955f'
          c.fill()
        }
    }
    c.fillStyle = ink
    c.font = 'bold ' + H * 0.62 + 'px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(txt, W / 2, H * 0.54, W * 0.84)
  })
  let a = new T.Mesh(tile, new T.MeshBasicMaterial({ map: t, transparent: !wood, alphaTest: 0.2 }))
  a.position.set(x, y, z)
  a.rotation.y = yaw
  a.scale.set(w, h, 1)
  p.add(a)
  return a
}
function skyModel(scene) {
  let sky = group(scene),
    r = rng(991),
    u = {
      pano: { value: dawn() },
      haze: { value: 0 },
      day: { value: 0 },
      gold: { value: 0 },
      sun: { value: new V(0.1, 0.36, -1).normalize() },
    }
  let sphere = new T.Mesh(
    new T.SphereGeometry(195, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: u,
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 dir;uniform float day,gold,haze;uniform vec3 sun;uniform sampler2D pano;
 float hash(vec2 u){return fract(sin(dot(mod(u,1000.),vec2(17.1,3.79)))*4532.34);}
 float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec3 v=normalize(dir);float y=max(v.y,0.),ds=length(sun-v);
 vec3 top=mix(vec3(.015,.044,.115),vec3(.135,.4,.68),day);
 vec3 base=mix(vec3(.17,.475,.59),vec3(1.,.695,.434),day);
 base=mix(base,vec3(1.,.485,.207),gold*.76);
 vec3 col=mix(base,top,smoothstep(-.13,.65,y));
 vec2 st=vec2(atan(v.x,-v.z)*4.,y*22.);
 float cloud=n(st)*.53+.26*n(st*2.6)+.13*n(st*6.)+.08*n(st*13.);
 col+=mix(vec3(.028,.09,.14),vec3(.58,.26,.16),day)*smoothstep(.51,.84,cloud)*(1.-smoothstep(.23,.72,y));
 col+=vec3(.26,.40,.49)*exp(-ds*7.)*(1.-day)+vec3(1.,.6,.18)*exp(-ds*4.)*day;
 // Kabut jauh pada malam hari, kemudian warna asli panorama muncul saat fajar.
 float heading=atan(v.x,-v.z+0.00001);
 float elevation=asin(clamp(v.y,-1.,1.));
 vec2 uv=vec2(.5+heading*.49,.408+elevation*.95);
 // Lipat bagian belakang bidang pandang di sisi awan tanpa mengulang matahari.
 float side=abs(heading);
 if(side>1.)uv.x=(heading>0.?.99:.01)+.104*(side-1.);
 if(heading>1.)uv.x=.99-.08*(side-1.);
 uv.x=clamp(uv.x,.004,.996);
 vec3 photo=texture2D(pano,uv).rgb;
 float mist=smoothstep(.26,.48,elevation);

 float night=dot(photo,vec3(.2126,.7152,.0722));
 vec3 blue=vec3(.016,.06,.102)+vec3(.125,.254,.34)*night;
 float a=.018;
 float moon=(1.-smoothstep(a-.0007,a+.0007,ds))*(1.-smoothstep(.09,.46,day));
 vec3 lunar=vec3(.94,.95,.878)-.15*smoothstep(.43,.76,n(v.xy*182.)*.56+.44*n(v.xy*67.));
 col=mix(col,blue,1.-smoothstep(.202,.29,elevation));
 col+=vec3(.12,.19,.29)*exp(-ds*11.);
 col=mix(col,lunar,moon);
 vec3 zenith=mix(vec3(.31,.46,.73),vec3(.086,.24,.47),smoothstep(.5,1.25,elevation));
 vec3 morning=mix(photo,zenith,smoothstep(.43,.65,elevation));
 float low=1.-smoothstep(-.61,-.36,elevation);
 morning=mix(morning,vec3(.61,.65,.74),low);
 vec3 scene=mix(col,morning,smoothstep(.025,.98,day));
 float foggy=smoothstep(1.47,2.12,side);
 vec3 hazeCol=mix(vec3(.09,.18,.244),vec3(.84,.77,.72),day);
 scene=mix(scene,hazeCol,foggy*(1.-mist));
 scene=mix(scene,vec3(.17,.25,.31),haze);
 gl_FragColor=vec4(scene,1.);
 }`,
    }),
  )
  sky.add(sphere)
  sphere.renderOrder = -10
  let pos = [],
    colors = []
  for (let i = 0; i < 3650; i++) {
    let a = r() * 2 * PI,
      h = r() ** 1.25 * 1.39,
      b = 0.22 + r() ** 3 * 0.78
    pos.push(163 * cos(h) * sin(a), 163 * sin(h), -163 * cos(h) * cos(a))
    colors.push(b * 0.86, b, b)
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  let stars = new T.Points(
    geo,
    new T.PointsMaterial({
      vertexColors: true,
      size: 1.6,
      sizeAttenuation: false,
      fog: false,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  sky.add(stars)
  return { sky, u, stars }
}
// Dimensi model dalam meter. Sumbu pinggul, lutut, dan bahu bergerak sendiri.
const bootG = shaped(
  [
    [-0.06, 0.143, 0.27, -0.047],
    [-0.022, 0.151, 0.294, -0.054],
    [0.035, 0.149, 0.29, -0.049],
    [0.074, 0.142, 0.209, -0.018],
    [0.142, 0.126, 0.152, 0.012],
  ],
  12,
  0.71,
)
const soleG = shaped(
  [
    [-0.04, 0.148, 0.294, -0.055],
    [-0.022, 0.16, 0.304, -0.055],
    [0.008, 0.158, 0.298, -0.055],
  ],
  12,
  0.7,
)
const pantSkin = shaped(
  [
    [-0.748, 0.146, 0.164, -0.019],
    [-0.692, 0.158, 0.172, -0.017],
    [-0.59, 0.162, 0.18, -0.006],
    [-0.49, 0.173, 0.185, -0.008],
    [-0.433, 0.168, 0.184, -0.012],
    [-0.404, 0.181, 0.192, -0.02],
    [-0.375, 0.178, 0.196, -0.025],
    [-0.342, 0.176, 0.202, -0.02],
    [-0.28, 0.191, 0.203, -0.017],
    [-0.126, 0.213, 0.251],
    [0.028, 0.208, 0.23],
    [0.087, 0.142, 0.192],
  ],
  14,
)
const jacketG = shaped(
  [
    [-0.093, 0.447, 0.327],
    [-0.052, 0.472, 0.347],
    [-0.033, 0.45, 0.317],
    [0.016, 0.477, 0.36],
    [0.128, 0.423, 0.32],
    [0.23, 0.446, 0.315],
    [0.32, 0.481, 0.346],
    [0.413, 0.511, 0.318],
    [0.472, 0.443, 0.28],
    [0.516, 0.29, 0.228],
  ],
  16,
  0.82,
)
const sleeveSkin = shaped(
  [
    [-0.59, 0.113, 0.126],
    [-0.535, 0.129, 0.141],
    [-0.463, 0.143, 0.155],
    [-0.376, 0.154, 0.161],
    [-0.332, 0.154, 0.17],
    [-0.296, 0.168, 0.177],
    [-0.268, 0.172, 0.178],
    [-0.22, 0.17, 0.179],
    [-0.108, 0.165, 0.194],
    [-0.018, 0.192, 0.213],
    [0.042, 0.158, 0.17],
    [0.076, 0.087, 0.113],
  ],
  14,
)
const skullG = shaped(
  [
    [-0.133, 0.092, 0.126, -0.038],
    [-0.089, 0.161, 0.169, -0.021],
    [-0.018, 0.199, 0.22, -0.007],
    [0.057, 0.197, 0.232],
    [0.105, 0.184, 0.204],
    [0.142, 0.128, 0.138],
  ],
  16,
  0.86,
)
const packG = shaped(
  [
    [-0.356, 0.336, 0.221],
    [-0.295, 0.415, 0.303],
    [-0.156, 0.435, 0.313],
    [0.036, 0.412, 0.319],
    [0.21, 0.452, 0.335],
    [0.302, 0.423, 0.312],
    [0.348, 0.287, 0.214],
  ],
  14,
  0.54,
)
const pocketG = shaped(
  [
    [-0.5, 0.82, 0.68],
    [-0.39, 1, 0.94],
    [0.28, 1, 1],
    [0.46, 0.9, 0.89],
    [0.5, 0.73, 0.6],
  ],
  14,
  0.53,
)
const cloth = new T.MeshPhongMaterial({
  side: T.DoubleSide,
  vertexColors: true,
  shininess: 10,
  specular: 0x151619,
})
common.add(cloth)
cloth.onBeforeCompile = (shader) => {
  shader.uniforms.weave = { value: materialMap('cloth') }
  shader.vertexShader =
    'varying vec3 clothP;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nclothP=position;')
  shader.fragmentShader =
    'uniform sampler2D weave; varying vec3 clothP;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    float edge=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
    vec2 uv = vec2(clothP.x + clothP.z * .63, clothP.y) * 4.3;
    diffuseColor.rgb *= .91 + texture2D(weave, uv).r * .27;
    diffuseColor.rgb += vec3(.019,.027,.036) * edge * edge;
  `,
    )
}
class ClothBatch extends Batch {
  // Ratakan normal pada sambungan kain, pertahankan sudut keras gesper dan ritsleting.
  finish(mesh) {
    const g = mesh.geometry,
      n = g.attributes.normal,
      pos = g.attributes.position
    const sum = new Map(),
      keys = []
    for (let i = 0; i < pos.count; i++) {
      const key = pos.getX(i).toFixed(4) + ',' + pos.getY(i).toFixed(4) + ',' + pos.getZ(i).toFixed(4)
      keys.push(key)
      if (!sum.has(key)) sum.set(key, new V())
      sum.get(key).add(vec.fromBufferAttribute(n, i))
    }
    for (let i = 0; i < pos.count; i++) {
      const avg = sum.get(keys[i]).normalize()
      if (avg.dot(vec.fromBufferAttribute(n, i)) > 0.68) n.setXYZ(i, avg.x, avg.y, avg.z)
    }
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  add(parent) {
    return this.finish(super.add(parent, cloth))
  }
}
// Tiap anggota gerak memakai dua tulang dengan bobot campuran di sendi.
function joint(parent, name, x = 0, y = 0, z = 0) {
  const bone = new T.Bone()
  bone.name = name
  bone.position.set(x, y, z)
  parent.add(bone)
  return bone
}
function skinLimb(shape, upper, lower, tint, bendCenter, bendWidth) {
  const batch = new ClothBatch()
  batch.obj(shape, 0, 0, 0, 1, 1, 1, tint)
  const g = batch.geo(),
    skinIndex = [],
    skinWeight = []
  const position = g.attributes.position
  for (let i = 0; i < position.count; i++) {
    const influence = smooth(bendCenter + bendWidth, bendCenter - bendWidth, position.getY(i))
    skinIndex.push(0, 1, 0, 0)
    skinWeight.push(1 - influence, influence, 0, 0)
  }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(skinIndex, 4))
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(skinWeight, 4))
  const mesh = batch.finish(new T.SkinnedMesh(g, cloth))
  mesh.frustumCulled = false
  upper.add(mesh)
  mesh.updateWorldMatrix(true, true)
  lower.updateWorldMatrix(true, false)
  mesh.bind(new T.Skeleton([upper, lower]), mesh.matrixWorld)
}
const thighLength = 0.394,
  shinLength = 0.392
const cadence = (speed) => (speed > 0.045 ? min(12.8, 4.02 + 1.72 * speed) : 0)
const landingRecoil = (landing = 0) => sin(PI * clamp(landing) ** 2)
// Dua tulang mengejar target telapak sepatu pada bidang vertikal.
function placeFoot(hip, knee, ankle, height, forward, roll) {
  const distance = clamp(Math.hypot(height, forward), 0.23, thighLength + shinLength - 0.001)
  const bend =
    PI -
    Math.acos(
      clamp((thighLength ** 2 + shinLength ** 2 - distance ** 2) / (2 * thighLength * shinLength), -1, 1),
    )
  const angle =
    Math.atan2(forward, height) + Math.atan2(shinLength * sin(bend), thighLength + shinLength * cos(bend))
  hip.rotation.x = angle
  knee.rotation.x = -bend
  ankle.rotation.x = roll - angle + bend
}
function person(p, col = 0xe26119, pack = true, hat = 0x262939) {
  const o = group(p),
    pelvis = joint(o, 'pelvis'),
    body = joint(pelvis, 'spine', 0, 0.92),
    b = new ClothBatch(),
    arms = [],
    legs = [],
    knees = [],
    elbows = [],
    ankles = [],
    wrists = []
  const variant = coats.indexOf(col),
    skin = [0xb47758, 0xdca17c, 0x985941, 0xba805d][variant] || 0xbb8060
  const female = variant === 1 || variant === 3 || col === 0x229dcc
  const dark = 0x191f27,
    black = 0x10151b,
    pants = 0x353b40,
    trim = 0x3c4954,
    accent = 0xe99a38,
    leather = 0x684431
  const shell = new C(col).multiplyScalar(0.79)
  if (variant >= 0) hat = [0x232936, 0x184653, 0x262634, 0x292f43][variant]
  for (const k of [-1, 1]) {
    const side = k < 0 ? 'left' : 'right'
    const leg = joint(pelvis, side + '_hip', k * 0.116, 0.86),
      knee = joint(leg, side + '_knee', 0, -thighLength),
      ankle = joint(knee, side + '_ankle', 0, -shinLength)
    const l = new ClothBatch(),
      s = new ClothBatch()
    skinLimb(pantSkin, leg, knee, pants, -0.397, 0.082)
    l.obj(pocketG, k * 0.092, -0.213, 0.006, 0.049, 0.17, 0.161, 0x454a4c)
    l.box(k * 0.118, -0.158, 0.008, 0.014, 0.017, 0.144, 0x282d33)
    l.add(leg)
    s.obj(bootG, 0, -0.003, 0.019, 1, 1, 1, leather)
    s.obj(soleG, 0, -0.029, 0.019, 1, 1, 1, 0x19191b)
    s.obj(cyl, 0, 0.123, 0.021, 0.142, 0.039, 0.164, 0x2c2b2a)
    s.box(0, 0.071, 0.103, 0.045, 0.06, 0.011, 0x996535)
    for (let i = 0; i < 3; i++)
      s.box(0, 0.05 + i * 0.021, -0.1 + i * 0.016, 0.106, 0.011, 0.011, 0x272931)
    s.add(ankle)
    legs.push(leg)
    knees.push(knee)
    ankles.push(ankle)
    const arm = joint(body, side + '_shoulder', k * 0.253, 0.408, 0.019),
      m = new ClothBatch()
    const elbow = joint(arm, side + '_elbow', 0, -0.294),
      wrist = joint(elbow, side + '_wrist', 0, -0.296),
      hand = new ClothBatch()
    skinLimb(sleeveSkin, arm, elbow, shell, -0.294, 0.072)
    m.obj(cyl, 0, -0.127, 0, 0.177, 0.018, 0.201, k < 0 ? 0xefb659 : dark).add(arm)
    hand
      .obj(cyl, 0, 0.011, 0, 0.123, 0.051, 0.127, dark)
      .obj(roundG, 0, -0.061, -0.012, 0.116, 0.162, 0.139, 0x24262a)
      .obj(roundG, -k * 0.046, -0.048, -0.051, 0.068, 0.085, 0.084, 0x303030)
      .add(wrist)
    wrists.push(wrist)
    arms.push(arm)
    elbows.push(elbow)
    elbow.rotation.x = 0.41
    arm.rotation.z = 0.119 * k
  }
  b.obj(jacketG, 0, 0, 0, 1, 1, 1, shell)
    .obj(cyl, 0, 0.063, 0, 0.485, 0.08, 0.362, dark)
    .box(0, 0.073, -0.191, 0.094, 0.054, 0.026, 0x383d42)
    .box(0, 0.291, -0.172, 0.013, 0.424, 0.017, dark)
    .obj(roundG, 0, 0.483, 0.068, 0.476, 0.207, 0.376, shell)
    .obj(cyl, 0, 0.512, 0, 0.291, 0.114, 0.28, dark)
  for (const k of [-1, 1]) {
    b.pole([k * 0.13, 0.14, -0.141], [k * 0.182, 0.227, -0.116], 0.015, trim)
  }
  const neck = joint(body, 'neck', 0, 0.565)
  const head = new ClothBatch()
  head.obj(skullG, 0, 0.666, -0.034, 1, 1, 1, skin)
  head.obj(roundG, 0, 0.676, 0.017, 0.224, 0.225, 0.207, 0x231b18)
  head.obj(roundG, 0, 0.775, -0.021, 0.263, 0.233, 0.286, hat)
  head.obj(cyl, 0, 0.729, -0.021, 0.267, 0.087, 0.289, hat)
  b.obj(roundG, 0, 0.528, 0.042, 0.39, 0.158, 0.329, shell)
  head.obj(cyl, 0, 0.737, -0.027, 0.252, 0.031, 0.278, black)
  b.box(0, 0.743, -0.17, 0.101, 0.053, 0.041, trim).obj(
    cyl,
    0,
    0.743,
    -0.197,
    0.043,
    0.018,
    0.043,
    0xffe5ab,
    PI / 2,
  )
  for (const k of [-1, 1]) {
    head.obj(roundG, k * 0.099, 0.647, -0.028, 0.035, 0.069, 0.04, skin)
    head.obj(roundG, k * 0.042, 0.656, -0.138, 0.028, 0.013, 0.009, 0x291f1b)
    b.box(k * 0.043, 0.681, -0.14, 0.044, 0.009, 0.009, 0x35211a, 0, k * 0.21, -k * 0.12)
    if (female) head.obj(roundG, k * 0.086, 0.61, 0.036, 0.092, 0.246, 0.154, 0x261e1e)
  }
  head
    .obj(roundG, 0, 0.634, -0.147, 0.032, 0.053, 0.048, skin)
    .box(0, 0.585, -0.14, 0.06, 0.006, 0.005, 0x713e31)
  if (variant === 2) head.obj(roundG, 0, 0.566, -0.087, 0.165, 0.098, 0.127, 0x342521)
  if (female)
    for (let i = 0; i < 5; i++)
      head.obj(
        roundG,
        -0.11 - i * 0.014,
        0.536 - 0.045 * i,
        -0.109 - i * 0.016,
        0.079 - i * 0.007,
        0.099,
        0.084,
        0x241c19,
      )
  head.add(neck).position.y = -0.565
  if (pack) {
    const base = [0x25303b, 0x214743, 0x392c30, 0x353353][variant] || 0x24393e
    const panel = [0x4a5358, 0x396359, 0x624443, 0x505274][variant] || 0x425561
    b.obj(packG, 0, 0.292, 0.294, 0.99, 0.911, 1, base)
      .obj(pocketG, 0, 0.267, 0.463, 0.337, 0.364, 0.108, panel)
      .obj(pocketG, 0, 0.551, 0.344, 0.448, 0.17, 0.314, panel)
      .obj(pocketG, 0, 0.513, 0.377, 0.453, 0.032, 0.288, dark)
      .box(0, 0.389, 0.517, 0.264, 0.014, 0.009, dark)
      .box(0.102, 0.371, 0.527, 0.012, 0.05, 0.013, accent)
    for (let k of [-1, 1]) {
      b.pole([k * 0.16, 0.5, -0.12], [k * 0.148, 0.212, -0.168], 0.061, dark)
        .pole([k * 0.148, 0.212, -0.168], [k * 0.231, 0.073, -0.047], 0.047, dark)
        .pole([k * 0.16, 0.5, -0.12], [k * 0.158, 0.487, 0.21], 0.066, dark)
        .box(k * 0.151, 0.273, -0.195, 0.064, 0.04, 0.035, trim)
        .box(k * 0.148, 0.314, 0.516, 0.027, 0.467, 0.013, dark)
        .box(k * 0.148, 0.463, 0.527, 0.04, 0.056, 0.021, 0x737272)
        .box(k * 0.148, 0.46, 0.54, 0.024, 0.026, 0.01, dark)
        .box(k * 0.148, 0.538, 0.502, 0.03, 0.096, 0.015, black)
      b.obj(cyl, k * 0.239, 0.263, 0.32, 0.096, 0.239, 0.101, k < 0 ? 0x618591 : 0xcd582d)
        .obj(cyl, k * 0.239, 0.406, 0.32, 0.066, 0.058, 0.068, 0x1e2a32)
        .obj(pocketG, k * 0.231, 0.169, 0.314, 0.133, 0.19, 0.184, base)
      for (let j = 0; j < 3; j++)
        b.pole(
          [-0.119 * k, 0.144 + 0.067 * j, 0.522],
          [0.119 * k, 0.211 + 0.067 * j, 0.522],
          0.008,
          0x101920,
          cyl,
        )
    }
    const tan = variant === 1 ? 0x9d8861 : 0xb88853
    b.obj(cyl, 0, 0.016, 0.426, 0.169, 0.615, 0.169, tan, 0, 0, PI / 2)
    for (let k of [-1, 1]) {
      b.obj(cyl, k * 0.178, 0.016, 0.426, 0.179, 0.052, 0.179, black, 0, 0, PI / 2)
      for (let j = 0; j < 4; j++)
        b.obj(
          cyl,
          k * (0.309 + j * 0.002),
          0.016,
          0.426,
          0.141 - j * 0.03,
          0.004,
          0.141 - j * 0.03,
          j % 2 ? tan : leather,
          0,
          0,
          PI / 2,
        )
    }
    b.pole([-0.144, 0.32, -0.18], [0.145, 0.32, -0.18], 0.03, dark)
  }
  b.add(body)
  const lamp = glow(neck, 0, 0.178, -0.205, 0.22, 0xffefc3, 0.4)
  lamp.visible = false
  let shadow = shade(o, 0, 0.043, 0.065, 2.18, 1.58)
  shadow.material.polygonOffset = true
  shadow.material.polygonOffsetFactor = -1
  shadow.material.polygonOffsetUnits = -2
  return {
    o,
    body,
    arms,
    legs,
    knees,
    lamp,
    shadow,
    rig: { pelvis, neck, ankles, elbows, wrists },
    anim(phase = 0, speed = 0, time = 0, motion = null, dt = 0) {
      this.poseSpeed = dt ? mix(this.poseSpeed || 0, speed, 1 - Math.exp(-dt * 15)) : speed
      speed = this.poseSpeed
      const step = smooth(0.025, 1.36, speed)
      const run = smooth(2.6, 3.65, speed)
      const lift = motion?.height || 0
      const air = motion?.grounded === false || lift > 0.025
      if (air && !this.airborne) {
        this.lead = step > 0.25 ? (sin(phase) < 0 ? 0 : 1) : this.lead === 0 ? 1 : 0
      }
      this.airborne = air
      const impact = landingRecoil(motion?.landing)
      const airBlend = air
        ? max(smooth(0.005, 0.28, lift), smooth(0.4, 4.9, motion?.velocityY || 0) * 0.38)
        : 0
      const tuck = smooth(0.03, 0.63, lift)
      const forwardLean = clamp((motion?.velocityY || 0) * 0.031, -0.13, 0.13)
      const vertical = sin(phase) ** 2 * mix(0.021, 0.038, run) * step
      const hipDrop = 0.018 + 0.043 * run + vertical + impact * 0.068
      pelvis.position.y = -mix(hipDrop, 0.009, airBlend)
      body.position.y = 0.92 + sin(time * 2.2) * 0.003 * (1 - step)
      body.rotation.x = mix(0.065 + 0.18 * run, -0.035 + forwardLean, airBlend) + impact * 0.18
      neck.rotation.x = -body.rotation.x * 0.54
      neck.rotation.y = -cos(phase) * 0.076 * step * (1 - airBlend)
      body.rotation.y = cos(phase) * mix(0.1, 0.18, run) * step * (1 - airBlend)
      body.rotation.z = sin(phase) * 0.055 * step * (1 - airBlend)
      for (let i = 0; i < 2; i++) {
        const direction = i ? 1 : -1
        const angle = phase + i * PI
        const swing = cos(angle)
        const flight = max(0, -sin(angle))
        const stride = mix(0.19, 0.339, run) * step
        const footLift = flight ** 1.6 * mix(0.104, 0.234, run) * step
        const lead = i === this.lead
        const forward = mix(swing * stride, lead ? 0.18 + 0.18 * tuck : -0.17 - 0.12 * tuck, airBlend)
        const footHeight = mix(footLift, lead ? 0.14 + 0.32 * tuck : 0.12 + 0.085 * tuck, airBlend)
        const roll = mix(flight * (0.16 * swing + 0.13) * step, lead ? -0.11 : 0.35, airBlend)
        legs[i].rotation.z = direction * (0.018 + airBlend * 0.105 + impact * 0.043)
        legs[i].rotation.y = direction * (0.016 + airBlend * 0.093)
        placeFoot(legs[i], knees[i], ankles[i], 0.783 + pelvis.position.y - footHeight, forward, roll)
        arms[i].rotation.x =
          mix(-swing * mix(0.32, 0.79, run) * step - 0.075, lead ? -0.46 : 0.63, airBlend) + impact * 0.49
        arms[i].rotation.z = direction * (0.146 + 0.075 * run + 0.32 * airBlend + 0.11 * impact)
        elbows[i].rotation.x =
          mix(0.26 + mix(0.3, 1.08, run) * step + 0.14 * swing * step, lead ? 0.63 : 1.04, airBlend) +
          impact * 0.19
        wrists[i].rotation.x = -0.09 + 0.17 * swing * step * (1 - airBlend)
      }
    },
  }
}

// Jalur setapak kembar, papan simpang, dan jembatan mengikuti tinggi medan.
function features(sc, tr) {
  const root = group(sc),
    objects = []
  const spot = (s, reach = 53) => {
    let obj = group(root)
    obj.userData = { s, reach }
    objects.push(obj)
    return obj
  }
  const axis = (s, side) => tr.axis(s) + side * tr.gap(s)
  for (let [i, at] of tr.forks.entries()) {
    let o = spot(at + tr.spans[i] * 0.5, 68),
      b = new Batch(),
      l = new Batch()
    for (let s = at; s < at + tr.spans[i]; s++)
      for (let k of [-1, 1]) {
        if (k === 1 && tr.gap(s) < 0.08) continue
        if ((s - at) % 6 === 0 && tr.gap(s) > 2.4) {
          let x = axis(s, k) + k * 1.5,
            y = tr.y(s)
          b.box(x, y + 0.55, -s, 0.106, 1.15, 0.121, 0x804e36)
          l.box(x, y + 1.04, -s, 0.129, 0.114, 0.137, k === (i === 0 ? -1 : 1) ? 0x63ceff : 0xffb559)
          if (k === (i === 0 ? -1 : 1)) l.box(x, y + 0.84, -s, 0.129, 0.096, 0.132, 0x63ceff)
        }
      }
    let oak = group(o, tr.axis(at + 8), tr.y(at + 8), -at - 8)
    oak.rotation.y = -tr.yaw(at + 7)
    let n = new Batch()
    n.box(0, 1.24, 0, 0.136, 2.52, 0.135, 0x663f28).add(oak)
    sign(
      oak,
      ['← PITA BIRU', '← PADANG', '← HUTAN'][i],
      -0.53,
      2.18,
      0.09,
      2.26,
      0.49,
      i === 0 ? '#9beaff' : '#ffdc96',
    )
    sign(
      oak,
      ['TIANG PUTIH →', 'ANTENA →', 'SIMPUL →'][i],
      0.53,
      1.61,
      0.09,
      2.26,
      0.49,
      i === 0 ? '#ffe8c7' : '#9beaff',
    )
    let mid = at + Math.round(tr.spans[i] / 2),
      y = tr.y(mid)
    if (i === 0) {
      let x = axis(mid, -1) - 1.65
      b.box(x, y + 0.75, -mid, 0.24, 1.61, 0.26, 0x54341e)
      for (let j = 0; j < 2; j++) l.box(x, y + 0.96 + j * 0.24, -mid, 0.252, 0.124, 0.28, 0x46c7fc)
      sign(o, '17', x, y + 1.42, -mid + 0.155, 0.354, 0.24, '#443425', '#fce2be')
    }
    if (i === 1) {
      let x = axis(mid, 1) + 2
      b.ball(x, y + 0.3, -mid, 1.9, 1.58, 1.79, 0x46464a)
        .box(x, y + 1.34, -mid, 0.71, 0.48, 0.46, 0x485755)
        .box(x, y + 2.71, -mid, 0.049, 3.6, 0.049, 0x737881)
      for (let j = 0; j < 4; j++)
        b.box(x, y + 3 + j * 0.41, -mid, 1.86 - j * 0.33, 0.063, 0.055, 0x87888c)
      l.ball(x, y + 4.57, -mid, 0.108, 0.129, 0.108, 0xff5126)
      glow(o, x, y + 4.6, -mid, 1.64, 0xf54522)
    }
    if (i === 2)
      for (let j = 0; j < 8; j++)
        b.ball(axis(mid, 1) + 3, tr.y(mid + j) + 0.5, -mid - j, 3.8, 3.1, 2.17, 0x484441)
    b.add(o, timber)
    l.add(o, matte)
  }
  {
    let v = tr.bridge,
      o = spot(v, 51),
      b = new Batch(),
      r = rng(421)
    let pt = (s, d, h = 0) => [tr.axis(s) + d, tr.y(s) + h, -s]
    for (let j = -21; j < 21; j++) {
      let s = v + j * 0.5
      b.quad(
        pt(s, -1.69, 0.076),
        pt(s, 1.69, 0.076),
        pt(s + 0.472, 1.69, 0.076),
        pt(s + 0.472, -1.69, 0.076),
        j % 2 === 0 ? 0x835332 : 0xa97949,
      )
      for (let k of [-1, 1]) {
        if (j % 5 === 0) b.pole(pt(s, 1.52 * k, -0.35), pt(s, 1.52 * k, 1.15), 0.145, 0x442819)
        for (let h of [-0.062, 0.54, 1.06])
          b.pole(
            pt(s, 1.52 * k, h),
            pt(s + 0.5, 1.52 * k, h),
            h < 0 ? 0.24 : 0.07,
            h < 0 ? 0x5e3826 : 0xc4a27c,
          )
      }
    }
    for (let x = -44; x < 44; x += 2) {
      let X = tr.axis(v) + x,
        Y = tr.y(v) - 5.4
      for (let j = 0; j < 5; j++) {
        r()
        r()
        b.ball(X, Y - 0.3, -v + (j % 2 ? -1 : 1) * (4.4 + r()), 1 + r() * 2, 1.1 + r(), 1.85, 0x455562)
      }
    }
    b.add(o, timber)
    const river = new T.Mesh(tile)
    river.material = new T.MeshPhongMaterial({
      map: materialMap('water'),
      color: 0xa3c3c9,
      shininess: 48,
    })
    river.material.map.repeat.set(17, 2)
    common.add(river.material.map)
    river.rotation.x = -PI / 2
    river.scale.set(88, 10.4, 1)
    river.position.set(tr.axis(v), tr.y(v) - 5.34, -v)
    o.add(river)
    const fallsMap = materialMap('falls')
    const fallingWater = new T.MeshLambertMaterial({
      map: fallsMap,
      side: T.DoubleSide,
      color: 0xe1f3ee,
      transparent: true,
      depthWrite: false,
    })
    fallingWater.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec2 fallsUV;\n' +
        shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nfallsUV = uv;')
      shader.fragmentShader =
        'varying vec2 fallsUV;\n' +
        shader.fragmentShader.replace(
          '#include <alphatest_fragment>',
          `
          #include <alphatest_fragment>
          float edge = abs(fallsUV.x - .5) + .04 * sin(fallsUV.y * 21.);
          float foam = smoothstep(.08,.60,diffuseColor.g);
          diffuseColor.rgb += foam * vec3(.29,.32,.33);
          diffuseColor.a *= (1. - smoothstep(.25, .49, edge)) * smoothstep(.02, .11, fallsUV.y);
        `,
        )
    }
    const falls = new T.Mesh(tile, fallingWater)
    common.add(fallsMap)
    falls.position.set(tr.axis(v) + 19, tr.y(v) - 2.73, -v - 2.7)
    falls.scale.set(3.3, 5.4, 1)
    falls.rotation.y = -1.25
    o.add(falls)
    const cliff = new Batch()
    const edge = tr.axis(v)
    const base = tr.y(v)
    cliff.obj(roundG, edge + 22.4, base - 2.8, -v - 3.05, 6.2, 7.2, 8, 0x81857d)
    cliff.obj(roundG, edge + 20.6, base + 0.12, -v - 3.1, 4.7, 1.23, 5.75, 0x81877d)
    cliff.obj(roundG, edge + 20.2, base - 3.1, -v + 0.12, 3.95, 4.6, 2.1, 0x767d70)
    cliff.obj(roundG, edge + 19.8, base - 3.2, -v - 5.04, 4, 4.8, 2.2, 0x73796b)
    cliff.add(o, mappedSurface('cliff', 0.55))
  }
  {
    let s = tr.hut,
      h = spot(s),
      o = group(h, tr.axis(s), tr.y(s), -s)
    o.rotation.y = -tr.yaw(s)
    let b = new Batch(),
      l = new Batch()
    for (let i of [-1, 1])
      for (let k of [-1, 1]) b.box(i * 1.93, 1.403, k * 1.38, 0.183, 2.81, 0.18, 0x6b4126)
    b.box(0, 2.883, 0, 4.96, 0.171, 3.95, 0x466171, 0.092)
    b.box(-1.71, 0.441, 0, 0.46, 0.17, 2.89, 0x89583b)
    for (let i = 0; i < 8; i++) b.box(-1.96, 0.211 + i * 0.29, 0, 0.084, 0.244, 2.71, 0x724531)
    sign(o, 'PONDOK ANGIN', 0, 2.41, 1.511, 2.49, 0.457)
    lantern(o, b, l, 1.53, 2.14, 1.34, 0.88)
    b.add(o)
    l.add(o, matte)
  }
  return { root, objects }
}
function effects(sc) {
  let guide = person(sc, 0xffca23, false, 0xe7ad28),
    nisa = person(sc, 0x229dcc, true, 0x3c2130)
  let hikers = [person(sc, 0x399060), person(sc, 0xb34435)],
    stranger = phantom(sc)
  let badge = sign(guide.body, '17', 0.14, 0.406, -0.25, 0.196, 0.135, '#251f1b', '#fff0ce', PI)
  let vapor = Array.from({ length: 5 }, () => glow(sc, 0, 0, 0, 1, 0xe0eeff, 0.135))
  let banks = Array.from({ length: 9 }, () => glow(sc, 0, 0, 0, 19, 0x9ec9ec, 0.134))
  let lights = []
  for (let i = 0; i < 2; i++) {
    let beam = new T.SpotLight(0xffe3ad, 18, 11, 0.45, 0.74, 1.32)
    sc.add(beam, beam.target)
    lights.push(beam)
  }
  let village = group(sc),
    random = rng(441),
    pos = [],
    col = []
  for (let j = 0; j < 680; j++) {
    let x = random() * 130 - 65,
      z = (random() - 0.5) * 32
    let k = sin(x * 0.153) * 2.2 + z * 0.09
    pos.push(x, k, z)
    col.push(1, 0.28 + random() * 0.49, 0.064 + random() * 0.11)
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  let dots = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 2.17,
      sizeAttenuation: false,
      transparent: true,
      vertexColors: true,
      fog: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  village.add(dots)
  return { guide, nisa, hikers, stranger, vapor, banks, lights, village, dots, remotes: new Map() }
}
function nameLabel(p, name) {
  let map = texture(384, 68, (c, w, h) => {
    c.fillStyle = '#0b2036d9'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#a6efff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 37px Arial'
    c.fillText(name, w / 2, 35, 360)
  })
  let label = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false }))
  label.scale.set(1.75, 0.31, 1)
  label.position.y = 2.33
  p.add(label)
}
function environment(w, g, t, dt, s, day, player, menu, finish) {
  const { sc, tr, fx, cam } = w
  treeClock.value = t
  materialMap('water').offset.x = (t * -0.075) % 1
  materialMap('falls').offset.y = (t * 0.31) % 1
  for (let e of w.extras.objects) e.visible = abs(e.userData.s - s) < e.userData.reach
  let { guide, nisa, hikers, stranger, vapor, banks, village, dots, lights, remotes } = fx
  const enabled = !menu && !g?.inside,
    storm =
      enabled && ((g.story && !g.safe && !g.done.includes('storm') && abs(s - tr.hut) < 20) || g.gust > 0)
  if (storm) sc.fog.density += 0.023
  windPower.value = storm || g?.crossing ? 1.96 : 0.76
  guide.o.visible = enabled && g.story && !g.done.includes('guide') && abs(s - tr.signal) < 30
  if (guide.o.visible) {
    guide.o.position.copy(w.place(tr.signal + 2.15, -0.87, 0.065))
    guide.o.rotation.y = PI - tr.yaw(tr.signal) - 0.46
    guide.anim(0, 0, t)
  }
  let at = tr.forks[2] + Math.round(tr.spans[2] * 0.52)
  nisa.o.visible = enabled && g.story && (g.rescued || (g.paths[2] > 0 && abs(s - at) < 23))
  if (nisa.o.visible) {
    let a = g.rescued ? s + (finish ? 0 : 1.23) : at + 1.64
    nisa.o.position.copy(w.place(a, finish ? 1.045 : 1.04, 0.087))
    nisa.o.rotation.y = g.rescued ? (finish ? 0 : -tr.yaw(a)) : PI - tr.yaw(a) + 0.48
    nisa.anim(w.phase + 0.78, g.rescued ? g.moving : 0, t, null, dt)
  }
  let placeWalker = (h, a, d, dir) => {
    h.o.visible = enabled && !finish && abs(s - a) < 43 && a > 23 && a < tr.end - 19
    if (!h.o.visible) return
    h.o.position.copy(w.place(a, d, 0.095))
    h.o.rotation.y = -tr.yaw(a) + (dir ? PI : 0)
    h.anim(g.sec * 7.7, 1.55, t, null, dt)
    h.lamp.visible = true
  }
  for (let j = 0; j < 2; j++) {
    if (menu) {
      hikers[j].o.visible = false
      continue
    }
    let a =
      j === 0 ? (g.sec * 1.004 + 48) % (tr.end + 78) : tr.end + 18 - ((g.sec * 1.21) % (tr.end + 78))
    if (j === 1) a = tr.end + 18 - ((g.sec * 1.165 + tr.end - 129) % (tr.end + 78))
    placeWalker(hikers[j], a, j ? 0.91 : -0.94, j)
  }
  let visible = []
  for (let [id, h] of remotes)
    if (!enabled || !w.peers.find((u) => u.tag === id)) {
      dispose(h.o)
      remotes.delete(id)
    }
  if (enabled)
    for (let p of w.peers) {
      let h = remotes.get(p.tag)
      if (!h) {
        h = person(sc, coats[p.char])
        nameLabel(h.o, p.name)
        h.o.position.set(tr.axis(p.s) + p.off, tr.y(p.s) + 0.083, -p.s)
        remotes.set(p.tag, h)
      }
      h.o.visible = abs(s - p.s) < 59
      let x = tr.axis(p.s) + p.off
      if (abs(s - p.s) < 1.63 && abs(x - player.x) < 0.67) x += 0.83
      const groundY = tr.ground(p.s, p.off)
      const lift = p.lift || 0
      h.o.position.lerp(new V(x, groundY + 0.033 + lift, -p.s), dt ? 1 - Math.exp(-dt * 16) : 1)
      h.shadow.position.y = groundY + 0.068 - h.o.position.y
      h.o.rotation.y = -p.face
      h.lamp.visible = p.light
      h.walkPhase = (h.walkPhase || 0) + dt * cadence(p.moving)
      const previousLift = h.visualLift || 0
      const visualLift = mix(previousLift, lift, dt ? 1 - Math.exp(-dt * 19) : 1)
      const remoteVelocity = dt ? clamp((visualLift - previousLift) / dt, -5, 5) : 0
      h.visualLift = visualLift
      h.anim(
        h.walkPhase,
        p.moving,
        t,
        { height: visualLift, velocityY: remoteVelocity, grounded: visualLift < 0.02 && lift < 0.02 },
        dt,
      )
      if (h.o.visible && p.light) visible.push(h)
    }
  visible.push(...hikers.filter((h) => h.o.visible))
  for (let [i, l] of lights.entries()) {
    let h = visible[i]
    l.intensity = h ? 21 : 0
    if (h) {
      l.position.copy(h.o.position).add(new V(0, 1.85, 0))
      l.target.position.copy(h.o.localToWorld(new V(0, 0.06, -5.61)))
    }
  }
  stranger.visible = false
  if (enabled && g.horror && !finish) {
    let v = tr.ghosts.find((v) => s >= v - 39 && s < v - 16.5)
    if (v) {
      let q = v - 14,
        side = tr.yaw(q) > 0 ? -1 : 1
      stranger.visible = true
      stranger.position.copy(w.place(q, side * 3.2, 0.25))
      stranger.lookAt(player.x, stranger.position.y, player.z)
      stranger.children[0].material.opacity = 0.67 * smooth(2, 6, q - s)
    }
  }
  for (let [j, a] of banks.entries()) {
    let ahead = 10 + j * 4.15
    a.visible = enabled && !finish
    if (!a.visible) continue
    a.position.copy(w.place(s + ahead, sin(t * 0.13 + j * 7.5) * 7, 1.1 + (j % 3)))
    a.scale.set(32 + j, 4.6 + (j % 4) * 2.12, 1)
    a.material.opacity = (storm ? 0.29 : g.rain ? 0.16 : 0.097) * (1 - day)
  }
  for (let [j, a] of vapor.entries()) {
    a.visible = enabled && !finish && (g.heat < 84 || s > tr.end * 0.32 || g.rain || tr.id === 2)
    if (!a.visible) continue
    let v = (t * 0.43 - j * 0.036 + 1) % 1
    let d = 0.34 + v * 1.49,
      ang = g.first ? w.turn : w.face
    a.position.copy(player).add(new V(sin(ang) * d + v * 0.346, 1.568 + v * 0.57, -cos(ang) * d))
    let k = 0.11 + v * 0.98
    a.scale.set(k * 1.3, k, 1)
    a.material.opacity = 0.227 * sin(PI * clamp(v * 1.38))
  }
  village.visible = enabled && s > tr.end * 0.31 && day < 0.95
  village.rotation.y = PI * 0.5
  village.position.set(tr.axis(s) + 59, tr.y(s) - 10, -s + 5)
  dots.material.opacity = (1 - day) * 0.82
}
function interior() {
  let o = new T.Scene()
  o.background = new C(0x162944)
  let b = new Batch(),
    l = new Batch()
  for (let k of [-1, 1]) {
    b.quad([0, 2, 2], [1.71 * k, 0, 2], [1.71 * k, 0, -2], [0, 2, -2], k === 1 ? 0xb75222 : 0xd87622)
    for (let z of [-1.97, -1, 0.32, 1.38]) b.pole([0, 1.956, z], [1.68 * k, 0.02, z], 0.042, 0x4d3021)
    b.box(k * 0.871, 0.121, 0.156, 0.84, 0.193, 3.12, k < 0 ? 0x426056 : 0x34506f)
    for (let i = 0; i < 12; i++)
      b.obj(roundG, k * 0.871, 0.199, -1.23 + i * 0.246, 0.888, 0.25, 0.491, k < 0 ? 0x416455 : 0x39516f)
  }
  b.box(0, -0.01, 0, 3.47, 0.05, 4.1, 0x343138)
  b.tri([0, 2, -2], [1.71, 0, -2], [-1.71, 0, -2], 0xc7611f)
  let outside = new Batch()
  outside.tri([0, 1.51, -1.965], [1.05, 0, -1.965], [-1.05, 0, -1.965], 0x183044)
  let r = rng()
  for (let i = 0; i < 63; i++) {
    let y = r() * 1.16,
      x = (r() - 0.5) * (1.54 - y)
    outside.ball(x, y, -1.94, 0.011, 0.011, 0.013, 0xb7dcff)
  }
  for (let i = 0; i < 9; i++) {
    let x = -0.84 + i * 0.202,
      h = 0.23 + r() * 0.34
    outside.tri([x, 0.12, -1.866], [x + 0.09, h, -1.865], [x + 0.23, 0.12, -1.865], 0x09202b)
  }
  outside.add(o, matte)
  lantern(o, b, l, 0, 1.52, -0.54, 0.67)
  b.add(o)
  l.add(o, matte)
  let light = new T.PointLight(0xffb04c, 4.4, 6, 1.63)
  light.position.set(0, 1.36, -0.353)
  o.add(light, new T.HemisphereLight(0xcadfff, 0x644d41, 0.452))
  return o
}
