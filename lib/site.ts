export const siteName = 'Bingou!'
export const siteDescription =
  'Jogue bingo online grátis com amigos. Crie uma sala, convide pelo link e jogue no celular ou no computador, sem cadastro.'

const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
const configuredUrl = process.env.SITE_URL || (productionHost && 'https://' + productionHost)

export const siteOrigin = configuredUrl ? new URL(configuredUrl).origin : undefined

export function canonical(path: string) {
  return siteOrigin ? { canonical: new URL(path, siteOrigin).href } : undefined
}
