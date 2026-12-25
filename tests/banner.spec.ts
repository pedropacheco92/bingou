import { test, expect, type Page } from '@playwright/test'

async function capture(page: Page, name: string) {
  if (process.env.CAPTURE) await page.screenshot({ path: '/tmp/bingou-' + name + '.png', fullPage: true })
}

test('rodapé e páginas institucionais sem anúncios', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('googlesyndication')) requests.push(req.url())
  })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [390, 844],
    [360, 740],
    [320, 620],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.getByText('Entrar com código')).toBeInViewport({ ratio: 1 })
    expect(await page.evaluate(() => document.body.scrollWidth)).toEqual(width)
    await capture(page, 'home' + width)
  }
  await expect(page.locator('footer a').filter({ hasText: 'PachecoTech' })).toHaveAttribute(
    'href',
    'https://pachecotech.dev',
  )
  await expect(page.getByText('Contato', { exact: true })).toHaveAttribute(
    'href',
    'https://pachecotech.dev/#contato',
  )
  for (const label of ['Sobre', 'Privacidade', 'Créditos', 'Termos de uso']) {
    await page.getByRole('link', { name: label, exact: true }).click()
    await expect(page.locator('article h1')).toContainText(label)
    await expect(page.locator('aside')).toHaveCount(0)
    await page.getByText('Voltar ao início').click()
  }
  expect(requests).toEqual([])
})

test('sala sem anúncios em celular e desktop', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByText('Criar sala').click()
  await expect(page.locator('.host')).toBeVisible()
  const guest = await browser.newPage()
  await guest.goto(page.url())
  await expect(guest.locator('.mini')).toHaveCount(4)
  await expect(guest.locator('.room-banner')).toHaveCount(0)
  await guest.getByLabel('Cartela 1').click()
  await guest.getByText('Confirmar cartela').click()
  await expect(guest.locator('.player')).toBeVisible()
  for (const p of [page, guest]) {
    for (const width of [1440, 1240, 1024, 390]) {
      await p.setViewportSize({ width, height: 900 })
      await expect(p.getByRole('complementary', { name: 'Publicidade' })).toHaveCount(0)
      expect(await p.evaluate(() => document.body.scrollWidth)).toEqual(width)
      await capture(p, (p === page ? 'host' : 'guest') + width)
    }
  }
  await guest.close()
})
