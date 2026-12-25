export function supportUrl(value = process.env.SUPPORT_URL ?? process.env.LIVEPIX_URL) {
  value = value?.trim()
  if (!value) return undefined
  try {
    const url = new URL(value)
    const livePix = url.hostname === 'livepix.gg' || url.hostname.endsWith('.livepix.gg')
    const likiro = url.hostname === 'likiro.com' || url.hostname === 'www.likiro.com'
    if ((likiro || livePix) && url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {
    // Um endereço inválido mantém a opção de apoio oculta.
  }
}
