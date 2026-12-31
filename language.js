// The page holds both languages and shows the one written on <html>.
const TITLES = { en: 'Vivarium, a living wallpaper', fr: 'Vivarium, un fond d’écran vivant' }
const listeners = []
export const onLanguage = f => listeners.push(f)
const page = document.documentElement

export const number = v => new Intl.NumberFormat(page.lang, { maximumFractionDigits: 2 }).format(v)
export const percent = v => new Intl.NumberFormat(page.lang, { style: 'percent', maximumFractionDigits: 0 }).format(v)

document.querySelector('.language').addEventListener('click', () => {
  page.lang = page.lang === 'fr' ? 'en' : 'fr'
  document.title = TITLES[page.lang]
  try { localStorage.setItem('language', page.lang) } catch {}
  // This choice comes before the one of the link that led here.
  const here = new URL(location)
  here.searchParams.delete('lang')
  history.replaceState(history.state, '', here)
  listeners.forEach(f => f())
})
