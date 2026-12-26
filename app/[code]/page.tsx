import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { siteName } from '../../lib/site'
import { supportUrl } from '../../lib/support'
import { Room } from '../room'

export const metadata: Metadata = {
  title: `Sala de bingo | ${siteName}`,
  description: 'Entre na sala e escolha sua cartela para jogar com seus amigos.',
  robots: { index: false, follow: false },
}

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase()
  if (!/^[A-Z0-9]{6}$/.test(code)) notFound()
  return <Room key={code} code={code} supportUrl={supportUrl()} />
}
