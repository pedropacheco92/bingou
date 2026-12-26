import { Heart } from 'lucide-react'

export const company = 'https://pachecotech.dev'

export function Footer({ inRoom = false, supportUrl }: { inRoom?: boolean; supportUrl?: string }) {
  const target = inRoom ? '_blank' : undefined
  return (
    <footer className="site-footer">
      <nav aria-label="Informações do jogo">
        <a href="/sobre" target={target} rel="noopener">
          Sobre
        </a>
        <a href="/termos-de-uso" target={target} rel="noopener">
          Termos de uso
        </a>
        <a href="/privacidade" target={target} rel="noopener">
          Privacidade
        </a>
        <a href="/creditos" target={target} rel="noopener">
          Créditos
        </a>
        <a href={company + '/#contato'} target="_blank" rel="noopener noreferrer">
          Contato
        </a>
      </nav>
      {supportUrl && (
        <a className="footer-support" href={supportUrl} target="_blank" rel="noopener noreferrer">
          <span aria-hidden="true">☕</span> Apoie o jogo
        </a>
      )}
      <div className="byline">
        Feito com <Heart aria-label="carinho" size={15} fill="#ff7e9e" strokeWidth={2.3} /> pela
        <a href={company} target="_blank" rel="noopener noreferrer">
          <img src="/pachecotech.svg" alt="" width={17} height={17} />
          PachecoTech
        </a>
      </div>
    </footer>
  )
}
