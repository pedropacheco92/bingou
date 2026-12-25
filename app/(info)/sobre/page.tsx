import type { Metadata } from 'next'
import Image from 'next/image'
import { canonical } from '../../../lib/site'
import caller from '../../../public/demonstracao/tela-do-cantador.jpg'
import mobileCard from '../../../public/demonstracao/cartela-no-celular.jpg'
import { company } from '../../footer'
import styles from './demo.module.css'

export const metadata: Metadata = {
  title: 'Sobre o Bingou! | Bingo online com amigos',
  description: 'Veja a tela do cantador e a cartela de quem joga bingo online com amigos no Bingou.',
  alternates: canonical('/sobre'),
}

export default function About() {
  return (
    <>
      <h1>Sobre o Bingou!</h1>
      <p>
        O Bingou! é um bingo gratuito da <a href={company}>PachecoTech</a> para jogar com amigos e família.
        Cada pessoa usa o próprio celular e uma delas fica responsável por cantar as bolas. Dá para jogar na
        mesma mesa ou em uma chamada de vídeo.
      </p>
      <section className={styles.demo} id="demonstracao" aria-labelledby="demo-title">
        <h2 id="demo-title">Uma partida em duas telas</h2>
        <p>Quando o cantador sorteia uma bola, o mesmo número aparece ao vivo no celular de cada jogador.</p>
        <div className={styles.screens}>
          <figure>
            <figcaption>Tela do cantador</figcaption>
            <a href={caller.src} aria-label="Ampliar a tela do cantador">
              <Image
                src={caller}
                alt="Painel do cantador com o modo de jogo, o botão de sorteio e o quadro das 75 bolas."
                loading="eager"
                sizes="(max-width: 640px) calc(100vw - 80px), (max-width: 1000px) 60vw, 590px"
              />
            </a>
          </figure>
          <figure className={styles.mobile}>
            <figcaption>Cartela no celular</figcaption>
            <a href={mobileCard.src} aria-label="Ampliar a cartela no celular">
              <Image
                src={mobileCard}
                alt="Cartela do jogador no celular, com a última bola sorteada, os números marcados e a estrela no centro."
                sizes="(max-width: 440px) calc(100vw - 80px), (max-width: 640px) 360px, (max-width: 1000px) 32vw, 300px"
              />
            </a>
          </figure>
        </div>
      </section>
      <p>
        <a href="/regras">Veja as regras do bingo de 75 bolas</a>.
      </p>
    </>
  )
}
