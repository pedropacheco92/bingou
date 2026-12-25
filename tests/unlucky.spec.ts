import { test, expect } from '@playwright/test'

test('Azarão mostra a primeira bola que eliminou a cartela e limpa o aviso na nova rodada', async ({
  browser,
  page: host,
}) => {
  await host.goto('/')
  await host.getByText('Criar sala').click()
  const mode = host.getByRole('button', { name: /Modo de jogo/ })
  await mode.click()
  await host.getByText('Azarão', { exact: true }).click()
  await expect(host.getByText('Marcação automática no Azarão')).toBeVisible()
  await expect(host.getByRole('switch')).toHaveCount(0)
  const players = await Promise.all(
    [320, 390, 414].map((width) => browser.newPage({ viewport: { width, height: 844 } })),
  )
  try {
    for (const p of players) {
      await p.goto(host.url())
      await p.getByLabel('Cartela 1').click()
      await p.getByText('Confirmar cartela').click()
      await expect(p.getByText('Você está no jogo')).toBeVisible()
      await expect(p.locator('.grid button:enabled')).toHaveCount(0)
    }
    const first = players[0]
    const cards = await Promise.all(players.map((p) => p.locator('.grid button').allTextContents()))
    for (let i = 0; i < 75; i++) {
      await host.getByText('Sortear número').click()
      await expect(host.locator('.numbers .out,.numbers .last')).toHaveCount(i + 1)
      const n = await host.locator('.numbers .last').innerText()
      await expect(first.locator('.large')).toHaveText(n)
      const hits = players.filter((_, i) => cards[i].includes(n))
      if (!hits.length) continue
      if (hits.length === players.length) {
        for (const p of players) {
          await expect(p.getByText('Empate!')).toBeVisible()
          await expect(p.locator('.eliminated')).toHaveCount(0)
        }
        break
      }
      const p = hits[0]
      const status = p.getByText('Fora da rodada · Saiu o ' + n)
      await expect(status).toBeVisible()
      await expect(p.locator('.first-hit')).toHaveText(n)
      await expect(p.locator('.first-hit')).toHaveAttribute('aria-pressed', 'true')
      await p.reload()
      await expect(status).toBeVisible()
      expect(await p.evaluate(() => document.body.scrollWidth)).toBe(p.viewportSize()!.width)
      if (process.env.CAPTURE) await p.screenshot({ path: '/tmp/azarao.png', fullPage: true })
      break
    }
    const finished = await host.locator('.winning').count()
    await host.getByRole('button', { name: 'Nova rodada', exact: true }).click()
    if (!finished) await host.getByRole('button', { name: 'Começar nova rodada' }).click()
    for (const p of players) await expect(p.getByText('Você está no jogo')).toBeVisible()
    await mode.click()
    await host.getByText('Linha', { exact: true }).click()
    await expect(host.getByRole('switch')).not.toBeChecked()
    await expect(first.locator('.grid button:enabled')).toHaveCount(24)
  } finally {
    await Promise.all(players.map((p) => p.close()))
  }
})
