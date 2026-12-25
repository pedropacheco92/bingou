export const modes = {
  line: ['Linha', 'Complete qualquer linha horizontal.'],
  column: ['Coluna', 'Complete qualquer coluna vertical.'],
  diagonal: ['Diagonal', 'Complete uma das duas diagonais.'],
  x: ['X', 'Complete as duas diagonais.'],
  corners: ['Quatro cantos', 'Marque os quatro cantos da cartela.'],
  full: ['Cartela cheia', 'Marque todos os números da cartela.'],
  count: ['Qualquer posição', 'Marque a quantidade de números escolhida pelo cantador, em qualquer posição.'],
  unlucky: [
    'Azarão',
    'Ganha a última cartela sem acertos. Se todas as restantes acertarem juntas, há empate.',
  ],
} as const

export type Mode = keyof typeof modes
export type Card = number[]
export const defaultTarget = 5
export const maxTarget = 24
export function validTarget(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= maxTarget
}

export function modeGoal(mode: Mode, target = defaultTarget) {
  if (mode !== 'count') return modes[mode][1]
  return target === 1
    ? 'Marque 1 número em qualquer posição.'
    : `Marque ${target} números em qualquer posição.`
}

export const positions = Array.from({ length: 25 }, (_, i) => i)
const axis = [0, 1, 2, 3, 4]
const diagonals = [
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
]
export const patterns: Record<Mode, number[][]> = {
  line: axis.map((row) => axis.map((col) => row * 5 + col)),
  column: axis.map((col) => axis.map((row) => row * 5 + col)),
  diagonal: diagonals,
  x: [[...new Set(diagonals.flat())]],
  corners: [[0, 4, 20, 24]],
  full: [positions],
  count: [],
  unlucky: [],
}

export function winningPattern(mode: Mode, card: Card, marks: ReadonlySet<number>, target = defaultTarget) {
  if (mode === 'count') {
    const marked = positions.filter((i) => i !== 12 && marks.has(card[i]))
    return marked.length >= target ? marked.slice(0, target) : undefined
  }
  return patterns[mode].find((path) => path.every((i) => i === 12 || marks.has(card[i])))
}

export type Action =
  | { type: 'mode'; mode: Mode; target?: number }
  | { type: 'auto'; enabled: boolean }
  | { type: 'pick'; index: number; name: string }
  | { type: 'draw' }
  | { type: 'mark'; number: number }
  | { type: 'reset' }

type Settings = { mode: Mode; auto: boolean; target?: number }

export type Snapshot = Settings & {
  code: string
  host: boolean
  hostOnline: boolean
  drawn: number[]
  winners: string[]
  players: { name: string; online: boolean }[]
  round: number
  name?: string
  offers?: Card[]
  card?: Card
  color?: number
  marks?: number[]
}

export type Reply = { error?: string; code?: string; retry?: boolean }
// Atualizações frequentes usam um único inteiro. Bola positiva, marcação privada negativa.
export type Update =
  number | Settings | { round: number } | { name: string | null; online: boolean; index?: number } | null // Apenas o resultado, sem divulgar a marcação que decidiu a rodada.

export type ServerEvents = {
  state: (state: Snapshot) => void
  u: (change: Update, winners?: string[]) => void
  expired: () => void
}
export type ClientEvents = {
  create: (token: string, reply: (status: Reply) => void) => void
  join: (code: string, token: string, reply: (status: Reply) => void) => void
  play: (round: number, action: Action | number, reply: (status: Reply) => void) => void
}
