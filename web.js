// The food web: rows of grains from the eaten to the eater, drawn between the portraits of the page.
const SKIN = ['#8ccc94', '#5cad85', '#edab4d', '#e04d40', '#738fe0', '#db70a3', '#47bdc7', '#9e6bd9', '#bdcc57', '#52adf0', '#ffc929', '#fc7052', '#d14fb0', '#616978']
// Eaten, eater, and how far the line bends aside, as a share of its length, with another bend for the tall drawing where
// it needs one. Jellyfish are fed by a longer way round.
const LINKS = [
  [0, 1, .19, .33], [0, 11, .15], [0, 5, .04], [0, 10, .04], [0, 6, -.20, -.33], [0, 8, 'round'],
  [1, 2, -.06], [11, 2, 0], [5, 2, .06], [6, 5, .10], [10, 5, .16],
  [2, 3, -.06], [6, 3, 0], [9, 3, .04], [4, 3, .10, -.20], [3, 7, .06], [8, 7, -.14],
  [13, 12, -.08], [13, 9, .05, .09], [13, 4, .02, .23], [12, 4, .06], [13, 0, .10],
]

export function drawWeb() {
  const net = document.querySelector('.net'), svg = net.querySelector('svg'), nodes = [...net.querySelectorAll('li')]
  // Two drawings, a wide one and a tall one: each portrait knows its place in both.
  const places = names => nodes.map(li => names.map(name => +li.style.getPropertyValue(name)))
  const wide = { at: places(['--x', '--y']), w: 1200, h: 760, round: [[300, 790], [10, 700], [20, 400]] }
  const tall = { at: places(['--tall-x', '--tall-y']), w: 720, h: 1180, round: [[60, 1130], [10, 980], [10, 560]] }
  const narrow = matchMedia('(max-width: 48rem)')
  function draw() {
    const { at, w, h, round } = narrow.matches ? tall : wide
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    svg.innerHTML = LINKS.map(([from, to, usual, tight = usual]) => {
      const [x0, y0] = at[from], [x1, y1] = at[to]
      const bend = narrow.matches ? tight : usual
      let d
      if (bend === 'round') {
        const [a, b, c] = round
        d = `M${x0} ${y0} C${a} ${b} ${b[0]} ${(b[1] + c[1]) / 2} S${c} ${x1} ${y1}`
      } else {
        const mx = (x0 + x1) / 2 + (y1 - y0) * bend, my = (y0 + y1) / 2 - (x1 - x0) * bend
        d = `M${x0} ${y0} Q${mx} ${my} ${x1} ${y1}`
      }
      return `<path d="${d}" data-from="${from}" data-to="${to}" stroke="${SKIN[from]}"/>`
    }).join('')
    // The lines stop short of the portraits and of their names, whatever their size on the screen.
    const zoom = w / net.clientWidth
    const boxes = nodes.map((li, k) => [...at[k], li.offsetWidth / 2 * zoom + 9, li.offsetHeight / 2 * zoom + 7])
    const hidden = p => boxes.some(([x, y, across, down]) => Math.abs(p.x - x) < across && Math.abs(p.y - y) < down)
    for (const path of svg.children) {
      const long = path.getTotalLength()
      let d = '', pen = 'M'
      for (let far = 0; far <= long; far += 5) {
        const p = path.getPointAtLength(far)
        if (hidden(p)) { pen = 'M'; continue }
        d += `${pen}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
        pen = 'L'
      }
      path.setAttribute('d', d)
    }
  }
  new ResizeObserver(draw).observe(net)
  document.fonts.ready.then(draw)

  // Points at a creature: its prey and its predators stay lit.
  const ask = li => {
    const kind = li?.dataset.kind, kin = new Set([kind])
    for (const path of svg.children) {
      const near = path.dataset.from === kind || path.dataset.to === kind
      path.classList.toggle('kin', near)
      if (near) kin.add(path.dataset.from).add(path.dataset.to)
    }
    nodes.forEach(node => node.classList.toggle('kin', kin.has(node.dataset.kind)))
    net.classList.toggle('asked', !!li)
  }
  for (const li of nodes) {
    li.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') ask(li) })
    li.addEventListener('pointerleave', () => ask())
    li.addEventListener('focusin', () => ask(li))
    li.addEventListener('focusout', () => ask())
  }
  new IntersectionObserver(([entry]) => net.classList.toggle('away', !entry.isIntersecting)).observe(net)
}
