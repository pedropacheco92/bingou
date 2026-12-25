import { test, expect } from '@playwright/test'
import { io } from 'socket.io-client'
import { randomBytes } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'

test('só as casas da linha vencedora ficam vermelhas', async ({ page, baseURL }) => {
  const host = io(process.env.GAME_URL || baseURL!, { transports: ['websocket'] })
  const token = randomBytes(24).toString('hex')
  const play = (input: unknown) => host.timeout(5000).emitWithAck('play', 1, input)
  try {
    const { code } = await host.timeout(5000).emitWithAck('create', token)
    await host.timeout(5000).emitWithAck('join', code, token)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/' + code)
    await page.getByLabel('Cartela 1').click()
    await page.getByRole('textbox').fill('Lia')
    await page.getByText('Confirmar cartela').click()
    const cells = page.locator('.player .grid button')
    await expect(cells).toHaveCount(24)
    const wanted = new Set((await cells.allTextContents()).slice(0, 6).map(Number))
    host.on('u', (n) => wanted.delete(n))
    while (wanted.size) {
      expect(await play(0)).toEqual({})
      await wait(105)
    }
    await cells.nth(5).click()
    for (let i = 0; i < 5; i++) await cells.nth(i).click()
    await expect(page.locator('.win-cell')).toHaveCount(5)
    for (let i = 0; i < 5; i++)
      await expect(cells.nth(i).locator('span')).toHaveCSS('background-color', 'rgb(213, 30, 66)')
    await expect(cells.nth(5).locator('span')).toHaveCSS('background-color', 'rgb(64, 92, 245)')
    if (process.env.CAPTURE) await page.locator('.player .ticket').screenshot({ path: '/tmp/vitoria.png' })
    await page.reload()
    await expect(page.locator('.win-cell')).toHaveCount(5)
    await play({ type: 'reset' })
    await expect(page.locator('.win-cell')).toHaveCount(0)
  } finally {
    host.disconnect()
  }
})
