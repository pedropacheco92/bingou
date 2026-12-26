# Bingo!

Bingo de 75 bolas para jogar com amigos. Feito com Next.js, TypeScript, CSS e Socket.IO. Requer Node.js 22.18+ com suporte nativo a TypeScript. O projeto foi testado com Node 24.

Jogue em [joguebingo.online](https://joguebingo.online/).

## Rodar localmente

```sh
npm ci
npm run dev
```

Abra [localhost na porta 3100](http://localhost:3100). A variável `PORT` permite mudar a porta. Reinicie o processo após editar `server.ts` ou a lógica do jogo no servidor.

1. Clique em **Criar sala**. Quem cria é o cantador e controla os sorteios.
2. Em **Convidar**, copie o link ou mostre o QR Code. Na execução local, o servidor redireciona o navegador de localhost para o IP privado do computador, quando disponível. Assim, o convite e a sala usam a mesma origem. Para testar em outro aparelho, conecte os dois ao mesmo Wi-Fi. Em máquinas com várias redes, abra o portal pelo IP da rede desejada antes de criar a sala. Use `LAN=0 npm run dev` ou `LAN=0 npm start` para ficar no localhost. Em desenvolvimento, o Next.js autoriza o IP escolhido pelo servidor para o recarregamento automático.
3. Cada convidado escolhe uma das quatro cartelas e pode informar o nome. Para simular um convidado no mesmo computador, abra o convite em uma janela anônima.
4. Selecione o modo e o preenchimento automático antes do primeiro sorteio. Eles valem para todos até a rodada terminar.
5. Clique em **Sortear número**. No modo manual, o jogador toca em qualquer número já sorteado da sua cartela. A estrela central é livre.
6. A sala anuncia o resultado automaticamente. O cantador pode clicar em **Nova rodada** a qualquer momento, inclusive antes de alguém vencer. Se o sorteio já começou, confirme para zerar o histórico e as marcações. O link, os jogadores e as cartelas são mantidos.

## Regras e conexão

O servidor sorteia de 1 a 75 sem reposição, valida as ações e envia a cada participante só a sua cartela e o estado público. O Socket.IO tenta WebSocket primeiro e permite long polling apenas no servidor Node em memória. Ao reconectar, o jogador recebe o estado atualizado.

Cada sala usa um identificador aleatório salvo no `localStorage` do navegador. A mesma pessoa pode reabrir a sala no mesmo perfil e endereço enquanto ela existir. As abas compartilham a cartela ou a função de cantador. O identificador nunca faz parte do convite. O site recupera sessões anteriores do `sessionStorage` e usa esse armazenamento por aba se o persistente não estiver disponível. Limpar os dados do navegador, trocar de perfil, domínio ou porta pode perder o acesso anterior.

- **Linha, coluna e diagonal** aceitam qualquer linha, coluna ou uma das duas diagonais, respectivamente.
- **X**, **quatro cantos** e **cartela cheia** exigem as duas diagonais, os quatro cantos e todos os números, respectivamente.
- **Azarão** exige pelo menos dois jogadores online. A marcação é sempre automática. A primeira bola que acertar a cartela fica destacada e o jogador passa a acompanhar a rodada. Depois do primeiro sorteio, novos participantes aguardam a próxima rodada. Vence a última cartela online sem números sorteados. Se todas as restantes acertarem na mesma bola, empatam.

No preenchimento manual, vence a primeira marcação válida que completa o objetivo. No automático, jogadores online que completarem o objetivo na mesma bola dividem a vitória. O destaque vermelho identifica a combinação vencedora na cartela.

## Testes

```sh
npm run check
npm test
```

Para testar com o servidor em execução, em outro terminal use `npx playwright install chromium` e `npm run test:e2e`. Defina `BASE_URL` se usar outra porta ou `CHROMIUM_PATH` para usar um executável instalado.

## Produção na Vercel Hobby

1. Importe o projeto na Vercel e use o preset Next.js. Deixe disponíveis as variáveis de sistema da Vercel. O `vercel.json` ativa Fluid Compute e configura a Function do WebSocket para até 300 segundos.
2. No [Marketplace Upstash para Redis](https://vercel.com/marketplace/upstash/upstash-kv), crie um banco **Free** e conecte-o ao projeto. Prefira uma região próxima à região da Function.
3. Nas variáveis de ambiente da Vercel, confira se a integração forneceu uma URL TCP em `REDIS_URL` ou `KV_URL`. Se só vierem credenciais REST, copie a URL da aba **Connect → TCP** no painel do Upstash e salve como `REDIS_URL`. Use a URL com TLS (`rediss://`) e mantenha a credencial apenas no servidor. A URL de REST e o token REST não substituem a URL TCP.
4. Publique um novo deploy para aplicar as variáveis. Abra a sala em dois navegadores, sorteie e reabra um dos convites para conferir a recuperação. Use uma base de desenvolvimento separada ou configure `REDIS_PREFIX` quando precisar isolar salas de vários projetos no mesmo banco.

Na Vercel, o Socket.IO usa exclusivamente WebSocket em `/api/socket-io`. Quando a conexão fecha, o cliente reconecta com o identificador salvo no navegador e recebe o estado atualizado. O Redis mantém a sala por seis horas desde a última entrada ou ação, e o Pub/Sub entrega as mudanças entre instâncias. As cotas gratuitas da [Vercel Hobby](https://vercel.com/docs/plans/hobby) e do [Upstash Redis](https://upstash.com/pricing/redis) são independentes.

### Executar como servidor Node

```sh
npm run build
npm start
```

Por padrão, o servidor local usa memória. Defina `REDIS_URL` ao iniciar para usar Redis no mesmo servidor, pelo caminho `/socket.io/`. Para testar a sincronização entre instâncias com um banco descartável, aponte `REDIS_URL` para ele e execute `npm test`. Quando a variável está ausente, esse teste de integração é pulado.

Para hospedar só o servidor do jogo em outro endereço, rode `npm run game` com `SITE_ORIGIN` apontando para a origem do site. Defina `NEXT_PUBLIC_GAME_URL` no build do frontend com a origem do servidor de jogo.

### Tráfego

O site usa compressão HTTP. No servidor em memória, o fallback de long polling negocia gzip e o WebSocket usa permessage-deflate para mensagens maiores, com limite de 256 bytes. A conexão recebe uma cópia completa do estado ao entrar ou reconectar. Durante a partida, envia apenas alterações. Um sorteio comum usa 9 a 10 bytes no formato textual do Socket.IO, sem cabeçalhos de transporte. O navegador calcula as marcações automáticas e o destaque de vitória a partir das informações que já recebeu. A validação e a decisão do vencedor permanecem no servidor.

O teste `tests/sync.test.ts` compara 75 sorteios manuais sem marcações em uma sala com dez jogadores. A medição considera só as mensagens de sorteio recebidas por um jogador. Os arquivos do site, as entradas na sala, as reconexões e os cabeçalhos de transporte também consomem banda.

## Busca no Google

A página inicial é a página pública para “bingo online”. O sitemap lista as páginas editoriais e institucionais. As salas recebem `noindex` e ficam fora do sitemap, embora os convites continuem acessíveis.

Em produção, defina `SITE_URL` com a origem pública principal, incluindo `https://`, se usar um domínio próprio. Na ausência dessa variável, o site usa `VERCEL_PROJECT_PRODUCTION_URL`. Depois de publicar, verifique a propriedade no [Google Search Console](https://search.google.com/search-console), envie `/sitemap.xml` e use a inspeção de URL para solicitar a indexação da página inicial.

## Apoio voluntário

Configure `SUPPORT_URL` com a URL pública HTTPS do perfil de apoio no Likiro ou no LivePix e publique novamente. A configuração antiga `LIVEPIX_URL` também funciona quando `SUPPORT_URL` não está definida. Sem uma URL válida, o link no rodapé da página inicial e o convite de apoio ficam ocultos. O convite pode ser dispensado e aparece uma vez por sala e navegador, após a terceira rodada concluída que a pessoa acompanhou como cantador ou com uma cartela. Rodadas reiniciadas sem vencedor não entram na contagem.
