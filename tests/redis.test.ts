import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import { io, type Socket } from 'socket.io-client'
import { attachRedisGame } from '../lib/redis-game.ts'
import { vercelSocketPath } from '../lib/socket-config.ts'
import type { ClientEvents, ServerEvents, Snapshot } from '../lib/rules.ts'

type Client = Socket<ServerEvents, ClientEvents>
const token = () => randomBytes(24).toString('hex')

test(
  'Redis sincroniza instâncias e recupera a partida depois que o WebSocket fecha',
  {
    skip: !process.env.REDIS_URL,
    timeout: 20_000,
  },
  async () => {
    process.env.REDIS_PREFIX = 'bingou:test:' + token()
    const clients: Client[] = []
    async function instance() {
      const server = createServer()
      const sockets = attachRedisGame(server, vercelSocketPath)
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
      const address = server.address()
      if (!address || typeof address === 'string') throw new Error('Porta indisponível')
      return { sockets, url: 'http://127.0.0.1:' + address.port }
    }
    function connect(url: string) {
      const client: Client = io(url, {
        path: vercelSocketPath,
        addTrailingSlash: false,
        transports: ['websocket'],
        forceNew: true,
        reconnectionDelay: 30,
        reconnectionDelayMax: 50,
      })
      clients.push(client)
      return client
    }
    async function join(client: Client, code: string, identity: string): Promise<Snapshot> {
      const snapshot = new Promise<Snapshot>((resolve) => client.once('state', resolve))
      assert.deepEqual(await client.timeout(3000).emitWithAck('join', code, identity), {})
      return snapshot
    }
    const first = await instance()
    const second = await instance()
    try {
      const host = connect(first.url)
      const hostId = token()
      const guestId = token()
      const { code } = await host.timeout(3000).emitWithAck('create', hostId)
      assert.ok(code)
      assert.equal((await join(host, code, hostId)).host, true)
      const guest = connect(second.url)
      const offered = await join(guest, code, guestId)
      const card = offered.offers![1]
      const settings = [guest, host].map((client) => new Promise((resolve) => client.once('u', resolve)))
      assert.deepEqual(
        await host.timeout(3000).emitWithAck('play', 1, { type: 'mode', mode: 'count', target: 7 }),
        {},
      )
      assert.deepEqual(await Promise.all(settings), [
        { mode: 'count', auto: false, target: 7 },
        { mode: 'count', auto: false, target: 7 },
      ])
      const hostUpdate = new Promise((resolve) => host.once('u', resolve))
      assert.deepEqual(
        await guest.timeout(3000).emitWithAck('play', 1, { type: 'pick', index: 1, name: 'Ana' }),
        {},
      )
      assert.deepEqual(await hostUpdate, { name: 'Ana', online: true })

      // Dois cantadores com a mesma identidade em abas separadas podem clicar simultaneamente.
      const otherHost = connect(second.url)
      assert.equal((await join(otherHost, code, hostId)).host, true)
      const balls: number[] = []
      guest.on('u', (change) => {
        if (typeof change === 'number') balls.push(change)
      })
      const bothBalls = new Promise<void>((resolve) =>
        guest.on('u', () => {
          if (balls.length === 2) resolve()
        }),
      )
      const draws = await Promise.all(
        [host, otherHost].map((client) => client.timeout(3000).emitWithAck('play', 1, 0)),
      )
      assert.deepEqual(draws, [{}, {}])
      await bothBalls
      assert.equal(new Set(balls).size, 2)

      const rejoined = new Promise<Snapshot>((resolve) => guest.once('state', resolve))
      guest.once('connect', () => guest.emit('join', code, guestId, () => {}))
      second.sockets.sockets.sockets.get(guest.id!)!.conn.close()
      const afterTimeout = await rejoined
      assert.deepEqual(afterTimeout.drawn, balls)
      assert.deepEqual(afterTimeout.card, card)
      assert.equal(afterTimeout.target, 7)

      guest.disconnect()
      const missed = await host.timeout(3000).emitWithAck('play', 1, 0)
      assert.deepEqual(missed, {})
      const recovered = await join(connect(first.url), code, guestId)
      assert.deepEqual(recovered.card, card)
      assert.equal(recovered.color, 1)
      assert.equal(recovered.drawn.length, 3)
      assert.equal(recovered.players.filter((player) => player.name === 'Ana').length, 1)
    } finally {
      for (const client of clients) client.disconnect()
      await Promise.all([first.sockets.close(), second.sockets.close()])
    }
  },
)
