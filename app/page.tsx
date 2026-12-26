import type { Metadata } from 'next'
import { ArrowRight, Grid3X3, Link2, Users } from 'lucide-react'
import { Portal } from './portal'
import { supportUrl } from '../lib/support'
import { canonical, siteDescription, siteName, siteOrigin } from '../lib/site'

const title = `Bingo online grátis com amigos | ${siteName}`

export const metadata: Metadata = {
  title,
  description: siteDescription,
  alternates: canonical('/'),
  openGraph: {
    type: 'website',
    url: siteOrigin,
    siteName,
    title,
    description: siteDescription,
    locale: 'pt_BR',
  },
}

export default function Page() {
  const website = siteOrigin && { '@context': 'https://schema.org', '@type': 'WebSite', name: siteName, url: siteOrigin }
  return (
    <Portal supportUrl={supportUrl()}>
      {website && <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(website).replace(/</g, '\\u003c'),
      }} />}
      <section className="home-guide" aria-labelledby="guide-title">
        <h2 id="guide-title">Como jogar bingo com amigos</h2>
        <ol className="guide-steps">
          <li>
            <Users size={22} aria-hidden="true" />
            <h3>Crie uma sala</h3>
            <p>Quem cria a sala vira o cantador e escolhe o modo, como linha, quatro cantos ou cartela cheia.</p>
          </li>
          <li>
            <Link2 size={22} aria-hidden="true" />
            <h3>Convide a turma</h3>
            <p>Compartilhe o link ou o código. Cada pessoa escolhe uma entre quatro cartelas no próprio aparelho.</p>
          </li>
          <li>
            <Grid3X3 size={22} aria-hidden="true" />
            <h3>Acompanhe o sorteio</h3>
            <p>O cantador sorteia as bolas de 1 a 75 sem repetir. Marque os números que saírem ou ative a marcação automática.</p>
          </li>
        </ol>
        <a className="inline guide-link" href="/regras">Veja as regras e os modos de bingo <ArrowRight size={18} aria-hidden="true" /></a>
      </section>
    </Portal>
  )
}
