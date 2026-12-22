// DOM building. User text only ever goes in through textContent or attributes,
// never innerHTML. Buttons carry data-action and data-id; app.js handles them
// with one delegated listener.
import { countThisMonth, countThisWeek, entryDayLabel, formatTime, groupByMonth } from './format.js'
import { PALETTE, colorOf } from './palette.js'

// Counter colours reach the CSS through --accent.
export function setAccent(element, colorKey) {
  element.style.setProperty('--accent', colorOf(colorKey).hex)
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (key === 'text') node.textContent = value
    else if (key === 'class') node.className = value
    else if (key === 'data') Object.assign(node.dataset, value)
    else node.setAttribute(key, value)
  }
  node.append(...children)
  return node
}

function stat(value, label) {
  return el('div', { class: 'stat' }, [
    el('span', { class: 'stat-value', text: String(value) }),
    el('span', { class: 'stat-label', text: label }),
  ])
}

function createPage(id) {
  return el('section', { class: 'page', data: { id } }, [
    el('button', { class: 'swipe swipe-prev', type: 'button', text: '‹', data: { action: 'goto' } }),
    el('button', { class: 'page-name', type: 'button', data: { action: 'open-log', id } }),
    el('div', { class: 'page-count' }),
    el('button', { class: 'plus', type: 'button', text: '+', data: { action: 'increment', id } }),
    el('button', { class: 'swipe swipe-next', type: 'button', text: '›', data: { action: 'goto' } }),
  ])
}

function setSwipe(button, neighbour, label) {
  button.hidden = !neighbour
  if (!neighbour) return
  button.dataset.id = neighbour.id
  button.setAttribute('aria-label', `${label}: ${neighbour.name}`)
}

function updatePage(page, counter, prev, next, now) {
  const q = (selector) => page.querySelector(selector)
  page.setAttribute('aria-label', counter.name)
  setAccent(page, counter.color)
  q('.page-name').textContent = counter.name
  q('.page-name').setAttribute('aria-label', `${counter.name}, avaa historia`)
  q('.page-count').textContent = String(counter.entries.length)
  q('.plus').setAttribute('aria-label', `Lisää yksi: ${counter.name}`)
  setSwipe(q('.swipe-prev'), prev, 'Edellinen')
  setSwipe(q('.swipe-next'), next, 'Seuraava')
}

// Pages are updated in place, so the button being pressed is never replaced
// in the middle of a tap.
export function renderPages(container, counters, now = Date.now()) {
  const existing = new Map([...container.children].map((page) => [page.dataset.id, page]))
  const pages = counters.map((counter, i) => {
    const page = existing.get(counter.id) ?? createPage(counter.id)
    updatePage(page, counter, counters[i - 1], counters[i + 1], now)
    return page
  })
  const sameOrder = pages.length === container.children.length && pages.every((page, i) => container.children[i] === page)
  if (!sameOrder) container.replaceChildren(...pages)
}

export function renderDots(nav, counters, currentId) {
  nav.hidden = counters.length < 2
  nav.replaceChildren(
    ...counters.map((c) =>
      el('button', {
        class: 'dot',
        type: 'button',
        'aria-label': c.name,
        'aria-current': String(c.id === currentId),
        data: { action: 'goto', id: c.id },
      }),
    ),
  )
}

export function markCurrentDot(nav, currentId) {
  for (const dot of nav.children) {
    dot.setAttribute('aria-current', String(dot.dataset.id === currentId))
  }
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

export function bumpCount(container, id) {
  if (reducedMotion.matches) return
  const count = container.querySelector(`.page[data-id="${CSS.escape(id)}"] .page-count`)
  count?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], {
    duration: 250,
    easing: 'ease-out',
  })
}

const SVG = 'http://www.w3.org/2000/svg'

function closeIcon() {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  for (const d of ['M6 6l12 12', 'M18 6L6 18']) {
    const path = document.createElementNS(SVG, 'path')
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}

function entryRow(counter, timestamp, now) {
  const day = entryDayLabel(timestamp, now)
  const time = formatTime(timestamp)
  return el('li', { class: 'entry' }, [
    el('span', { class: 'entry-day', text: day }),
    el('span', { class: 'entry-time', text: time }),
    el(
      'button',
      {
        class: 'tool small',
        type: 'button',
        'aria-label': `Poista merkintä ${day} klo ${time}`,
        data: { action: 'delete-entry', id: counter.id, ts: String(timestamp) },
      },
      [closeIcon()],
    ),
  ])
}

export function renderColorPicker(container, colorKey) {
  container.replaceChildren(
    ...PALETTE.map((c) =>
      el('button', {
        class: 'swatch',
        type: 'button',
        role: 'radio',
        style: `--swatch: ${c.hex}`,
        'aria-label': c.name,
        'aria-checked': String(c.key === colorKey),
        title: c.name,
        data: { action: 'set-color', color: c.key },
      }),
    ),
  )
}

// Stats card, then entries grouped by month. Rows show the day and the time,
// so a counter used once a day reads as one line per day.
export function renderLog(titleEl, bodyEl, counter, now = Date.now()) {
  titleEl.textContent = counter.name
  const stats = el('div', { class: 'stats' }, [
    stat(countThisWeek(counter.entries, now), 'tällä viikolla'),
    stat(countThisMonth(counter.entries, now), 'tässä kuussa'),
    stat(counter.entries.length, 'yhteensä'),
  ])
  const groups = groupByMonth(counter.entries, now)
  if (groups.length === 0) {
    bodyEl.replaceChildren(stats, el('p', { class: 'log-empty', text: 'Ei merkintöjä vielä' }))
    return
  }
  bodyEl.replaceChildren(
    stats,
    ...groups.map((group) =>
      el('section', { class: 'month' }, [
        el('h3', {}, [
          el('span', { text: group.label }),
          el('span', { class: 'month-count', text: ` · ${group.entries.length}` }),
        ]),
        el('ul', {}, group.entries.map((timestamp) => entryRow(counter, timestamp, now))),
      ]),
    ),
  )
}

// One toast at a time. A new toast replaces the old one and its Undo.
let toastTimer = null

// An open modal dialog makes the rest of the page inert and covers it, so the
// toast moves into the dialog while one is open.
export function placeToast(toast) {
  const host = document.querySelector('dialog[open]') ?? document.body
  if (toast.parentElement !== host) host.append(toast)
}

export function showToast(toast, text, { undo = false, duration = 5000 } = {}) {
  clearTimeout(toastTimer)
  placeToast(toast)
  toast.querySelector('.toast-text').textContent = text
  toast.querySelector('[data-action="undo"]').hidden = !undo
  toast.hidden = false
  toastTimer = setTimeout(() => hideToast(toast), duration)
}

export function hideToast(toast) {
  clearTimeout(toastTimer)
  toast.hidden = true
}
