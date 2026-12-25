import { io, type Socket } from 'socket.io-client'
import type { ServerEvents, ClientEvents } from '../lib/rules'
import { vercelSocketPath } from '../lib/socket-config'

export function connection(): Socket<ServerEvents, ClientEvents> {
  const external = process.env.NEXT_PUBLIC_GAME_URL
  const vercel = !external && process.env.NEXT_PUBLIC_VERCEL === '1'
  return io(external || undefined, {
    autoConnect: false,
    path: vercel ? vercelSocketPath : '/socket.io',
    addTrailingSlash: !vercel,
    transports: vercel ? ['websocket'] : ['websocket', 'polling'],
    tryAllTransports: !vercel,
  })
}
