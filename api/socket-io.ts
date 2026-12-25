import { createServer } from 'node:http'
import { attachRedisGame } from '../lib/redis-game.ts'
import { vercelSocketPath } from '../lib/socket-config.ts'

const server = createServer((_req, res) => res.writeHead(426).end())
attachRedisGame(server, vercelSocketPath)
export default server
