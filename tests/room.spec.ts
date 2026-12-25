import { test, expect } from '@playwright/test'

test('cantador e dois jogadores em tempo real', async ({ browser, page: host }) => {
  const ana = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const joao = await browser.newPage({ viewport: { width: 320, height: 660 } })
  const received: string[] = []
  ana.on('websocket', (socket) => {
    if (socket.url().includes('/socket.io/')) {
      socket.on('framereceived', ({ payload }) => received.push(payload.toString()))
    }
  })
  await host.goto('/')
  await host.getByText('Criar sala').click()
  await expect(host.getByText('Você é o cantador')).toBeVisible({ timeout: 12000 })
  const newRound = host.getByRole('button', { name: 'Nova rodada', exact: true })
  await expect(newRound).toBeVisible()
  await host.setViewportSize({ width: 390, height: 844 })
  await host.getByText('Convidar', { exact: true }).click()
  const url = await host.getByLabel('Link da sala').inputValue()
  await host.getByLabel('Fechar').click()
  await ana.goto(url)
  await joao.goto('/')
  await joao.getByText('Entrar com código').click()
  await joao.getByRole('textbox').fill(url.slice(-6).toLowerCase())
  await joao.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(ana.locator('.mini')).toHaveCount(4)
  for (const [p, name] of [
    [ana, 'Ana'],
    [joao, 'João'],
  ] as const) {
    await p.getByLabel('Cartela 2').click()
    await p.getByRole('textbox').fill(name)
    await p.getByText('Confirmar cartela').click()
    await expect(p.locator('.player')).toBeVisible()
  }
  await expect(host.getByText('2 jogadores')).toBeVisible()
  const ticket = ana.locator('.grid button')
  const original = await ticket.allTextContents()
  await ticket.first().click()
  await expect(ana.getByText(/ainda não saiu/)).toBeVisible()
  await expect(ticket.first()).toHaveAttribute('aria-pressed', 'false')
  await host.getByRole('button', { name: /Modo de jogo/ }).click()
  await host.getByText('Quatro cantos', { exact: true }).click()
  await expect(ana.getByText('Quatro cantos', { exact: true })).toBeVisible()
  const draw = host.getByText('Sortear número')
  let match = -1
  for (let i = 0; i < 52 && match < 0; i++) {
    await draw.click()
    await expect(host.locator('.numbers .out,.numbers .last')).toHaveCount(i + 1)
    const n = await host.locator('.numbers .last').innerText()
    for (const p of [ana, joao]) await expect(p.locator('.large')).toHaveText(n)
    match = original.indexOf(n)
  }
  expect(match).toBeGreaterThanOrEqual(0)
  const balls = received.filter((data) => /^42\["u",\d+\]$/.test(data))
  expect(balls).toHaveLength(await host.locator('.numbers .out,.numbers .last').count())
  expect(Math.max(...balls.map((frame) => frame.length))).toBeLessThanOrEqual(10)
  expect(received.filter((frame) => frame.startsWith('42["state",'))).toHaveLength(1)
  await ticket.nth(match).click()
  await expect(ticket.nth(match)).toHaveAttribute('aria-pressed', 'true')
  await ana.reload()
  await expect(ticket.nth(match)).toHaveAttribute('aria-pressed', 'true')
  expect(await ticket.allTextContents()).toEqual(original)
  await host.reload()
  await expect(ana.getByRole('button', { name: 'Nova rodada' })).toHaveCount(0)
  await newRound.click()
  await host.getByText('Cancelar').click()
  await expect(ticket.nth(match)).toHaveAttribute('aria-pressed', 'true')
  await newRound.click()
  await host.getByRole('dialog').getByRole('button', { name: 'Começar nova rodada' }).click()
  await expect(host.getByText('Rodada 2', { exact: true })).toBeVisible()
  await expect(host.getByText('0 de 75')).toBeVisible()
  await expect(joao.getByText('Rodada 2 iniciada!')).toBeVisible()
  await expect(ana.getByText('Aguardando sorteio')).toBeVisible()
  expect(await ticket.allTextContents()).toEqual(original)
  await expect(ticket.nth(match)).toHaveAttribute('aria-pressed', 'false')
  await host.getByRole('switch').click()
  await expect(ana.getByText('Preenchimento automático ligado.')).toBeVisible()
  await host.setViewportSize({ width: 1280, height: 850 })
  for (let i = 0; i < 75; i++) {
    await draw.click()
    await expect(host.locator('.numbers .out,.numbers .last')).toHaveCount(i + 1)
    if (await host.locator('.winning').count()) break
  }
  for (const p of [host, ana, joao]) await expect(p.locator('.winning')).toBeVisible()
  await newRound.click()
  await expect(ana.locator('.winning')).toHaveCount(0)
  await expect(ana.locator('.grid button[aria-pressed=true]')).toHaveCount(0)
  await ana.close()
  await joao.close()
})

test('o servidor devolve a cartela e o histórico após uma desconexão', async ({ baseURL }) => {
  const { io } = await import('socket.io-client')
  const host = io(baseURL!, { transports: ['websocket'] })
  const guest = io(baseURL!, { transports: ['websocket'] })
  const key = 'a'.repeat(48)
  const token = 'b'.repeat(48)
  try {
    const { code } = await host.timeout(5000).emitWithAck('create', key)
    expect(code).toMatch(/^[A-Z0-9]{6}$/)
    await host.timeout(5000).emitWithAck('join', code, key)
    const states: import('../lib/rules').Snapshot[] = []
    guest.on('state', (s) => states.push(s))
    await guest.timeout(5000).emitWithAck('join', code, token)
    const card = states.at(-1)!.offers![0]
    await guest.timeout(5000).emitWithAck('play', 1, { type: 'pick', index: 0, name: 'Ana' })
    expect(states).toHaveLength(1)
    const { error } = await guest.timeout(5000).emitWithAck('play', 1, { type: 'draw' })
    expect(error).toBeTruthy()
    guest.disconnect()
    await host.timeout(5000).emitWithAck('play', 1, { type: 'draw' })
    guest.connect()
    await guest.timeout(5000).emitWithAck('join', code, token)
    expect(states.at(-1)!.card).toEqual(card)
    expect(states.at(-1)!.drawn).toHaveLength(1)
  } finally {
    host.disconnect()
    guest.disconnect()
  }
})
