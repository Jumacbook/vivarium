// The tank at the top of the page: the wallpaper itself, its name built with walls, and the panel of the app.
import { DRAW, Tank } from './engine.js'
import { letter } from './lettering.js'
import { onLanguage, number, percent } from './language.js'
import { enter, isHeld, scaleFor, wake } from './stage.js'

const HEAD_START = 400           // steps that the wallpaper plays before it shows: everybody takes a shape, and a place around the title
const PATIENCE = 1000            // milliseconds that they may take: a slow computer plays fewer of them
const SCREEN = 1000              // height of a usual desktop, in points: creatures are as large here as they are there
const CLEARING = 2.6             // around the title, for a maze or rocks to leave it readable; 1 is the thickness of a letter

export async function openHero() {
  const hero = document.querySelector('.hero'), canvas = document.querySelector('#tank'), panel = document.querySelector('.panel')
  const flask = hero.querySelector('.flask'), bar = hero.querySelector('.bar')
  const tank = await Tank.fill(canvas)
  const counts = [...document.querySelectorAll('.census li')]
  let size = .6                  // of the creatures, as in the panel
  let pen = []                   // the lines of the title that are still to be written
  let frames = 0

  const roomy = () => innerWidth > 1100
  function title() {
    const { w, h } = tank, side = bar.querySelector('nav').offsetLeft
    // The panel opens on the right: the name keeps clear of it, so as not to move when it does.
    const room = w - side * 2 - (roomy() ? 362 : 0)
    const rows = room > 560 ? ['VIVARIUM'] : ['VIVA', 'RIUM']
    const box = { left: side, top: 0, width: room, height: h * (rows.length > 1 ? .52 : .40) }
    const { height } = letter(rows, box, h)
    const { pen } = letter(rows, { ...box, top: (h - height) * (rows.length > 1 ? .42 : .50) }, h)
    return { clearing: pen.flat().map(([x0, y0, x1, y1, r]) => [x0, y0, x1, y1, r * CLEARING, 1]), pen }
  }
  function lay(how) {
    const { clearing, pen } = title()
    tank.draw([...clearing, ...pen.flat()], { anew: true, ...how })
  }

  const actor = {
    tank,
    fit() {
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (!w || !h || !tank.resize(w, h, scaleFor(w, h))) return false
      tank.settings.tall = 80 / size * h / SCREEN
      pen = []
      lay({ now: true })
      return true
    },
    turn() {
      tank.paused = isHeld()
      if (pen.length) write()
      const busy = tank.step()
      if (busy) tank.paint()
      if (!busy || frames++ % 15 === 0) census()
      return busy
    },
  }
  // The world finds its shape out of sight, around its name, while the graphics card gets ready.
  async function settle() {
    const start = performance.now()
    let rest = start
    for (let played = 0; played < HEAD_START && performance.now() - start < PATIENCE; played += 10) {
      tank.step(9)
      if (performance.now() - rest < 25) continue
      await new Promise(done => setTimeout(done))      // the page stays free
      rest = performance.now()
    }
  }
  // Then the pen writes that name where everybody has left room for it. It goes fast, one line at each frame; they don't.
  function write() {
    tank.draw(pen.splice(0, tank.paused ? pen.length : 1).flat(), { now: tank.paused })
    if (!pen.length) lay({ now: tank.paused })
  }
  function census() {
    counts.forEach((li, k) => {
      const n = tank.herds[k], b = li.querySelector('b')
      if (b.textContent !== `${n}`) b.textContent = n
      li.classList.toggle('gone', n === 0)
    })
  }

  // ---- The mouse ----
  const place = e => {
    const r = canvas.getBoundingClientRect()
    // A stroke that leaves the tank follows its edge: the world goes on over there, and the wall would come back on the other side.
    tank.pointer.x = Math.min(Math.max(e.clientX - r.left, 0), r.width)
    tank.pointer.y = Math.min(Math.max(r.bottom - e.clientY, 0), r.height)
    wake()                       // walls can be drawn in a held tank
  }
  const away = () => Object.assign(tank.pointer, { x: -1e4, y: -1e4, drawing: false, digging: false })
  // A second finger doesn't count: the line would jump from one to the other.
  const on = (type, act) => canvas.addEventListener(type, e => { if (e.isPrimary) act(e) })
  on('pointermove', place)
  on('pointerdown', e => {
    place(e)
    if (tank.settings.tool !== DRAW) return
    canvas.setPointerCapture(e.pointerId)
    const digging = e.button === 2 || e.altKey || e.ctrlKey
    Object.assign(tank.pointer, { digging, drawing: !digging && e.button === 0 })
    tank.pointer.click = { ...tank.pointer }
  })
  on('pointerup', e => {
    tank.pointer.drawing = tank.pointer.digging = false
    if (e.pointerType !== 'mouse') away()
  })
  on('pointercancel', away)
  on('pointerleave', away)
  canvas.addEventListener('contextmenu', e => { if (tank.settings.tool === DRAW) e.preventDefault() })

  // ---- The panel ----
  function open(on) {
    panel.hidden = !on
    flask.setAttribute('aria-expanded', on)
  }
  flask.addEventListener('click', () => open(panel.hidden))
  panel.querySelector('.shut').addEventListener('click', () => { open(false); flask.focus() })
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { open(false); flask.focus() } })
  panel.addEventListener('submit', e => e.preventDefault())
  // On a small screen it lies over the page, and leaves with the tank.
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && !roomy()) open(false) }, { rootMargin: '-20% 0% 0% 0%' }).observe(hero)
  matchMedia('(max-width: 48rem)').addEventListener('change', small => { if (small.matches) open(false) })

  const tabs = [...panel.querySelectorAll('[role="tab"]')]
  const turnTo = tab => tabs.forEach(t => {
    t.setAttribute('aria-selected', t === tab)
    t.tabIndex = t === tab ? 0 : -1
    document.getElementById(t.getAttribute('aria-controls')).hidden = t !== tab
  })
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => turnTo(tab))
    tab.addEventListener('keydown', e => {
      const to = { ArrowRight: tabs[(i + 1) % tabs.length], ArrowLeft: tabs.at(i - 1), Home: tabs[0], End: tabs.at(-1) }[e.key]
      if (to) { e.preventDefault(); turnTo(to); to.focus() }
    })
  })

  // The same limits and the same notches as in the apps.
  const dials = {
    speed: { set: x => tank.settings.speed = Math.abs(x) < .08 ? 1 : 2 ** x, say: v => `${number(v)}×` },
    crowd: { set: v => tank.settings.crowd = v, say: v => percent(v / .16) },
    tall: { set: x => { size = Math.abs(x) < .04 ? 1 : 2 ** x; tank.settings.tall = 80 / size * tank.h / SCREEN; return size }, say: percent },
    mood: { set: v => tank.settings.mood = v, say: percent },
    dim: { set: v => tank.settings.dim = v, say: percent },
  }
  function turnDial(input) {
    const dial = dials[input.name], text = dial.say(dial.set(+input.value))
    input.style.setProperty('--at', `${(input.value - input.min) / (input.max - input.min) * 100}%`)
    input.setAttribute('aria-valuetext', text)
    input.nextElementSibling.textContent = text
  }
  const ranges = [...panel.querySelectorAll('input[type="range"]')]
  onLanguage(() => ranges.forEach(turnDial))

  const relief = panel.elements.relief, wipe = panel.elements.wipe
  const choices = {
    scene(v) {
      tank.settings.scene = v
      panel.querySelectorAll('[name="ground"] + img').forEach((img, i) => { img.src = `pictures/preview-${v}-${i}.webp` })
    },
    ground(v) {
      tank.settings.ground = v
      relief.disabled = v === 0
      wipe.hidden = v !== 0
    },
    tool(v) {
      tank.settings.tool = v
      hero.classList.toggle('drawing', v === DRAW)
    },
  }
  panel.addEventListener('input', ({ target }) => {
    if (target.type === 'range') turnDial(target)
    else if (target.name === 'species') {
      const bit = 1 << target.value
      tank.settings.species = target.checked ? tank.settings.species | bit : tank.settings.species & ~bit
      if (target.checked) tank.actions.checked |= bit
    } else choices[target.name]?.(+target.value)
    wake()
  })
  panel.elements.renew.addEventListener('click', () => { tank.actions.renew = true; wake() })
  for (const again of [relief, wipe]) again.addEventListener('click', () => { tank.actions.wipe = true; wake() })

  // A browser may keep the panel as it was before a reload.
  panel.reset()
  ranges.forEach(turnDial)
  open(roomy())

  tank.top = bar.offsetHeight
  tank.shade = .73
  actor.fit()
  tank.open()
  await Promise.all([tank.ready, settle()])
  hero.querySelector('.filling').remove()
  if (!isHeld()) {
    pen = title().pen
    tank.draw([], { anew: true, now: true })
  }
  enter(canvas, actor)
  return tank
}
