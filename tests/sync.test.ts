import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../lib/game.ts'
import { applyUpdate } from '../lib/sync.ts'

test('as 75 atualizações mínimas equivalem ao estado completo da sala', (t) => {
  const game = new Game('ABCDE2', 'host')
  const online = new Set(['host'])
  for (let i = 1; i <= 10; i++) {
    const token = 'token' + i
    online.add(token)
    game.join(token)
    game.play(token, { type: 'pick', index: 0, name: '' }, online)
  }
  let view = structuredClone(game.snapshot('token1', online))
  let before = 0,
    after = 0
  for (let i = 0; i < 75; i++) {
    game.play('host', { type: 'draw' }, online)
    const n = game.drawn.at(-1)!
    const full = game.snapshot('token1', online)
    before += Buffer.byteLength('42' + JSON.stringify(['state', full]))
    after += Buffer.byteLength('42' + JSON.stringify(['u', n]))
    view = applyUpdate(view, n)
    assert.deepEqual(view, full)
  }
  assert.equal(after, 741)
  t.diagnostic(
    '75 sorteios, 10 jogadores, bytes por jogador sem cabeçalhos de transporte: ' + before + ' → ' + after,
  )
})
