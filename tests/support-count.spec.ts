import { test, expect } from '@playwright/test'
import { io } from 'socket.io-client'
import { setTimeout as wait } from 'node:timers/promises'

test('meta manual configurável e convite de apoio na terceira rodada concluída', async ({
  page: host,
  browser,
  baseURL,
}) => {
  test.skip(!process.env.TEST_SUPPORT_URL, 'Use um build local com SUPPORT_URL configurada.')
  await host.goto('/')
  const support = host.getByRole('link', { name: 'Apoie o Bingou' })
  await expect(support).toHaveAttribute('href', process.env.TEST_SUPPORT_URL!)
  const gameSocket = host.waitForEvent('websocket', {
    predicate: (socket) => new URL(socket.url()).searchParams.get('transport') === 'websocket',
  })
  await host.getByRole('button', { name: 'Criar sala', exact: true }).click()
  const socketPath = new URL((await gameSocket).url()).pathname
  await host.getByRole('button', { name: /Modo de jogo/ }).click()
  await host.getByRole('button', { name: /Qualquer posição/ }).click()
  const target = host.getByRole('spinbutton', { name: 'Números para ganhar' })
  await expect(target).toHaveValue('5')
  await expect(target).toHaveAttribute('min', '1')
  await expect(target).toHaveAttribute('max', '24')
  const confirmMode = host.getByRole('button', { name: 'Usar este modo' })
  for (const value of ['', '0', '1.5', '25']) {
    await target.fill(value)
    await expect(confirmMode).toBeDisabled()
    await expect(target).toHaveAttribute('aria-invalid', 'true')
    await expect(
      host.getByText(
        value ? 'Digite um número inteiro de 1 a 24.' : 'Digite quantos números são necessários para ganhar.',
      ),
    ).toBeVisible()
  }
  await target.fill('24')
  await expect(confirmMode).toBeEnabled()
  await target.fill('1')
  await expect(target).toHaveAttribute('aria-invalid', 'false')
  await confirmMode.click()
  await expect(host.getByText('Marque 1 número em qualquer posição.')).toBeVisible()

  const code = new URL(host.url()).pathname.slice(1)
  const token = await host.evaluate((code) => localStorage.getItem('bingou.' + code), code)
  const controls = io(baseURL!, {
    path: socketPath,
    addTrailingSlash: socketPath.endsWith('/'),
    transports: ['websocket'],
  })
  const guest = await browser.newPage({ viewport: { width: 360, height: 740 } })
  try {
    expect(await controls.timeout(3000).emitWithAck('join', code, token)).toEqual({})
    await guest.goto(host.url())
    await guest.getByRole('button', { name: 'Cartela 1', exact: true }).click()
    await guest.getByText('Confirmar cartela').click()
    await expect(guest.getByText('0 de 1')).toBeVisible()
    const numbers = new Set((await guest.locator('.grid button').allTextContents()).map(Number))
    const invite = guest.getByRole('complementary', { name: 'Curtindo o Bingou?' })

    await host.getByRole('button', { name: 'Nova rodada' }).click()
    await expect(host.getByText('Rodada 2', { exact: true })).toBeVisible()
    for (let round = 2; round <= 5; round++) {
      let ball = 0
      for (let tries = 0; tries < 75; tries++) {
        const draw = controls.timeout(3000).emitWithAck('play', round, 0)
        expect(await draw).toEqual({})
        const shown = host.locator('.numbers .last')
        await expect(host.getByText(`${tries + 1} de 75`, { exact: true })).toBeVisible()
        ball = Number(await shown.innerText())
        if (numbers.has(ball)) break
        await wait(110)
      }
      expect(numbers.has(ball)).toBe(true)
      await expect(guest.locator('.latest-ball')).toHaveText(String(ball))
      await expect(guest.getByText('0 de 1')).toBeVisible()
      await expect(guest.getByText('Você bingou!')).toHaveCount(0)
      await guest.getByRole('button', { name: String(ball), exact: true }).click()
      await expect(guest.getByText('Você bingou!')).toBeVisible()
      await expect(guest.locator('.win-cell')).toHaveCount(1)
      if (round === 4) {
        await expect(invite.getByRole('link', { name: 'Apoiar via Pix' })).toHaveAttribute(
          'href',
          process.env.TEST_SUPPORT_URL!,
        )
        await invite.getByRole('button', { name: 'Agora não' }).click()
      }
      await expect(invite).toHaveCount(0)
      if (round < 5) {
        await host.getByRole('button', { name: 'Nova rodada' }).click()
        await expect(host.getByText('0 de 75', { exact: true })).toBeVisible()
        await expect(guest.getByText('0 de 1')).toBeVisible()
      }
      if (round === 2) {
        await guest.reload()
        await expect(guest.getByText('0 de 1')).toBeVisible()
      }
    }
  } finally {
    controls.disconnect()
    await guest.close()
  }
})
