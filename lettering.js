// The name of the wallpaper, written with its own walls: each letter is a few strokes of the pen that draws them.

const arc = (x, y, r, from, to, n = 7) => Array.from({ length: n + 1 }, (_, i) => {
  const a = (from + (to - from) * i / n) * Math.PI / 180
  return [x + r * Math.cos(a), y + r * Math.sin(a)]
})
// Lines through points; a letter is 1 tall, and `w` wide.
const LETTERS = {
  V: { w: .74, lines: [[[0, 1], [.37, 0], [.74, 1]]] },
  I: { w: 0, lines: [[[0, 1], [0, 0]]] },
  A: { w: .74, lines: [[[0, 0], [.37, 1], [.74, 0]], [[.12, .30], [.62, .30]]] },
  R: { w: .56, lines: [[[0, 0], [0, 1], ...arc(.29, .73, .27, 90, -90), [0, .46]], [[.27, .46], [.56, 0]]] },
  U: { w: .62, lines: [[[0, 1], ...arc(.31, .31, .31, 180, 360), [.62, 1]]] },
  M: { w: .80, lines: [[[0, 0], [0, 1], [.40, .34], [.80, 1], [.80, 0]]] },
}
const GAP = .33, THICK = .078, LEADING = 1.42
// Slanted sides leave a hole between two letters: those come closer.
const CLOSER = { VI: .06, IV: .06, VA: .27, AR: .05 }

const step = (word, i) => i + 1 < word.length ? GAP - (CLOSER[word[i] + word[i + 1]] ?? 0) : 0
const width = word => [...word].reduce((sum, c, i) => sum + LETTERS[c].w + step(word, i), 0)

// Fits `rows` of letters in a box, given in points from the top left of a view `h` points tall.
// Returns one list of strokes per line of the pen, in the order in which one would write them.
export function letter(rows, box, h) {
  const wide = Math.max(...rows.map(width)) + 2 * THICK
  const tall = 1 + LEADING * (rows.length - 1) + 2 * THICK
  const size = Math.min(box.width / wide, box.height / tall)
  const pen = []
  rows.forEach((word, row) => {
    let x = box.left + THICK * size
    const base = box.top + (1 + THICK + row * LEADING) * size
    for (const [i, c] of [...word].entries()) {
      for (const line of LETTERS[c].lines) {
        const at = line.map(([px, py]) => [x + px * size, h - base + py * size])
        pen.push(at.slice(1).map((to, i) => [...at[i], ...to, THICK * size, 0]))
      }
      x += (LETTERS[c].w + step(word, i)) * size
    }
  })
  return { pen, size, width: wide * size, height: tall * size }
}
