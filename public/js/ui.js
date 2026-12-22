// DOM building. User text only ever goes in through textContent or attributes,
// never innerHTML. Buttons carry data-action and data-id; app.js handles them
// with one delegated listener.
import { countToday, formatTime, groupByDay } from './format.js'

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

function counterPage(counter, now) {
  return el('section', { class: 'page', 'aria-label': counter.name, data: { id: counter.id } }, [
    el('button', {
      class: 'page-name',
      type: 'button',
      text: counter.name,
      'aria-label': `${counter.name}, open log`,
      data: { action: 'open-log', id: counter.id },
    }),
    el('div', { class: 'page-count', text: String(counter.entries.length) }),
    el('div', { class: 'page-today', text: `Today: ${countToday(counter.entries, now)}` }),
    el('button', {
      class: 'plus',
      type: 'button',
      text: '+',
      'aria-label': `Add one to ${counter.name}`,
      data: { action: 'increment', id: counter.id },
    }),
  ])
}

export function renderPages(container, counters, now = Date.now()) {
  container.replaceChildren(...counters.map((c) => counterPage(c, now)))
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

export function bumpCount(container, id) {
  const count = container.querySelector(`.page[data-id="${CSS.escape(id)}"] .page-count`)
  count?.classList.add('bump')
}

export function renderLog(titleEl, listEl, counter, now = Date.now()) {
  titleEl.textContent = counter.name
  const groups = groupByDay(counter.entries, now)
  if (groups.length === 0) {
    listEl.replaceChildren(el('p', { class: 'log-empty', text: 'No entries yet' }))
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
                'aria-label': `Delete entry at ${time}`,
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
