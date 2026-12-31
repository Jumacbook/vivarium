// The engine of the wallpaper, in the page: engine.wasm is the same Blood code as in the apps, plus engine/web.blood.
import { loadShaders, Painter } from './painter.js'

const FRAME = 18                 // what the hosts send at each frame: see read in main.blood
const MOST = 5400 * 10           // more grains than a world can hold, ten numbers each
const CELLS = 120000
const LINES = 400                // that the page hands over at once
export const PUSH = 0, GATHER = 1, FEED = 2, DRAW = 3, NOTHING = 4, NUDGE = 5, ERASE = 6

// A first launch: a population of 80 %, a size of 60 %, colours of 55 %, everybody.
export const USUAL = Object.freeze({ speed: 1, species: 4095, crowd: .8 * .16, tall: 80 / .6, ground: 0, tool: PUSH, scene: 0, mood: .55, dim: 0 })

// The skins of the twelve species, as in gel.frag; plankton comes first and remains last.
export const SKINS = [
  [.55, .80, .58], [.36, .68, .52], [.93, .67, .30], [.88, .30, .25], [.45, .56, .88], [.86, .44, .64], [.28, .74, .78],
  [.62, .42, .85], [.74, .80, .34], [.32, .68, .94], [1, .79, .16], [.99, .44, .32], [.82, .31, .69], [.38, .41, .47],
]

let engine
function loadEngine() {
  engine ??= (async () => {
    const url = new URL('engine.wasm', import.meta.url)
    const { instance } = await WebAssembly.instantiateStreaming(fetch(url), {})
      .catch(async () => WebAssembly.instantiate(await (await fetch(url)).arrayBuffer(), {}))    // a server that gives another type
    const e = instance.exports
    e.__wasm_call_ctors?.()
    // Scratch buffers in the memory of the engine. That memory may grow and move: ask for the view each time.
    const floats = n => {
      const p = e.blood_alloc(n * 4, 16) >>> 0
      if (!p) throw new Error('no memory')
      return { p, n, get view() { return new Float32Array(e.memory.buffer, p, n) } }
    }
    return { e, input: floats(FRAME), drops: floats(MOST), walls: floats(CELLS), look: floats(15), list: floats(6 * LINES) }
  })()
  return engine
}

const dice = () => crypto.getRandomValues(new Uint32Array(1))[0]

// One canvas and the world behind it.
export class Tank {
  static async fill(canvas, options) {
    const [parts, files] = await Promise.all([loadEngine(), loadShaders()])
    const tank = new Tank(canvas, parts, options)
    const prepare = async () => { tank.painter = await Painter.open(canvas, files, SKINS); tank.stale = true }
    // The graphics card may need a second: the world can already live in the meantime.
    tank.ready = prepare()
    // A computer that wakes up, or a driver that restarts, takes the picture away: the world goes on, and gets a new painter.
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); tank.painter = null })
    canvas.addEventListener('webglcontextrestored', prepare)
    return tank
  }

  constructor(canvas, { e, input, drops, walls, look, list }, options = {}) {
    Object.assign(this, { canvas, e, input, drops, walls, look, list, painter: null })
    this.settings = { ...USUAL, ...options.settings }
    this.star = options.star              // a tank of the bestiary, or the wallpaper without it
    this.grains = options.grains ?? 0
    this.seed = options.seed ?? dice()
    this.pointer = { x: -1e4, y: -1e4, pressed: false, digging: false, click: null }
    this.asked = []
    this.actions = { renew: false, wipe: false, checked: 0 }
    this.top = 0; this.shade = 0
    this.beads = 1
    this.paused = false
    this.herds = new Array(12).fill(0)
    this.strokes = []
    this.stale = true                     // the walls have to be read again
    this.due = true                       // the next picture is another one, even in a held tank
  }

  // Points in the page, and pixels for each of them.
  resize(w, h, scale) {
    if (w === this.w && h === this.h && scale === this.scale) return false
    Object.assign(this, { w, h, scale })
    this.canvas.width = Math.round(w * scale)
    this.canvas.height = Math.round(h * scale)
    this.stale = true
    return true
  }

  write() {
    const s = this.settings, a = this.actions
    // A quick click, or a tap, may come and go between two frames: it counts all the same. Two in a row stay apart.
    const { click } = this.pointer, lift = click && (this.asked[0] || this.asked[1])
    const p = lift ? { ...click, pressed: false, digging: false } : click ?? this.pointer
    if (!lift) this.pointer.click = null
    const asked = [+p.pressed, +p.digging, this.w, this.h, this.paused ? 0 : s.speed, s.species, s.crowd, s.tall,
      s.ground, s.tool, s.scene, s.mood, s.dim, +a.renew, +a.wipe, a.checked]
    this.due ||= asked.some((v, i) => v !== this.asked[i])
    this.asked = asked
    this.input.view.set([p.x, p.y, ...asked])
    this.actions = { renew: false, wipe: false, checked: 0 }
  }

  open() {
    this.write()
    this.id = this.star !== undefined ? this.e.web_exhibit(this.input.p, FRAME, this.star, this.grains, this.seed) : this.e.web_open(this.input.p, FRAME, this.seed)
    if (this.strokes.length) this.draw(this.strokes, { anew: true, now: true })
  }

  // Walls that belong to the page: [x0, y0, x1, y1, radius, dig] in points, from the bottom left. With `anew` they take
  // the place of the last ones; `now`, they stand at once instead of growing.
  draw(strokes, { anew = false, now = false } = {}) {
    if (anew) this.strokes = []
    this.strokes.push(...strokes)
    if (!this.id) return
    for (let i = 0; i < Math.max(strokes.length, 1); i += LINES) {
      const part = strokes.slice(i, i + LINES).flat()
      this.list.view.set(part)
      this.e.web_strokes(this.id, this.list.p, part.length, this.w, this.h, +(anew && i === 0) | +now << 1)
    }
    this.stale = true
  }

  // One frame of the world, and `head` steps more. False when there is nothing new to see.
  step(head = 0) {
    const relay = this.actions.wipe || this.ground !== undefined && this.ground !== this.settings.ground
    this.ground = this.settings.ground
    this.write()
    const said = this.e.web_frame(this.id, this.input.p, FRAME, dice(), head)
    if (relay && this.strokes.length) this.draw(this.strokes, { anew: true })     // a new terrain forgets every line, those of the page too
    if (said & 1 || relay) this.stale = true
    if (head) this.due = true
    const idle = this.idle && said & 2 && !this.stale && !this.due && this.painter
    this.idle = !!(said & 2)
    return !idle
  }

  // The same instant at another size: a canvas that changes size loses its picture.
  repaint() {
    const held = this.paused
    this.paused = true
    this.step()
    this.paused = held
    this.paint()
  }

  // For the bestiary: turns everybody into another species, or lets somebody else in.
  become(star) {
    this.star = star
    this.e.web_become(this.id, star)
  }
  release(kind) { this.e.web_release(this.id, kind) }

  paint() {
    if (!this.painter) return
    this.due = false
    if (this.stale) {
      const size = this.e.web_walls(this.id, this.walls.p, this.walls.n) >>> 0
      const cols = size & 65535, rows = size >>> 16
      if (size) this.painter.setWalls(this.walls.view.subarray(0, cols * rows), cols, rows)
      this.stale = false
    }
    const n = this.e.web_drops(this.id, this.drops.p, this.drops.n)
    this.e.web_look(this.id, this.look.p, this.look.n)
    const look = this.look.view, s = this.settings
    for (let k = 0; k < 12; k++) this.herds[k] = look[3 + k]
    this.painter.paint(this.drops.view, n, {
      w: this.w, h: this.h, scale: this.scale, unit: look[0], margin: look[1], time: look[2],
      scene: s.scene, mood: s.mood, dim: s.dim, top: this.top, shade: this.shade, beads: this.beads,
    })
  }

  close() { if (this.id) { this.e.web_close(this.id); this.id = 0 } }
}
