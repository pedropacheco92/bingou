import type { Snapshot, Update } from './rules.ts'

// O Socket.IO entrega os eventos em ordem. Cada reconexão começa por um estado completo.
export function applyUpdate(state: Snapshot, change: Update, winners?: string[]): Snapshot {
  const next = { ...state }
  if (winners) next.winners = winners
  if (change === null) return next
  if (typeof change === 'number') {
    const n = Math.abs(change)
    if (change > 0) next.drawn = [...state.drawn, n]
    if ((change < 0 || state.auto) && state.card?.includes(n) && !state.marks?.includes(n)) {
      next.marks = [...(state.marks ?? []), n]
    }
  } else if ('round' in change) {
    next.round = change.round
    next.drawn = []
    next.winners = []
    if (state.marks) next.marks = []
  } else if ('mode' in change) {
    next.mode = change.mode
    next.auto = change.auto
    if (change.target !== undefined) next.target = change.target
  } else {
    const { name, online, index } = change
    if (name === null) return { ...next, hostOnline: online }
    const entry = { name, online }
    next.players = state.players.some((p) => p.name === name)
      ? state.players.map((p) => (p.name === name ? entry : p))
      : [...state.players, entry]
    if (index !== undefined && state.offers) {
      next.name = name
      next.card = state.offers[index]
      next.color = index
      next.offers = undefined
      next.marks = state.auto ? next.card.filter((n) => state.drawn.includes(n)) : []
    }
  }
  return next
}
