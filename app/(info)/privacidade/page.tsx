import { canonical, siteName } from '../../../lib/site'
import { company } from '../../footer'

export const metadata = { title: `Privacidade • ${siteName}`, alternates: canonical('/privacidade') }

export default function Privacy() {
  return (
    <>
      <h1>Privacidade</h1>
      <p>
        Você pode jogar sem criar uma conta. Use um apelido, pois os outros participantes veem o nome
        escolhido, se você está conectado e quem venceu.
      </p>
      <h2>O que fica na sala</h2>
      <p>
        O servidor da partida guarda temporariamente os identificadores dos participantes, apelidos, cartelas,
        marcações, sorteios e resultados. A sala expira após seis horas sem entradas nem ações.
      </p>
      <h2>O que fica no navegador</h2>
      <p>
        O jogo salva um identificador aleatório por sala para recuperar sua cartela ou os controles de
        cantador. Se o armazenamento persistente estiver bloqueado, tentamos salvar o identificador apenas na
        aba atual.
      </p>
      <p>
        Você pode remover os identificadores limpando os dados deste site no navegador. Isso também pode fazer
        você perder o acesso anterior à sala. Em um aparelho compartilhado, outra pessoa que usar o mesmo
        perfil poderá reabrir a sala como você.
      </p>
      <h2>Métricas de visita</h2>
      <p>
        Usamos o Vercel Web Analytics para contar visitas e visualizações de páginas, sem cookies de
        análise. As visitas às salas são agrupadas em uma única página nas métricas, com os códigos de
        convite removidos do endereço registrado.
      </p>
      <h2>Fale com a gente</h2>
      <p>
        Para dúvidas sobre seus dados, entre em contato com a <a href={company + '/#contato'}>PachecoTech</a>.
      </p>
    </>
  )
}
