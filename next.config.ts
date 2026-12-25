import type { NextConfig } from 'next'
import { localAddress } from './lib/local.ts'

const lanHost = process.env.NODE_ENV === 'development' ? localAddress() : undefined
const config: NextConfig = {
  devIndicators: false,
  // O servidor local usa este mesmo IP para os convites na rede Wi-Fi.
  ...(lanHost ? { allowedDevOrigins: [lanHost] } : {}),
  poweredByHeader: false,
  compress: true,
  env: {
    NEXT_PUBLIC_VERCEL: process.env.VERCEL === '1' ? '1' : '',
  },
  distDir: process.env.NEXT_DIST_DIR || '.next',
}
export default config
