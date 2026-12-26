import { canonical, siteName } from '../../../lib/site'
export const metadata = { title: `Termos de uso • ${siteName}`, alternates: canonical('/termos-de-uso') }

export default function Terms() {
  return (
    <>
      <h1>Termos de uso</h1>
      <p>
        Este é um jogo recreativo gratuito da PachecoTech. Não cobramos pelas cartelas e não oferecemos
        apostas ou prêmios de valor econômico.
      </p>
      <h2>Convivência na sala</h2>
      <p>
        Escolha um apelido respeitoso e compartilhe o convite apenas com quem você quer na partida. Quem tiver
        o código ou o link poderá entrar e ver os nomes dos participantes.
      </p>
      <p>
        Não use as salas para vender cartelas, combinar apostas ou premiações, mesmo por fora da plataforma.
        Também não use o jogo para assediar pessoas, manipular resultados ou prejudicar o funcionamento das
        salas.
      </p>
      <h2>Rodadas e resultados</h2>
      <p>
        O cantador escolhe o modo e pode começar outra rodada antes de alguém vencer. Isso apaga o histórico e
        as marcações. O servidor confere se os números saíram e anuncia o resultado conforme a regra
        escolhida.
      </p>
      <h2>Disponibilidade</h2>
      <p>
        As salas são temporárias. Uma interrupção do servidor pode encerrar a partida e apagar os dados da
        sala. Consulte a <a href="/privacidade">página de privacidade</a> para saber o que fica salvo.
      </p>
    </>
  )
}
