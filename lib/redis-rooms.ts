import type Redis from 'ioredis'
import { Game, roomCode } from './game.ts'
import type { Update } from './rules.ts'

const roomTtl = 6 * 60 * 60
export const leaseMs = 105_000

type Lease = { token: string; until: number }
type StoredRoom = { game: ReturnType<Game['save']>; leases: Record<string, Lease>; revision: number }
export type RoomEvent = {
  code: string
  revision: number
  presence: { name: string | null; online: boolean }[]
  update?: { change: Update; actor?: string; index?: number }
  winners?: string[]
}

// Compare the complete previous value so actions and presence changes cannot overwrite one another.
const commit = `
  if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
  if ARGV[3] == '' then
    redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
  else
    redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
  end
  if ARGV[4] ~= '' then redis.call('PUBLISH', ARGV[5], ARGV[4]) end
  return 1
`

const onlineTokens = (leases: Record<string, Lease>) =>
  new Set(Object.values(leases).map((lease) => lease.token))

export class RedisRooms {
  readonly channel: string
  private redis: Redis
  private prefix: string

  constructor(redis: Redis, prefix: string) {
    this.redis = redis
    this.prefix = prefix
    this.channel = prefix + ':updates'
  }

  async create(token: string) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = roomCode()
      const initial: StoredRoom = { game: new Game(code, token).save(), leases: {}, revision: 0 }
      const result = await this.redis.set(this.key(code), JSON.stringify(initial), 'EX', roomTtl, 'NX')
      if (result) return code
    }
    throw new Error('Não foi possível reservar um código de sala.')
  }

  async edit(
    code: string,
    refreshTtl: boolean,
    mutate: (game: Game, leases: Record<string, Lease>) => { error?: string; update?: RoomEvent['update'] },
  ) {
    const key = this.key(code)
    for (let attempt = 0; attempt < 12; attempt++) {
      const raw = await this.redis.get(key)
      if (!raw) return null
      const stored = JSON.parse(raw) as StoredRoom
      const game = Game.restore(stored.game)
      const before = onlineTokens(stored.leases)
      const now = Date.now()
      for (const [id, lease] of Object.entries(stored.leases)) {
        if (lease.until <= now) delete stored.leases[id]
      }
      const { error, update } = mutate(game, stored.leases)
      if (error) return { error }
      const online = onlineTokens(stored.leases)
      const presence: RoomEvent['presence'] = []
      for (const token of new Set([...before, ...online])) {
        if (before.has(token) === online.has(token)) continue
        const name = token === game.host ? null : game.players.get(token)?.name
        if (name !== undefined) presence.push({ name, online: online.has(token) })
      }
      const event: RoomEvent | undefined =
        update || presence.length
          ? {
              code,
              revision: ++stored.revision,
              presence,
              update,
              winners: game.winners.length ? game.winners : undefined,
            }
          : undefined
      stored.game = game.save()
      const encoded = JSON.stringify(stored)
      if (encoded !== raw || refreshTtl) {
        const written = await this.redis.eval(
          commit,
          1,
          key,
          raw,
          encoded,
          refreshTtl ? String(roomTtl) : '',
          event ? JSON.stringify(event) : '',
          this.channel,
        )
        if (!written) continue
      }
      return { game, online, revision: stored.revision }
    }
    throw new Error('A sala está ocupada. Tente novamente.')
  }

  private key(code: string) {
    return this.prefix + ':room:' + code
  }
}
