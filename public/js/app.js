// Entry module: holds the state, wires store and ui to the page.
import * as store from './store.js'
import { migrate } from './migrate.js'
import * as ui from './ui.js'
import { colorOf } from './palette.js'

const $ = (id) => document.getElementById(id)
const pages = $('pages')
const dots = $('dots')
const empty = $('empty')
const toast = $('toast')
const logDialog = $('log-dialog')
const logTitle = $('log-title')
const logBody = $('log-body')
const colorPicker = $('color-picker')
const colorToggle = $('color-toggle')
const themeColor = document.querySelector('meta[name="theme-color"]')
const nameDialog = $('label-dialog')
const nameForm = $('label-form')
const nameInput = $('label-input')
const nameError = $('label-error')

let state = store.emptyState()
let canSave = true
let currentId = null
let logId = null
let renameId = null // null while the name dialog adds a new counter
let undoAction = null

const INCREMENT_DEBOUNCE_MS = 100
let lastIncrement = 0

function init() {
  try {
    state = store.load(localStorage) ?? migrate(localStorage)
  } catch (error) {
    // Migration did not verify. The old data is still in place, so do not
    // write anything that would stop the next launch from trying again.
    console.error(error)
    canSave = false
    ui.showToast(toast, 'Tallennettujen tietojen päivitys epäonnistui. Mitään ei muutettu.', { duration: 10000 })
  }
  currentId = state.counters[0]?.id ?? null
  render()
}

function persist() {
  if (!canSave) return
  try {
    store.save(localStorage, state)
  } catch (error) {
    console.error(error)
    ui.showToast(toast, 'Tallennus epäonnistui. Tallennustila voi olla täynnä.')
  }
}

function update(nextState) {
  state = nextState
  persist()
  render()
}

function render() {
  const now = Date.now()
  if (!state.counters.some((c) => c.id === currentId)) currentId = state.counters[0]?.id ?? null
  ui.renderPages(pages, state.counters, now)
  ui.renderDots(dots, state.counters, currentId)
  applyCurrentColor()
  empty.hidden = state.counters.length > 0
  const logCounter = findCounter(logId)
  if (logCounter) {
    ui.setAccent(logDialog, logCounter.color)
    ui.renderColorPicker(colorPicker, logCounter.color)
    ui.renderLog(logTitle, logBody, logCounter, now)
  } else if (logDialog.open) logDialog.close()
  scrollToCurrent('instant')
}

// The add button, the page dots and the phone's status bar follow the
// colour of the counter on screen.
function applyCurrentColor() {
  const color = findCounter(currentId)?.color
  ui.setAccent(document.documentElement, color)
  themeColor.content = colorOf(color).hex
}

function setCurrent(id) {
  currentId = id
  ui.markCurrentDot(dots, currentId)
  applyCurrentColor()
}

const findCounter = (id) => state.counters.find((c) => c.id === id)
const indexOf = (id) => state.counters.findIndex((c) => c.id === id)

function scrollToCurrent(behavior) {
  const index = indexOf(currentId)
  if (index === -1) return
  const left = index * pages.clientWidth
  if (Math.abs(pages.scrollLeft - left) > 1) pages.scrollTo({ left, behavior })
}

function offerUndo(text, action) {
  undoAction = action
  ui.showToast(toast, text, { undo: true })
}

// All counters as a JSON file. Phones get the share sheet (save to Files,
// send to someone); other devices download the file.
async function exportData() {
  const now = Date.now()
  const name = store.exportFileName(now)
  const file = new File([JSON.stringify(store.toExport(state, now), null, 2)], name, { type: 'application/json' })
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
      // Sharing failed for another reason: fall back to a download.
    }
  }
  const url = URL.createObjectURL(file)
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

// Name dialog: shared by "add counter" and "rename".

function openNameDialog(id = null) {
  renameId = id
  const counter = findCounter(id)
  $('label-title').textContent = counter ? 'Nimeä laskuri uudelleen' : 'Uusi laskuri'
  $('label-submit').textContent = counter ? 'Tallenna' : 'Lisää'
  nameInput.value = counter?.name ?? ''
  nameError.textContent = ''
  nameDialog.showModal()
  nameInput.select()
}

const nameErrors = {
  empty: 'Anna laskurille nimi.',
  duplicate: 'Samanniminen laskuri on jo olemassa.',
}

nameForm.addEventListener('submit', (event) => {
  event.preventDefault()
  const name = nameInput.value
  const problem = store.validateName(state, name, renameId)
  if (problem) {
    nameError.textContent = nameErrors[problem]
    nameInput.focus()
    return
  }
  nameDialog.close()
  if (renameId) {
    update(store.renameCounter(state, renameId, name))
  } else {
    const next = store.createCounter(state, name)
    currentId = next.counters.at(-1).id
    update(next)
  }
})

nameInput.addEventListener('input', () => {
  nameError.textContent = ''
})

// Log sheet.

function openLog(id) {
  logId = id
  render()
  logDialog.showModal()
  logBody.scrollTop = 0
}

// The sheet keeps its height while the picker is open, so the picker pushes
// the stats and the list down inside the scroll area instead of growing the
// sheet. The height is measured before the picker shows.
function showColorPicker(show) {
  const inner = logDialog.querySelector('.sheet-inner')
  inner.style.height = show ? `${inner.offsetHeight}px` : ''
  colorPicker.hidden = !show
  colorToggle.setAttribute('aria-expanded', String(show))
}

logDialog.addEventListener('close', () => {
  logId = null
  showColorPicker(false)
  ui.placeToast(toast)
})

// A click on the backdrop lands on the dialog element itself, because the
// content fills an inner wrapper.
for (const dialog of [logDialog, nameDialog]) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close()
  })
}

// Actions, all through one delegated listener.

const actions = {
  'open-add': () => openNameDialog(),
  'close-dialog': (target) => target.closest('dialog')?.close(),
  'open-log': (target) => openLog(target.dataset.id),
  goto: (target) => {
    setCurrent(target.dataset.id)
    scrollToCurrent('smooth')
  },
  increment: (target) => {
    const id = target.dataset.id
    const now = Date.now()
    // Drop a second tap that follows within a moment: it is a bounce, not a count.
    if (now - lastIncrement < INCREMENT_DEBOUNCE_MS) return
    lastIncrement = now
    navigator.vibrate?.(10)
    update(store.addEntry(state, id, now))
    ui.bumpCount(pages, id)
  },
  'delete-entry': (target) => {
    const id = target.dataset.id
    const timestamp = Number(target.dataset.ts)
    update(store.removeEntry(state, id, timestamp))
    offerUndo('Merkintä poistettu', () => update(store.restoreEntry(state, id, timestamp)))
  },
  rename: () => openNameDialog(logId),
  'toggle-colors': () => showColorPicker(colorPicker.hidden),
  'set-color': (target) => {
    update(store.setCounterColor(state, logId, target.dataset.color))
    showColorPicker(false)
  },
  export: () => exportData(),
  'delete-counter': () => {
    const index = indexOf(logId)
    const counter = state.counters[index]
    if (!counter) return
    logDialog.close()
    const neighbour = state.counters[index + 1] ?? state.counters[index - 1]
    currentId = neighbour?.id ?? null
    update(store.removeCounter(state, counter.id))
    offerUndo(`Poistettu: ${counter.name}`, () => {
      currentId = counter.id
      update(store.restoreCounter(state, counter, index))
    })
  },
  undo: () => {
    const action = undoAction
    undoAction = null
    ui.hideToast(toast)
    action?.()
  },
}

document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]')
  const action = target && actions[target.dataset.action]
  if (action) action(target)
})

// Keep the current counter and its dot in step with swiping.
let scrollFrame = 0
pages.addEventListener('scroll', () => {
  cancelAnimationFrame(scrollFrame)
  scrollFrame = requestAnimationFrame(() => {
    const index = Math.round(pages.scrollLeft / Math.max(pages.clientWidth, 1))
    const id = state.counters[index]?.id
    if (id && id !== currentId) setCurrent(id)
  })
})

window.addEventListener('resize', () => scrollToCurrent('instant'))

// iOS scrolls the page to centre a focused field above the keyboard, even
// when the field is already in view, and the fixed dialog moves with it.
// The page itself never scrolls, so while a dialog is open, undo that.
if (window.visualViewport) {
  const undoKeyboardScroll = () => {
    if (document.querySelector('dialog[open]') && (window.scrollY || window.visualViewport.offsetTop)) {
      window.scrollTo(0, 0)
    }
  }
  window.visualViewport.addEventListener('resize', undoKeyboardScroll)
  window.visualViewport.addEventListener('scroll', undoKeyboardScroll)
}

// Week and month counts change over time; refresh when the app comes back to the front.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') render()
})

init()
