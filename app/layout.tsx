import '@fontsource-variable/fredoka/wght.css'
import '@fontsource-variable/nunito-sans/wght.css'
import './globals.css'

import type { Metadata } from 'next'
import { siteOrigin } from '../lib/site'
import { SiteAnalytics } from './site-analytics'

export const metadata: Metadata = {
  metadataBase: siteOrigin ? new URL(siteOrigin) : undefined,
  robots: process.env.VERCEL_ENV === 'preview' ? { index: false, follow: true } : undefined,
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        {children}
        {process.env.VERCEL_ENV === 'production' && <SiteAnalytics />}
      </body>
    </html>
  )
}
