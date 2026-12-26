import type { Metadata } from 'next'
import { maxTarget, modes, type Mode } from '../../../lib/rules'
import { canonical, siteName } from '../../../lib/site'

export const metadata: Metadata = {
  title: `Regras do bingo online de 75 bolas | ${siteName}`,
  description: 'Aprenda a jogar bingo de 75 bolas e veja exemplos de como ganhar nos modos Linha, Quatro cantos e Azarão.',
  alternates: canonical('/regras'),
}

const examples: Partial<Record<Mode, string>> = {
  line: 'Na linha do meio, a estrela já conta. Marque os quatro números ao redor dela para completar a linha.',
  corners: 'Se os cantos da sua cartela são 2, 61, 11 e 72, você ganha ao marcar esses quatro números depois que saírem.',
  count: `O cantador escolhe uma meta de 1 a ${maxTarget} números. A estrela do centro fica fora da contagem.`,
  unlucky: 'Se Ana e Bia ainda estão sem acertos e a próxima bola sai só na cartela de Ana, Bia vence. Se a bola sai nas duas cartelas, é empate.',
}

export default function Rules() {
  return (
    <>
      <h1>Regras do bingo de 75 bolas</h1>
      <p>
        Quem cria a sala vira o cantador, escolhe a regra antes do primeiro sorteio e compartilha o convite.
        Cada convidado escolhe uma entre quatro cartelas. A estrela no centro já conta como casa marcada nos
        modos que exigem um desenho na cartela.
      </p>
      <h2>Da primeira bola ao bingo</h2>
      <p>
        O cantador sorteia uma bola por vez, de 1 a 75, sem repetir. Perdeu uma bola? Abra o histórico e toque
        no número da sua cartela. Com a marcação automática ligada, os números sorteados são marcados na hora.
      </p>
      <p>
        Na marcação manual, vence quem completar o objetivo primeiro. Com a marcação automática, os jogadores
        online que completarem o objetivo na mesma bola dividem a vitória.
      </p>
      <h2>Modos de jogo</h2>
      <dl>
        {(Object.keys(modes) as Mode[]).map((mode) => (
          <div key={mode}>
            <dt>{modes[mode][0]}</dt>
            <dd>{modes[mode][1]} {examples[mode]}</dd>
          </div>
        ))}
      </dl>
      <p>
        No Azarão, são necessários pelo menos dois jogadores online. A marcação é sempre automática. Se sair um
        número seu, você pode acompanhar o restante da disputa e voltar na rodada seguinte.
      </p>
      <p>
        <a href="/sobre#demonstracao">Veja o cantador e a cartela na mesma partida</a>.
      </p>
    </>
  )
}
