import type { Server as HttpServer } from 'node:http'
import Redis from 'ioredis'
import { Server, type Socket } from 'socket.io'
import { RedisRooms, leaseMs, type RoomEvent } from './redis-rooms.ts'
import type { Action, ClientEvents, Reply, ServerEvents } from './rules.ts'

type Peer = Socket<ClientEvents, ServerEvents>
type Membership = { code: string; token: string; revision?: number; pending: RoomEvent[] }
const validToken = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{48}$/.test(value)

function sendEvent(peer: Peer, member: Membership, event: RoomEvent) {
  if (member.revision === undefined) {
    if (member.pending.length >= 128) peer.conn.close()
    else member.pending.push(event)
    return
  }
  if (event.revision <= member.revision) return
  if (event.revision !== member.revision + 1) {
    peer.conn.close()
    return
  }
  member.revision = event.revision
  for (const presence of event.presence) peer.emit('u', presence)

  const update = event.update
  if (!update) return
  const isActor = update.actor === member.token
  let change = update.change
  if (typeof change === 'number' && change < 0 && !isActor) {
    if (!event.winners) return
    change = null
  }
  if (isActor && update.index !== undefined && change && typeof change === 'object') {
    change = { ...change, index: update.index }
  }
  if (event.winners) peer.emit('u', change, event.winners)
  else peer.emit('u', change)
}

export function attachRedisGame(server: HttpServer, path: string) {
  const io = new Server<ClientEvents, ServerEvents>(server, {
    path,
    addTrailingSlash: false,
    transports: ['websocket'],
    serveClient: false,
    maxHttpBufferSize: 4096,
    perMessageDeflate: { threshold: 256, serverNoContextTakeover: true, clientNoContextTakeover: true },
    allowRequest(req, done) {
      const origin = req.headers.origin
      const allowed = process.env.SITE_ORIGIN
        ? origin === process.env.SITE_ORIGIN
        : origin === 'https://' + req.headers.host || origin === 'http://' + req.headers.host
      done(null, !origin || allowed)
    },
  })

  const url = process.env.REDIS_URL || process.env.KV_URL
  const redis = url
    ? new Redis(url, {
        lazyConnect: true,
        connectTimeout: 4000,
        commandTimeout: 5000,
        maxRetriesPerRequest: 1,
        autoResendUnfulfilledCommands: false,
      })
    : undefined
  const subscriber = redis?.duplicate({ autoResubscribe: false, autoResendUnfulfilledCommands: false })
  const rooms =
    redis &&
    new RedisRooms(redis, process.env.REDIS_PREFIX || 'bingou:' + (process.env.VERCEL_ENV || 'local'))
  const peers = new Map<Peer, Membership>()
  let subscribing: Promise<unknown> | undefined
  redis?.on('error', () => console.error('Conexão Redis indisponível.'))
  subscriber?.on('error', () => console.error('Assinatura Redis indisponível.'))

  subscriber?.on('close', () => {
    subscribing = undefined
    // Qualquer evento durante a interrupção é recuperado pelo snapshot após reconectar.
    for (const peer of peers.keys()) peer.conn.close()
  })
  subscriber?.on('message', (_channel, json: string) => {
    const event = JSON.parse(json) as RoomEvent
    for (const [peer, member] of peers) {
      if (member.code === event.code) sendEvent(peer, member, event)
    }
  })

  io.on('connection', (socket) => {
    let creating = false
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

    async function respond(reply: (status: Reply) => void, action: (store: RedisRooms) => Promise<Reply>) {
      if (typeof reply !== 'function') return
      if (!rooms) return reply({ error: 'O Redis da sala ainda não foi configurado.' })
      try {
        reply(await action(rooms))
      } catch {
        reply({ error: 'Conexão com a sala instável. Tente novamente.', retry: true })
      }
    }

    socket.on(
      'create',
      (token, reply) =>
        void respond(reply, async (store) => {
          if (!validToken(token) || creating || peers.has(socket))
            return { error: 'Não foi possível criar a sala.' }
          creating = true
          try {
            return { code: await store.create(token) }
          } catch (error) {
            creating = false
            throw error
          }
        }),
    )

    socket.on(
      'join',
      (code, token, reply) =>
        void respond(reply, async (store) => {
          if (!allowed() || !validToken(token) || typeof code !== 'string' || !/^[A-Z2-9]{6}$/.test(code))
            return { error: 'Sala não encontrada. Confira o código ou peça um novo link.' }
          if (peers.has(socket)) return { error: 'Você já está conectado à sala.' }

          const member: Membership = { code, token, pending: [] }
          peers.set(socket, member)
          let joined = false
          try {
            subscribing ??= subscriber!.subscribe(store.channel).catch((error) => {
              subscribing = undefined
              throw error
            })
            await subscribing
            if (!socket.connected) return {}
            const result = await store.edit(code, true, (game, leases) => {
              if (!socket.connected) return { error: 'A conexão foi encerrada.' }
              const error = game.join(token)
              if (!error) leases[socket.id] = { token, until: Date.now() + leaseMs }
              return { error }
            })
            if (!result) return { error: 'Sala não encontrada. Confira o código ou peça um novo link.' }
            if ('error' in result) return { error: result.error }
            if (!socket.connected) {
              await store.edit(code, false, (_game, leases) => {
                delete leases[socket.id]
                return {}
              })
              return {}
            }
            member.revision = result.revision
            socket.emit('state', result.game.snapshot(token, result.online))
            for (const event of member.pending) sendEvent(socket, member, event)
            member.pending = []
            joined = true
            return {}
          } finally {
            if (!joined) peers.delete(socket)
          }
        }),
    )

    socket.on(
      'play',
      (round, input, reply) =>
        void respond(reply, async (store) => {
          const member = peers.get(socket)
          if (member?.revision === undefined) return { error: 'Aguarde a reconexão.' }
          if (!allowed()) return { error: 'Espere um instante.' }
          const { token, code } = member
          const action: Action =
            typeof input !== 'number'
              ? input
              : input === 0
                ? { type: 'draw' }
                : { type: 'mark', number: input }
          const result = await store.edit(code, true, (game, leases) => {
            if (game.round !== round) return { error: 'A sala mudou. Tente de novo.' }
            if (!socket.connected) return { error: 'A conexão foi encerrada.' }
            leases[socket.id] = { token, until: Date.now() + leaseMs }
            const online = new Set(Object.values(leases).map((lease) => lease.token))
            const error = game.play(token, action, online)
            if (error) return { error }
            switch (action.type) {
              case 'draw':
                return { update: { change: game.drawn.at(-1)! } }
              case 'mark':
                return { update: { change: -action.number, actor: token } }
              case 'pick':
                return {
                  update: {
                    change: { name: game.players.get(token)!.name!, online: true },
                    actor: token,
                    index: action.index,
                  },
                }
              case 'reset':
                return { update: { change: { round: game.round } } }
              default:
                return { update: { change: game.settings } }
            }
          })
          if (!result) {
            socket.emit('expired')
            socket.disconnect()
            return { error: 'A sala expirou.' }
          }
          return 'error' in result ? { error: result.error } : {}
        }),
    )

    socket.on('disconnect', () => {
      const member = peers.get(socket)
      peers.delete(socket)
      if (member?.revision === undefined) return
      void rooms!
        .edit(member.code, false, (_game, leases) => {
          delete leases[socket.id]
          return {}
        })
        .catch(() => {}) // Uma falha de limpeza é coberta pela expiração da presença.
    })
  })

  // Uma renovação por sala nesta instância, sem renovar o prazo de inatividade da partida.
  const heartbeat = setInterval(() => {
    const codes = new Set(
      [...peers.values()].filter((member) => member.revision !== undefined).map((member) => member.code),
    )
    for (const code of codes) {
      void rooms!
        .edit(code, false, (_game, leases) => {
          for (const [peer, member] of peers) {
            if (peer.connected && member.code === code && member.revision !== undefined)
              leases[peer.id] = { token: member.token, until: Date.now() + leaseMs }
          }
          return {}
        })
        .then((result) => {
          if (!result)
            for (const [peer, member] of peers) {
              if (member.code !== code) continue
              peer.emit('expired')
              peer.disconnect()
            }
        })
        .catch(() => {})
    }
  }, 45_000).unref()

  server.once('close', () => {
    clearInterval(heartbeat)
    subscriber?.disconnect()
    redis?.disconnect()
  })
  return io
}
