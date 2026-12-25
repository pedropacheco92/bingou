import type { MetadataRoute } from 'next'
import { siteOrigin } from '../lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteOrigin) return []
  return ['/', '/regras', '/sobre', '/termos-de-uso', '/privacidade', '/creditos'].map(path => ({
    url: new URL(path, siteOrigin).href,
  }))
}
