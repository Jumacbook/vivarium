import { hold } from './stage.js'
import './language.js'
import { openHero } from './hero.js'
import { openBestiary } from './bestiary.js'
import { drawWeb } from './web.js'

drawWeb()

for (const button of document.querySelectorAll('.copy')) {
  const text = button.innerHTML, status = button.nextElementSibling
  let timer
  button.addEventListener('click', async () => {
    const code = button.parentElement.querySelector('code')
    try {
      await navigator.clipboard.writeText(code.textContent)
      button.innerHTML = status.innerHTML = '<span lang="en">Copied</span><span lang="fr">Copié</span>'
      clearTimeout(timer)
      timer = setTimeout(() => { button.innerHTML = text; status.innerHTML = '' }, 2000)
    } catch {
      getSelection().selectAllChildren(code)       // no clipboard: at least it's ready to be copied by hand
    }
  })
}

// Without an animation that somebody asked not to see, the tanks open on a still world.
hold(matchMedia('(prefers-reduced-motion: reduce)').matches)
for (const button of document.querySelectorAll('.hold')) {
  button.addEventListener('click', () => hold(!document.documentElement.classList.contains('held')))
}

// The words first: preparing the tanks may keep the graphics card busy for a while.
const shown = new Promise(done => {
  new PerformanceObserver(list => { if (list.getEntriesByName('first-contentful-paint').length) done() }).observe({ type: 'paint', buffered: true })
  setTimeout(done, 1000)
})
// Then each tank opens when somebody comes near it.
export const tanks = {}
const near = canvas => new Promise(done => {
  const eye = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    eye.disconnect()
    done()
  }, { rootMargin: '50% 0%' })
  eye.observe(canvas)
})
for (const [name, id, open] of [['hero', 'tank', openHero], ['bestiary', 'show', openBestiary]]) {
  near(document.getElementById(id)).then(() => shown).then(open).then(tank => { tanks[name] = tank }).catch(error => {
    if (document.documentElement.classList.contains('still')) return
    console.warn('The tanks stay still:', error)
    document.documentElement.classList.add('still')
    document.querySelector(':target')?.scrollIntoView()     // the page has just changed shape
  })
}
