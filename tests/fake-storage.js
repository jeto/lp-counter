// In-memory stand-in for window.localStorage (the parts the app uses).
export class FakeStorage {
  constructor(initial = {}) {
    this.map = new Map(Object.entries(initial))
  }

  get length() {
    return this.map.size
  }

  key(i) {
    return [...this.map.keys()][i] ?? null
  }

  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null
  }

  setItem(key, value) {
    this.map.set(key, String(value))
  }

  removeItem(key) {
    this.map.delete(key)
  }

  keys() {
    return [...this.map.keys()]
  }
}
