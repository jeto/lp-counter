// DOM building. User text only ever goes in through textContent or attributes,
// never innerHTML. Buttons carry data-action and data-id; app.js handles them
// with one delegated listener.
import { countThisMonth, countThisWeek, formatTime, groupByDay } from './format.js'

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

function stat(name, label) {
  return el('div', { class: 'stat' }, [el('span', { class: 'stat-value', data: { stat: name } }), el('span', { class: 'stat-label', text: label })])
}

function createPage(id) {
  return el('section', { class: 'page', data: { id } }, [
    el('button', { class: 'swipe swipe-prev', type: 'button', text: '‹', data: { action: 'goto' } }),
    el('button', { class: 'page-name', type: 'button', data: { action: 'open-log', id } }),
    el('div', { class: 'page-count' }),
    el('div', { class: 'page-stats' }, [stat('week', 'tällä viikolla'), stat('month', 'tässä kuussa')]),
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
  q('.page-name').textContent = counter.name
  q('.page-name').setAttribute('aria-label', `${counter.name}, avaa historia`)
  q('.page-count').textContent = String(counter.entries.length)
  q('[data-stat=week]').textContent = String(countThisWeek(counter.entries, now))
  q('[data-stat=month]').textContent = String(countThisMonth(counter.entries, now))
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

export function renderLog(titleEl, listEl, counter, now = Date.now()) {
  titleEl.textContent = counter.name
  const groups = groupByDay(counter.entries, now)
  if (groups.length === 0) {
    listEl.replaceChildren(el('p', { class: 'log-empty', text: 'Ei merkintöjä vielä' }))
    return
  }
  listEl.replaceChildren(
    ...groups.map((group) =>
      el('section', { class: 'log-day' }, [
        el('h3', {}, [
          el('span', { text: group.label }),
          el('span', { class: 'log-day-count', text: String(group.entries.length) }),
        ]),
        el(
          'ul',
          {},
          group.entries.map((timestamp) => {
            const time = formatTime(timestamp)
            return el('li', {}, [
              el('span', { text: time }),
              el('button', {
                class: 'icon-button small',
                type: 'button',
                text: '×',
                'aria-label': `Poista merkintä klo ${time}`,
                data: { action: 'delete-entry', id: counter.id, ts: String(timestamp) },
              }),
            ])
          }),
        ),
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
