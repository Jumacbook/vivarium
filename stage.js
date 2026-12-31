// One clock for every tank of the page, thirty frames a second as on the desktop. It stops when none of them is in sight, and
// when the page is held and everything has been drawn.
const FRAME = 1000 / 30
const PIXELS = 5e6                // beyond that, the gel gains nothing and the graphics card suffers
const inSight = new Set()
let next = 0, before = 0, late = 0, coming = 0
let quality = 1, calm = 0, patience = 90, raised = false

export const isHeld = () => document.documentElement.classList.contains('held')
export function hold(on) {
  document.documentElement.classList.toggle('held', on)
  wake()
}

// `actor.turn()` is called at each frame while its canvas shows, and says whether it had something to draw. `actor.fit()` is
// called when the canvas changes size, and says whether it did.
export function enter(canvas, actor) {
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) inSight.add(actor)
    else inSight.delete(actor)
    wake()
  }).observe(canvas)
  new ResizeObserver(() => { if (actor.fit() && inSight.has(actor)) actor.tank.repaint(); wake() }).observe(canvas)
  canvas.addEventListener('webglcontextlost', wake)      // to draw it again as soon as the graphics card is back
}

export function scaleFor(w, h) {
  return Math.min(devicePixelRatio, 2, Math.sqrt(PIXELS / Math.max(w * h, 1))) * quality
}

export function wake() {
  if (coming || !inSight.size || document.hidden) return
  before = late = 0
  coming = requestAnimationFrame(turn)
}
document.addEventListener('visibilitychange', wake)

function turn(now) {
  coming = 0
  if (!inSight.size || document.hidden) return
  if (now >= next - 4 && !frame(now) && isHeld()) return
  coming ||= requestAnimationFrame(turn)
}

function frame(now) {
  next = Math.max(next + FRAME, now)
  // Frames that keep coming late are too large for this computer. It may just have been busy: once they have been on time for
  // a while, the picture gets sharper again. If that was too much, it waits longer before the next try.
  if (before) late = late * .96 + (now - before > FRAME * 1.4 ? .04 : 0)
  before = now
  calm = late < .1 ? calm + 1 : 0
  if (late > .6 && quality > .5) sharpen(false)
  else if (quality < 1 && calm > patience) sharpen(true)
  let busy = false
  for (const actor of inSight) if (actor.turn()) busy = true
  return busy
}

function sharpen(more) {
  if (raised && !more) patience *= 2
  raised = more
  quality = more ? Math.min(1, quality / .8) : quality * .8
  late = calm = 0
  for (const actor of inSight) actor.fit()
}
