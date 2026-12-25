import { test, expect } from '@playwright/test'

test('início, instruções e validação de código no celular e no desktop', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 620],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.getByText('Criar sala')).toBeInViewport()
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
    await page.getByRole('button', { name: 'Como jogar', exact: true }).click()
    await page.getByText('Entendi').click()
  }
  await page.getByText('Entrar com código').click()
  await page.getByRole('textbox').fill('abc')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('6 caracteres')
  await page.goto('/000000')
  await expect(page.getByText(/Sala não encontrada/)).toBeVisible()
})
