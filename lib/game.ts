import { randomInt } from 'node:crypto'
import {
  modes,
  defaultTarget,
  validTarget,
  winningPattern,
  positions,
  type Action,
  type Card,
  type Mode,
  type Snapshot,
} from './rules.ts'

type Player = {
  offers: Card[]
  name?: string
  card?: Card
  marks: Set<number>
}

function range(size: number, start = 1) {
  return Array.from({ length: size }, (_, i) => start + i)
}

function takeRandom(pool: number[]) {
  return pool.splice(randomInt(pool.length), 1)[0]
}

function newCard(): Card {
  const columns = range(5, 0).map((i) => range(15, 1 + 15 * i))
  return positions.map((i) => (i === 12 ? 0 : takeRandom(columns[i % 5])))
}

export function roomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return range(6)
    .map(() => chars[randomInt(chars.length)])
    .join('')
}

export class Game {
  code: string
  host: string
  mode: Mode = 'line'
  private target = defaultTarget
  private autoPreference = false

  get auto() {
    return this.mode === 'unlucky' || this.autoPreference
  }
  get settings() {
    return {
      mode: this.mode,
      auto: this.auto,
      ...(this.mode === 'count' || this.target !== defaultTarget ? { target: this.target } : {}),
    }
  }
  players = new Map<string, Player>()
  drawn: number[] = []
  remaining = range(75)
  winners: string[] = []
  round = 1
  activeAt = Date.now()

  constructor(code: string, host: string) {
    this.code = code
    this.host = host
  }

  save() {
    return {
      code: this.code,
      host: this.host,
      mode: this.mode,
      target: this.target,
      autoPreference: this.autoPreference,
      drawn: this.drawn,
      remaining: this.remaining,
      winners: this.winners,
      round: this.round,
      players: [...this.players].map(([token, player]) => ({
        token,
        offers: player.offers,
        name: player.name,
        choice: player.card ? player.offers.indexOf(player.card) : undefined,
        marks: [...player.marks],
      })),
    }
  }

  static restore(saved: Omit<ReturnType<Game['save']>, 'target'> & { target?: number }) {
    const game = new Game(saved.code, saved.host)
    game.mode = saved.mode
    game.target = validTarget(saved.target) ? saved.target : defaultTarget
    game.autoPreference = saved.autoPreference
    game.drawn = saved.drawn
    game.remaining = saved.remaining
    game.winners = saved.winners
    game.round = saved.round
    for (const { token, offers, name, choice, marks } of saved.players) {
      game.players.set(token, {
        offers,
        name,
        card: choice === undefined ? undefined : offers[choice],
        marks: new Set(marks),
      })
    }
    return game
  }

  join(token: string) {
    if (token === this.host || this.players.has(token)) return
    if (this.players.size >= 200) return 'Esta sala está cheia.'
    const used = new Set([...this.players.values()].flatMap((p) => p.offers.map((c) => c.join())))
    const offers: Card[] = []
    while (offers.length < 4) {
      const card = newCard()
      if (used.has(card.join())) continue
      used.add(card.join())
      offers.push(card)
    }
    this.players.set(token, { offers, marks: new Set() })
  }

  snapshot(token: string, online: Set<string>): Snapshot {
    const p = this.players.get(token)
    return {
      code: this.code,
      host: token === this.host,
      hostOnline: online.has(this.host),
      ...this.settings,
      drawn: this.drawn,
      winners: this.winners,
      round: this.round,
      players: [...this.players].flatMap(([id, player]) =>
        player.name ? [{ name: player.name, online: online.has(id) }] : [],
      ),
      name: p?.name,
      offers: p?.card ? undefined : p?.offers,
      card: p?.card,
      color: p?.card ? p.offers.indexOf(p.card) : undefined,
      marks: p ? [...p.marks] : undefined,
    }
  }

  private check(player: Player) {
    if (player.card && winningPattern(this.mode, player.card, player.marks, this.target)) {
      this.winners.push(player.name!)
    }
  }

  play(token: string, action: Action, online: Set<string>): string | undefined {
    if (!action || typeof action !== 'object') return 'Ação inválida.'
    const host = token === this.host
    const player = this.players.get(token)
    if (host && action.type === 'reset') {
      this.round++
      this.drawn = []
      this.remaining = range(75)
      this.winners = []
      this.players.forEach((p) => p.marks.clear())
      return
    }
    if (this.winners.length) return 'A rodada acabou.'
    if (player && action.type === 'pick') {
      if (player.card) return 'Você já escolheu sua cartela.'
      if (this.mode === 'unlucky' && this.drawn.length) return 'Aguarde a próxima rodada.'
      if (!Number.isInteger(action.index) || !player.offers[action.index] || typeof action.name !== 'string')
        return 'Escolha uma das quatro cartelas.'
      let name = action.name.trim().replace(/\s+/g, ' ').slice(0, 24)
      const names = new Set([...this.players.values()].map((p) => p.name?.toLowerCase()))
      if (!name) {
        let i = 1
        while (names.has('jogador ' + i)) i++
        name = 'Jogador ' + i
      }
      if (names.has(name.toLowerCase())) return 'Esse nome já está na sala. Escolha outro.'
      player.name = name
      player.card = player.offers[action.index]
      if (this.auto) {
        player.marks = new Set(player.card.filter((n) => this.drawn.includes(n)))
        this.check(player)
      }
      return
    }
    if (player?.card && action.type === 'mark') {
      if (this.auto) return 'O preenchimento já é automático.'
      const n = action.number
      if (!player.card.includes(n) || !this.drawn.includes(n)) return 'Esse número ainda não saiu.'
      player.marks.add(n)
      this.check(player)
      return
    }
    if (!host) return 'Só o cantador pode fazer isso.'
    if (action.type === 'draw') {
      if (!this.remaining.length) return 'Todos os números já saíram.'
      const empty =
        this.mode === 'unlucky'
          ? [...this.players].filter(([id, p]) => online.has(id) && p.card && !p.marks.size).map(([, p]) => p)
          : []
      if (this.mode === 'unlucky' && !this.drawn.length && empty.length < 2)
        return 'O modo Azarão precisa de pelo menos dois jogadores.'
      if (this.mode === 'unlucky' && !empty.length)
        return 'Aguarde os jogadores voltarem ou reinicie a rodada.'
      const n = takeRandom(this.remaining)
      this.drawn.push(n)
      if (this.mode === 'unlucky') {
        const left = empty.filter((p) => !p.card!.includes(n))
        if (left.length <= 1) this.winners = (left.length ? left : empty).map((p) => p.name!)
      }
      if (this.auto) {
        for (const [id, p] of this.players) {
          if (!p.card?.includes(n)) continue
          p.marks.add(n)
          if (this.mode !== 'unlucky' && online.has(id)) this.check(p)
        }
      }
      return
    }
    if (this.drawn.length) return 'A rodada já começou.'
    if (action.type === 'auto' && typeof action.enabled === 'boolean') {
      if (this.mode === 'unlucky') return 'No Azarão, o preenchimento é sempre automático.'
      this.autoPreference = action.enabled
    } else if (
      action.type === 'mode' &&
      typeof action.mode === 'string' &&
      Object.hasOwn(modes, action.mode)
    ) {
      if (action.mode === 'count' && action.target !== undefined) {
        if (!validTarget(action.target)) return 'Escolha de 1 a 24 números.'
        this.target = action.target
      }
      this.mode = action.mode
    } else return 'Ação inválida.'
  }
}
