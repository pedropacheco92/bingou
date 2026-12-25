import { ArrowLeft } from 'lucide-react'
import { Header } from '../shared'
import { Footer } from '../footer'

export default function InfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="info-page">
      <Header />
      <main className="info-wrap">
        <a className="back-home" href="/">
          <ArrowLeft size={17} /> Voltar ao início
        </a>
        <article className="info-body">{children}</article>
      </main>
      <Footer />
    </div>
  )
}
