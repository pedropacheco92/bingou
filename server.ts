import { createServer } from 'node:http'
import { Server, type Socket } from 'socket.io'
import { Game, roomCode } from './lib/game.ts'
import { attachRedisGame } from './lib/redis-game.ts'
import { localAddress } from './lib/local.ts'
import { vercelSocketPath } from './lib/socket-config.ts'
import type { Action, ClientEvents, ServerEvents, Update } from './lib/rules.ts'

const dev = process.argv.includes('--dev')
const port = Number(process.env.PORT || 3100)
const site = process.env.SITE_ORIGIN && new URL(process.env.SITE_ORIGIN).origin
const server = createServer()
if (process.argv.includes('--game-only')) {
  if (!site) throw new Error('Defina SITE_ORIGIN com a origem do site que vai acessar o jogo.')
  server.on('request', (_req, res) => res.writeHead(204).end())
} else {
  const { default: next } = await import('next')
  const app = next({ dev, port })
  await app.prepare()
  const handle = app.getRequestHandler()
  // A navegação local e os convites precisam da mesma origem para compartilhar o localStorage.
  const lan = !process.env.NEXT_PUBLIC_GAME_URL && !site && process.env.LAN !== '0' && localAddress()
  server.on('request', (req, res) => {
    if (
      lan &&
      req.method === 'GET' &&
      !req.headers['x-forwarded-host'] &&
      /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '') &&
      /^\/(?:[a-z0-9]{6}\/?)?(?:\?.*)?$/i.test(req.url ?? '') &&
      req.headers.accept?.includes('text/html')
    ) {
      res.writeHead(307, { Location: 'http://' + lan + ':' + port + req.url, 'Cache-Control': 'no-store' })
      res.end()
      return
    }
    return handle(req, res)
  })
}
if (process.env.REDIS_URL || process.env.KV_URL) {
  attachRedisGame(server, process.env.VERCEL === '1' ? vercelSocketPath : '/socket.io')
} else {
  const io = new Server<ClientEvents, ServerEvents>(server, {
    serveClient: false,
    maxHttpBufferSize: 4096,
    cors: site ? { origin: site } : undefined,
    httpCompression: { threshold: 256 },
    perMessageDeflate: {
      threshold: 256,
      serverNoContextTakeover: true,
      clientNoContextTakeover: true,
    },
    allowRequest(req, done) {
      const origin = req.headers.origin
      const allowed = site
        ? origin === site
        : origin === 'https://' + req.headers.host || origin === 'http://' + req.headers.host
      done(null, !origin || allowed)
    },
  })

  type Peer = Socket<ClientEvents, ServerEvents>
  type Room = { game: Game; peers: Map<Peer, string> }
  const rooms = new Map<string, Room>()
  const valid = (token: unknown) => typeof token === 'string' && /^[a-f0-9]{48}$/.test(token)

  function presence({ game, peers }: Room, token: string, online: boolean) {
    const name = token === game.host ? null : game.players.get(token)?.name
    if (name === undefined) return
    for (const [peer, id] of peers) {
      if (id !== token) peer.emit('u', { name, online })
    }
  }

  function publish({ game, peers }: Room, actor: string, action: Action) {
    for (const [peer, id] of peers) {
      let change: Update
      switch (action.type) {
        case 'draw':
          change = game.drawn.at(-1)!
          break
        case 'mark':
          if (actor !== id && !game.winners.length) continue
          change = actor === id ? -action.number : null
          break
        case 'pick':
          change = { name: game.players.get(actor)!.name!, online: true }
          if (actor === id) change.index = action.index
          break
        case 'reset':
          change = { round: game.round }
          break
        case 'auto':
        case 'mode':
          change = game.settings
          break
      }
      if (game.winners.length) peer.emit('u', change, game.winners)
      else peer.emit('u', change)
    }
  }

  io.on('connection', (socket) => {
    let current: Room | undefined
    let created = false
    let budget = 30
    let last = Date.now()
    function allowed() {
      const now = Date.now()
      budget = Math.min(30, budget + (now - last) / 100)
      last = now
      if (budget < 1) return false
      budget--
      return true
    }
    socket.on('create', (token, reply) => {
      if (typeof reply !== 'function') return
      if (!valid(token) || created || current || rooms.size >= 1000)
        return reply({ error: 'Não foi possível criar a sala. Tente de novo mais tarde.' })
      created = true
      let code = roomCode()
      while (rooms.has(code)) code = roomCode()
      rooms.set(code, { game: new Game(code, token), peers: new Map() })
      reply({ code })
    })
    socket.on('join', (code, token, reply) => {
      if (typeof reply !== 'function') return
      const room = rooms.get(code)
      if (!allowed() || !room || !valid(token) || current)
        return reply({ error: 'Sala não encontrada. Confira o código ou peça um novo link.' })
      const error = room.game.join(token)
      if (error) return reply({ error })
      current = room
      const online = new Set(room.peers.values())
      if (!online.has(token)) presence(room, token, true)
      room.peers.set(socket, token)
      room.game.activeAt = Date.now()
      socket.emit('state', room.game.snapshot(token, online.add(token)))
      reply({})
    })
    socket.on('play', (round, input, reply) => {
      if (typeof reply !== 'function') return
      const token = current?.peers.get(socket)
      if (!current || !token || current.game.round !== round)
        return reply({ error: 'A sala mudou. Tente de novo.' })
      if (!allowed()) return reply({ error: 'Espere um instante.' })
      const { game, peers } = current
      const online = new Set(peers.values())
      const action: Action =
        typeof input !== 'number' ? input : input === 0 ? { type: 'draw' } : { type: 'mark', number: input }
      const error = game.play(token, action, online)
      if (error) return reply({ error })
      game.activeAt = Date.now()
      publish(current, token, action)
      reply({})
    })
    socket.on('disconnect', () => {
      const token = current?.peers.get(socket)
      if (!current || !token) return
      current.peers.delete(socket)
      if (!new Set(current.peers.values()).has(token)) presence(current, token, false)
    })
  })

  setInterval(() => {
    for (const [code, { game, peers }] of rooms) {
      if (Date.now() - game.activeAt < 6 * 60 * 60 * 1000) continue
      rooms.delete(code)
      for (const peer of peers.keys()) {
        peer.emit('expired')
        peer.disconnect()
      }
    }
  }, 60_000).unref()
}

server.listen(port, () => console.log('Bingou! http://localhost:' + port))
