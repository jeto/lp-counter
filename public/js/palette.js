// Counter colours. Counters store the key, so a hex value can change later
// without touching saved data. Every colour keeps a white + readable on it.
export const PALETTE = [
  { key: 'terracotta', name: 'Terrakotta', hex: '#9d5d49' },
  { key: 'blue', name: 'Sininen', hex: '#3b6ea5' },
  { key: 'green', name: 'Vihreä', hex: '#3e7a57' },
  { key: 'purple', name: 'Violetti', hex: '#7a5195' },
  { key: 'teal', name: 'Turkoosi', hex: '#2b7a7e' },
  { key: 'ochre', name: 'Okra', hex: '#a26f16' },
  { key: 'rose', name: 'Roosa', hex: '#b0476a' },
  { key: 'slate', name: 'Harmaa', hex: '#5b6573' },
]

export const isPaletteKey = (key) => PALETTE.some((c) => c.key === key)

export const colorOf = (key) => PALETTE.find((c) => c.key === key) ?? PALETTE[0]
