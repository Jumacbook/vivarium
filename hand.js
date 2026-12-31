// The mouse, or a finger, over a tank.
import { DRAW, ERASE } from './engine.js'
import { wake } from './stage.js'

export const onWalls = tool => tool === DRAW || tool === ERASE

export function feel(canvas, tank) {
  const { pointer } = tank
  const place = e => {
    const r = canvas.getBoundingClientRect()
    // A stroke that leaves the tank follows its edge: the world goes on over there, and the wall would come back on the other side.
    pointer.x = Math.min(Math.max(e.clientX - r.left, 0), r.width)
    pointer.y = Math.min(Math.max(r.bottom - e.clientY, 0), r.height)
    wake()                       // walls can be drawn in a held tank
  }
  const away = () => Object.assign(pointer, { x: -1e4, y: -1e4, pressed: false, digging: false })
  // A second finger doesn't count: the line would jump from one to the other.
  const on = (type, act) => canvas.addEventListener(type, e => { if (e.isPrimary) act(e) })
  on('pointermove', place)
  on('pointerdown', e => {
    place(e)
    // A finger acts as soon as it lands. The mouse is already there: its buttons are for the walls.
    if (e.pointerType === 'mouse' && !onWalls(tank.settings.tool)) return
    canvas.setPointerCapture(e.pointerId)
    const digging = e.button === 2 || e.altKey || e.ctrlKey
    Object.assign(pointer, { digging, pressed: !digging && e.button === 0 })
    pointer.click = { ...pointer }
  })
  on('pointerup', e => {
    pointer.pressed = pointer.digging = false
    if (e.pointerType !== 'mouse') away()
  })
  on('pointercancel', away)
  on('pointerleave', away)
  // The right button erases, and a finger may stay as long as it likes.
  canvas.addEventListener('contextmenu', e => { if (onWalls(tank.settings.tool) || e.pointerType === 'touch') e.preventDefault() })
}
