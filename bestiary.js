// The bestiary: one tank that stays in sight while the cards go by. Its creatures turn into those of the card being read.
import { PUSH, Tank } from './engine.js'
import { enter, isHeld, scaleFor, wake } from './stage.js'

const GRAINS = 250               // enough to make anybody out of
const ROOM = 1700                // square units in view: the same scale for all, so that giants look like giants
const PLANKTON = 0, HUNTERS = 3, REMAINS = 13

export async function openBestiary() {
  const section = document.querySelector('.bestiary'), canvas = document.querySelector('#show'), cards = [...document.querySelectorAll('.card')]
  const shelf = document.querySelector('.shelf ul')
  const tank = await Tank.fill(canvas, { star: 0, grains: GRAINS, settings: { mood: .5, tool: PUSH } })
  await tank.ready
  let reading = 0, waiting = 0, bare = false
  let dressed = 0                // frames before the skin goes

  const actor = {
    tank,
    fit() {
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (!w || !h || !tank.resize(w, h, scaleFor(w, h))) return false
      tank.settings.tall = Math.sqrt(ROOM * h / w)
      return true
    },
    turn() {
      if (!tank.id) tank.open()
      tank.paused = isHeld()
      const behind = tank.star !== reading
      if (behind && !waiting--) {
        tank.become(reading)
        if (tank.paused) tank.step(300)
      }
      const dressing = dressed > 0
      if (dressing) dressed--
      const goal = bare && !dressing ? 0 : 1, slides = tank.beads !== goal
      if (slides) tank.beads = Math.abs(goal - tank.beads) < .004 ? goal : tank.beads + (goal - tank.beads) * .22
      const busy = tank.step() || slides || behind || dressing
      if (busy) tank.paint()
      return busy
    },
  }

  // Lets a creature in. A held tank plays just what it takes to see it.
  function release(kind) {
    tank.release(kind)
    if (tank.paused) tank.step(90)
    wake()
  }

  function read(card) {
    if (reading === +card.dataset.kind && shelf.children.length) return
    reading = +card.dataset.kind
    waiting = 4                  // somebody who scrolls past doesn't need them all
    // Prey and predators of this species, to let into its tank.
    const seen = new Set(), focused = shelf.contains(document.activeElement)
    shelf.replaceChildren(...[...card.querySelectorAll('.diet a')].flatMap(link => {
      const other = document.querySelector(link.hash), kind = +other.dataset.kind
      if (kind === PLANKTON || kind === REMAINS || seen.has(kind)) return []
      seen.add(kind)
      const li = document.createElement('li'), button = document.createElement('button')
      button.type = 'button'
      button.append(link.querySelector('img').cloneNode())
      for (const name of link.querySelectorAll('span')) {
        const hidden = name.cloneNode(true)
        const wrap = document.createElement('span')
        wrap.className = 'unseen'
        wrap.append(hidden)
        button.append(wrap)
      }
      button.addEventListener('click', () => release(kind))
      li.append(button)
      return [li]
    }))
    // Somebody who came here with the keyboard stays here.
    if (focused) (shelf.querySelector('button') ?? section.querySelector('.beads')).focus({ preventScroll: true })
    wake()
  }
  // The card that covers the reading line: the middle of a wide screen, the lower part of a small one.
  const line = innerWidth > 768 ? '-50% 0% -50% 0%' : '-72% 0% -28% 0%'
  const reader = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      target.classList.toggle('reading', isIntersecting)
      if (isIntersecting) read(target)
    }
  }, { rootMargin: line })
  cards.forEach(card => reader.observe(card))

  function undress(on, delay = 0) {
    bare = on
    dressed = delay
    section.classList.toggle('bare', on)
    wake()
  }
  section.querySelector('.beads').addEventListener('click', () => undress(!bare))
  // Loose grains wear no skin: the card of the plankton lets a hunter in, which loses its own a moment later.
  section.querySelector('[data-proof]').addEventListener('click', () => {
    if (!bare) release(HUNTERS)
    undress(!bare, tank.paused ? 0 : 50)
  })

  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect()
    tank.pointer.x = e.clientX - r.left
    tank.pointer.y = r.bottom - e.clientY
  })
  const away = () => Object.assign(tank.pointer, { x: -1e4, y: -1e4 })
  for (const end of ['pointerleave', 'pointercancel']) canvas.addEventListener(end, away)
  canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') away() })

  read(cards[0])
  actor.fit()
  enter(canvas, actor)
  return tank
}
