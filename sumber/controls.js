// Mekanik sementara tidak diserialisasi. Progres dan checkpoint lama tetap kompatibel.
const JUMP_COST = 3,
  LAUNCH_SPEED = 5.05,
  GRAVITY = 14.8
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const isCtrl = (code) => code === 'ControlLeft' || code === 'ControlRight'
const typing = (el) => el?.isContentEditable || el?.matches?.('input,textarea,select,[role=textbox]')

export class TrailControls {
  constructor({ canvas, enabled, player, trail, world, feedback, changed, sensitivity }) {
    this.canvas = canvas
    this.enabled = enabled
    this.player = player
    this.trail = trail
    this.world = world
    this.feedback = feedback
    this.changed = changed
    this.sensitivity = sensitivity
    this.isCameraLocked = false
    this.pending = false
    this.intent = 0
    this.motion = {}
    this.resetMotion()
    this.events = new AbortController()
    const listen = (target, name, handler) =>
      target.addEventListener(name, handler, { signal: this.events.signal })
    listen(document, 'pointerlockchange', () => this.syncLock())
    listen(document, 'pointerlockerror', () => this.blocked(this.intent))
    listen(document, 'mousemove', (e) => {
      if (!this.isCameraLocked || !this.enabled() || document.pointerLockElement !== canvas) return
      this.deltaX += e.movementX || 0
      this.deltaY += e.movementY || 0
    })
    listen(canvas, 'contextmenu', (e) => {
      if (this.enabled()) e.preventDefault()
    })
    listen(canvas, 'auxclick', (e) => {
      if (this.enabled()) e.preventDefault()
    })
    listen(window, 'blur', () => this.unlock())
    listen(document, 'visibilitychange', () => {
      if (document.hidden) this.unlock()
    })
  }
  resetMotion() {
    Object.assign(this.motion, { groundY: 0, y: 0, height: 0, velocityY: 0, grounded: true, landing: 0 })
  }
  sampleGround() {
    const p = this.player()
    return this.trail().ground(p.s, p.off)
  }
  jump() {
    if (!this.enabled() || !this.motion.grounded) return
    const p = this.player()
    if (p.slip > 0) return this.feedback('Tunggu sampai pijakanmu stabil.', 'Footprints')
    if (p.sta < JUMP_COST)
      return this.feedback('Stamina kurang untuk melompat. Berhenti sebentar.', 'Zap')
    const groundY = this.sampleGround()
    Object.assign(this.motion, {
      groundY,
      y: groundY,
      height: 0,
      velocityY: LAUNCH_SPEED,
      grounded: false,
      landing: 0,
    })
    p.sta = Math.max(0, p.sta - JUMP_COST)
    this.changed()
  }
  // Integrasi balistik terhadap ketinggian dunia. Permukaan mengikuti lintasan baru saat berjalan.
  step(dt) {
    const m = this.motion
    m.groundY = this.sampleGround()
    if (m.grounded) {
      m.y = m.groundY
      m.landing = Math.max(0, m.landing - dt / 0.22)
      return
    }
    m.y += m.velocityY * dt - 0.5 * GRAVITY * dt * dt
    m.velocityY -= GRAVITY * dt
    if (m.y <= m.groundY) {
      m.y = m.groundY
      m.grounded = true
      m.velocityY = 0
      m.landing = 1
    }
    m.height = Math.max(0, m.y - m.groundY)
  }
  key(event) {
    if (event.code === 'Escape') {
      this.unlock()
      return false
    }
    if (!isCtrl(event.code) && event.code !== 'Space') return false
    if (typing(event.target) || event.isComposing || !this.enabled()) return false
    if (event.altKey || event.metaKey) return false
    event.preventDefault()
    if (!event.repeat) {
      if (isCtrl(event.code)) this.toggle()
      else this.jump()
    }
    return true
  }
  toggle() {
    if (!this.enabled()) return
    if (this.isCameraLocked || this.pending || document.pointerLockElement === this.canvas) {
      this.unlock()
      return
    }
    this.pending = true
    const id = ++this.intent
    try {
      const result = this.canvas.requestPointerLock()
      // Beberapa peramban hanya mengirim event, lainnya juga mengembalikan Promise.
      result?.catch?.(() => this.blocked(id))
      this.timeout = setTimeout(() => {
        if (this.pending && this.intent === id) {
          if (document.pointerLockElement === this.canvas) this.syncLock()
          else this.blocked(id)
        }
      }, 1400)
    } catch {
      this.blocked(id)
    }
  }
  blocked(id) {
    if (!this.pending || id !== this.intent) return
    this.unlock()
    if (this.enabled())
      this.feedback('Kunci kamera diblokir. Tahan tombol kanan atau tengah lalu seret.', 'Eye')
  }
  syncLock() {
    const owns = document.pointerLockElement === this.canvas
    if (owns && (!this.enabled() || (!this.pending && !this.isCameraLocked))) {
      // Abaikan izin yang baru diterima setelah panel dibuka.
      this.unlock()
      return
    }
    clearTimeout(this.timeout)
    this.pending = false
    this.isCameraLocked = owns
    this.deltaX = this.deltaY = 0
    this.changed()
  }
  unlock() {
    ++this.intent
    clearTimeout(this.timeout)
    this.pending = false
    this.deltaX = this.deltaY = 0
    const active = this.isCameraLocked
    this.isCameraLocked = false
    if (document.pointerLockElement === this.canvas) document.exitPointerLock?.()
    if (active) this.changed()
  }
  look(dt) {
    if (!this.isCameraLocked || !this.enabled()) return
    const camera = this.world(),
      scale = this.sensitivity(),
      f = 1 - Math.exp(-25 * dt)
    camera.turn += this.deltaX * f * 0.0031 * scale
    camera.turn = Math.atan2(Math.sin(camera.turn), Math.cos(camera.turn))
    camera.pitch = clamp(camera.pitch + this.deltaY * f * 0.0023 * scale, -0.71, 1.03)
    this.deltaX *= 1 - f
    this.deltaY *= 1 - f
  }
  destroy() {
    this.unlock()
    this.events.abort()
  }
}
