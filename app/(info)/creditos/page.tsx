import { canonical, siteName } from '../../../lib/site'
import { company } from '../../footer'

export const metadata = { title: `Créditos • ${siteName}`, alternates: canonical('/creditos') }

export default function Credits() {
  return (
    <>
      <h1>Créditos</h1>
      <p>
        O jogo é um projeto da <a href={company}>PachecoTech</a>, estúdio de engenharia de software de
        Pedro Pacheco.
      </p>
      <h2>Identidade visual</h2>
      <p>
        As bolinhas 7 e 23 foram desenhadas para o jogo. Usamos as fontes{' '}
        <a href="https://fonts.google.com/specimen/Fredoka">Fredoka</a> e{' '}
        <a href="https://fonts.google.com/specimen/Nunito+Sans">Nunito Sans</a> e os ícones do{' '}
        <a href="https://lucide.dev/">Lucide</a>.
      </p>
      <h2>Tecnologia</h2>
      <p>
        O site usa <a href="https://nextjs.org/">Next.js</a> e <a href="https://react.dev/">React</a>. O{' '}
        <a href="https://socket.io/">Socket.IO</a> sincroniza a sala e o{' '}
        <a href="https://github.com/zpao/qrcode.react">qrcode.react</a> gera o código de convite no navegador.
      </p>
    </>
  )
}
