import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../lib/game.ts'
import { winningPattern, type Action, type Mode } from '../lib/rules.ts'

function setup() {
  const game = new Game('ABCDE2', 'host')
  const online = new Set(['host', 'ana', 'bia'])
  const play = (action: Action, token = 'host') => game.play(token, action, online)
  const info = (token = 'ana') => game.snapshot(token, online)
  function pick(token = 'ana') {
    assert.equal(play({ type: 'pick', index: 1, name: token }, token), undefined)
    return info(token).card!
  }
  game.join('ana')
  game.join('bia')
  return { game, online, play, info, pick }
}

test('4 opções por pessoa, colunas de 15 números, centro livre e escolha persistente', () => {
  const { game, info, play, pick } = setup()
  const cards = [...info().offers!, ...info('bia').offers!]
  assert.equal(new Set(cards.map((card) => card.join())).size, 8)
  for (const card of cards) {
    assert.equal(card.length, 25)
    assert.equal(card[12], 0)
    assert.equal(new Set(card).size, 25)
    card.forEach((n, i) => {
      if (i !== 12) assert.equal(Math.floor((n - 1) / 15), i % 5)
    })
  }
  assert.ok(play({ type: 'pick', index: 4, name: '' }, 'ana'))
  assert.deepEqual(pick(), cards[1])
  game.join('ana')
  assert.deepEqual(info().card, cards[1])
  assert.equal(info().offers, undefined)
  assert.equal(info('host').card, undefined)
  assert.equal(info('bia').card, undefined)
  assert.ok(play({ type: 'pick', index: 0, name: 'ana' }, 'ana'))
  assert.ok(play({ type: 'pick', index: 0, name: ' ANA ' }, 'bia'))
})

test('somente o cantador configura, sorteia e reinicia. As 75 bolas são distintas', () => {
  const { play, info, pick } = setup()
  pick()
  for (const action of [
    { type: 'draw' },
    { type: 'mode', mode: 'x' },
    { type: 'auto', enabled: true },
    { type: 'reset' },
  ] as const)
    assert.ok(play(action, 'ana'))
  assert.ok(play({ type: 'mode', mode: 'constructor' as Mode }))
  assert.equal(info().drawn.length, 0)
  assert.equal(info().auto, false)
  for (let i = 0; i < 75; i++) assert.equal(play({ type: 'draw' }), undefined)
  assert.deepEqual(
    [...info().drawn].sort((a, b) => a - b),
    Array.from({ length: 75 }, (_, i) => i + 1),
  )
  assert.ok(play({ type: 'draw' }))
  assert.ok(play({ type: 'auto', enabled: true }))
  assert.ok(play({ type: 'mode', mode: 'diagonal' }))
  assert.equal(info().mode, 'line')
  assert.deepEqual(info().marks, [])
})

const examples = {
  line: [10, 11, 13, 14],
  column: [1, 6, 11, 16, 21],
  diagonal: [4, 8, 16, 20],
  x: [0, 6, 18, 24, 4, 8, 16, 20],
  corners: [0, 4, 20, 24],
  full: Array.from({ length: 25 }, (_, i) => i).filter((i) => i !== 12),
}
for (const [mode, cells] of Object.entries(examples))
  test('marcação manual e vitória em ' + mode, () => {
    const { play, pick, info } = setup()
    const card = pick()
    play({ type: 'mode', mode: mode as Mode })
    const mark = (number: number) => play({ type: 'mark', number }, 'ana')
    assert.ok(mark(card[0]))
    for (let i = 0; i < 75; i++) play({ type: 'draw' })
    assert.ok(mark(0))
    assert.ok(mark(info().drawn.find((n) => !card.includes(n))!))
    assert.deepEqual(info().marks, [])
    for (const i of cells) {
      assert.deepEqual(info().winners, [])
      assert.equal(mark(card[i]), undefined)
    }
    assert.deepEqual(info().winners, ['ana'])
    const highlighted = winningPattern(mode as Mode, card, new Set(info().marks))!
    assert.deepEqual(new Set(highlighted.filter((i) => i !== 12)), new Set(cells))
    assert.equal(highlighted.includes(12), ['line', 'diagonal', 'x', 'full'].includes(mode))
    assert.ok(mark(card[0]))
    play({ type: 'reset' })
    assert.deepEqual(info().card, card)
    assert.deepEqual(info().drawn, [])
    assert.deepEqual(info().marks, [])
    assert.deepEqual(info().winners, [])
    assert.equal(info().round, 2)
  })

test('preenchimento automático, entrada tardia e empate na mesma bola', () => {
  const { game, play, pick, info } = setup()
  const card = pick()
  play({ type: 'auto', enabled: true })
  play({ type: 'mode', mode: 'corners' })
  for (const i of [0, 4, 20]) {
    game.remaining = [card[i]]
    play({ type: 'draw' })
  }
  game.players.get('bia')!.offers[1] = [...card]
  pick('bia')
  assert.deepEqual(info('bia').marks, info().marks)
  game.remaining = [card[24]]
  play({ type: 'draw' })
  assert.deepEqual(info().winners, ['ana', 'bia'])
  assert.ok(play({ type: 'draw' }))
})

test('Azarão exige dois participantes, marca automaticamente e preserva a preferência dos outros modos', () => {
  const { game, play, pick, info } = setup()
  const card = pick()
  play({ type: 'mode', mode: 'unlucky' })
  assert.equal(info().auto, true)
  assert.ok(play({ type: 'auto', enabled: false }))
  assert.ok(play({ type: 'mark', number: card[0] }, 'ana'))
  assert.ok(play({ type: 'draw' }))
  const other = pick('bia')
  const hit = card.find((n) => !other.includes(n))!
  game.remaining = [hit]
  play({ type: 'draw' })
  assert.deepEqual(info().marks, [hit])
  assert.deepEqual(info('bia').marks, [])
  assert.deepEqual(info().winners, ['bia'])
  play({ type: 'reset' })
  assert.equal(info().auto, true)
  assert.deepEqual(info().marks, [])
  play({ type: 'mode', mode: 'line' })
  assert.equal(info().auto, false)
  play({ type: 'auto', enabled: true })
  play({ type: 'mode', mode: 'unlucky' })
  play({ type: 'mode', mode: 'x' })
  assert.equal(info().auto, true)
})

test('Azarão permite empate quando todos os sobreviventes acertam juntos', () => {
  const { game, play, pick, info } = setup()
  const card = pick()
  game.players.get('bia')!.offers[1] = [...card]
  pick('bia')
  play({ type: 'mode', mode: 'unlucky' })
  game.remaining = [card[0]]
  play({ type: 'draw' })
  assert.deepEqual(info().winners, ['ana', 'bia'])
})

test('Qualquer posição exige marcações, exclui o centro e restaura a meta', () => {
  const { game, play, info, pick } = setup()
  const card = pick()
  assert.equal(play({ type: 'mode', mode: 'count' }), undefined)
  assert.equal(info().target, 5)
  for (const target of [0, 25, 1.5, NaN]) {
    assert.ok(play({ type: 'mode', mode: 'count', target }))
  }

  const drawn = [card[0], card[6], card[13], card[19], card[23]]
  game.remaining = [...drawn]
  for (const _ of drawn) assert.equal(play({ type: 'draw' }), undefined)
  assert.deepEqual(info().winners, [])
  assert.ok(play({ type: 'mode', mode: 'count', target: 1 }))
  assert.ok(play({ type: 'mark', number: 0 }, 'ana'))
  for (const n of drawn.slice(0, 4)) assert.equal(play({ type: 'mark', number: n }, 'ana'), undefined)
  assert.deepEqual(info().winners, [])
  assert.equal(play({ type: 'mark', number: drawn[4] }, 'ana'), undefined)
  assert.deepEqual(info().winners, ['ana'])
  assert.deepEqual(winningPattern('count', card, new Set(info().marks), info().target), [0, 6, 13, 19, 23])

  play({ type: 'reset' })
  assert.equal(play({ type: 'mode', mode: 'count', target: 24 }), undefined)
  assert.equal(Game.restore(JSON.parse(JSON.stringify(game.save()))).settings.target, 24)
  assert.equal(Game.restore({ ...game.save(), target: undefined }).settings.target, 5)
  assert.equal(play({ type: 'mode', mode: 'count', target: 1 }), undefined)
  assert.equal(play({ type: 'auto', enabled: true }), undefined)
  game.remaining = [card[0]]
  assert.equal(play({ type: 'draw' }), undefined)
  assert.deepEqual(info().winners, ['ana'])
})
