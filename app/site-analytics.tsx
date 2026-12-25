'use client'

import { Analytics } from '@vercel/analytics/next'

export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const url = new URL(event.url)
        url.search = ''
        url.hash = ''
        const pathname = url.pathname.replace(/\/$/, '')
        if (pathname !== '/regras' && /^\/[a-z0-9]{6}$/i.test(pathname)) {
          url.pathname = '/sala'
        }
        return { ...event, url: url.toString() }
      }}
    />
  )
}
