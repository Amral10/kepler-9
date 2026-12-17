# Alfândega Kepler-9 — Edição Balcão

Você é o fiscal de uma estação espacial. Examine os documentos apresentados, converse com os viajantes e decida quem pode embarcar.

A Edição Balcão é um projeto independente de Alfândega Kepler-9. Ela roda no navegador com os arquivos deste repositório, sem SQL ou servidor de aplicação. Para trabalhar no jogo no Codex, abra a pasta `kepler-9-balcao` como a raiz do projeto.

## Jogar

Se você baixou o pacote do jogo, extraia-o e abra `jogar/jogar.html` no navegador. O arquivo já inclui o jogo, o estilo e as artes e pode ser movido sozinho.

Para desenvolver, use Node.js 20.19 ou posterior.

```sh
npm ci
npm run dev
```

O Vite abre o jogo em `http://127.0.0.1:5175`. Use `npm test` para verificar as regras e `npm run build` para gerar a versão web em `dist/`. `npm run offline` também gera `dist/jogar.html`, que abre diretamente no navegador sem servidor.

## Catálogo interno de artes

Com o servidor de desenvolvimento em execução, abra `http://127.0.0.1:5175/catalogo-artes.html`. A tela mostra as artes do jogo e usa o gerador do Modo Infinito para sortear viajantes sem abrir um turno. O catálogo fica fora dos menus e das versões web e offline distribuídas.

O link **Variáveis do dia** abre o catálogo dos boletins do Modo Infinito, com regras, chances de sorteio e uma prévia.

## Como funciona

- Abra papéis na bandeja, arraste-os entre os espaços ou recolha-os pela seta. No celular e no teclado, use os botões da bandeja e de recolhimento.
- Compare campos em dois documentos, o destino com a declaração do viajante, o retrato com seu rosto ou a validade com a data do regulamento.
- Peça outros papéis quando a documentação estiver incompleta. Se o viajante tiver o que falta, o documento aparece na bandeja.
- Selecione um carimbo, aplique no passaporte e devolva os papéis. Recusas exigem um motivo. O rádio e o relatório mostram as consequências do veredito para o viajante e para o posto.
- O caixa paga as taxas do posto, indenizações, multas e a fila pendente. A confiança da diretoria cai com decisões incorretas. Caixa negativo ou confiança zerada suspendem a licença.

A campanha tem três turnos de 6, 8 e 10 minutos. Para avançar, acerte pelo menos dois terços dos casos e mantenha a licença. No modo infinito, você pode atender quantos viajantes conseguir em três minutos por dia. Caixa e confiança passam ao próximo turno da mesma sequência, com recuperação de um ponto de confiança até o máximo de cinco.

O navegador guarda a campanha, as anotações e um turno ativo. Iniciar outro turno substitui o turno ativo após confirmação. O cronômetro segue ao voltar para o menu ou fechar a página. Em navegadores que bloqueiam armazenamento em arquivos locais, use a versão servida pelo Vite para gravar o progresso.

## Áudio

As trilhas ambientes e os efeitos originais ficam em `public/audio/`; não há serviços externos nem downloads durante o jogo. Música e efeitos são habilitados por padrão, mas só começam após uma interação do jogador, respeitando o bloqueio de reprodução automática dos navegadores. Abra **Som e música** no menu ou na pausa para silenciar tudo, ligar ou desligar cada categoria e ajustar seus volumes. As preferências ficam salvas separadamente do progresso. `npm run offline` incorpora os WAVs a `dist/jogar.html`; para regenerar os arquivos originais, execute `node scripts/generate-audio.mjs`.

## Código

- `src/cases.ts` reúne personagens, papéis, regras e geração de filas.
- `src/game.ts` avalia decisões, aplica custos, acompanha a licença e salva o turno.
- `src/view.ts`, `src/main.ts` e `src/style.css` implementam a interface e as interações.

## Ranking global do Modo Infinito

No menu **Ranking global**, o jogador consulta o Top 20 e monta um personagem com nome público, cabeça, roupa e acessório. O retrato aparece junto da posição, dos dias classificados e dos acertos. Na mesma sessão, o jogador pode editar o nome e a aparência e conservar o placar. O ranking mantém o melhor resultado de cada nome, ignorando maiúsculas e minúsculas. A ordem é do maior para o menor total de acertos. Em caso de empate, fica à frente quem registrou o resultado primeiro.

Para classificar um dia, é preciso manter a licença e acertar ao menos um veredito durante os três minutos. O navegador guarda as decisões e avança a fila localmente. O resultado acumulado entra no ranking ao encerrar a partida, inclusive quando a licença é suspensa ou a partida chega a um dia sem acertos. Se o envio falhar, o progresso fica pendente no mesmo navegador e pode ser reenviado pelo relatório. A campanha e o Modo Infinito local usam o salvamento habitual. O arquivo offline `dist/jogar.html` funciona com os modos locais.

A aba **Desafio 3 min** tem uma fila contínua e uma classificação própria. Cada veredito conta como um atendimento, mesmo quando a decisão é incorreta. O primeiro desempate é o número de acertos e o segundo é o horário de registro do resultado. A tentativa dura três minutos sem suspensão de licença. O resultado é publicado ao fim do cronômetro e tentativas encerradas antes do tempo ficam fora do placar. O desafio usa a tabela existente e mantém o melhor resultado por nome.

### Publicação na Vercel

1. Importe o repositório como projeto Vite na Vercel. Use a versão Node.js 22 ou posterior, o comando `npm run build` e o diretório de saída `dist`. A Vercel serve a função em `/api/ranking`.
2. Conecte um banco **Neon** por meio do Marketplace da Vercel e confirme que a conexão PostgreSQL está na variável de ambiente **`DATABASE_URL`** do projeto. Para testar um Preview, configure a variável também nesse ambiente, de preferência com uma branch separada do banco.
3. No SQL Editor do Neon, execute [server/ranking.sql](server/ranking.sql) no banco correspondente a cada ambiente. Faça o deploy após configurar as variáveis e criar a tabela.

### Teste local do ranking

No banco Neon de teste, execute `server/ranking.sql`. Na raiz do projeto, use `.env.example` como modelo para criar o arquivo `.env` e preencha `DATABASE_URL` com a URL do banco. O Git ignora o `.env` e a API lê a variável no servidor. Execute `npm run dev` e abra `http://127.0.0.1:5175`. O Vite serve o jogo e a rota `/api/ranking` no mesmo endereço. Reinicie o servidor ao alterar o `.env`. `npm test` confere as regras do jogo com dados locais.

A função cria a sessão e registra o início da partida. No envio final, o servidor recria as filas, confere a ordem e os horários informados pelo navegador e recalcula a pontuação aplicando as regras do jogo. A revisão da sessão impede que uma repetição do envio some pontos duas vezes. Altere `rankingSeason` em `server/ranking-game.ts` ao publicar uma mudança de regras que torne os resultados incomparáveis.

## Feedback dos jogadores

O link **Feedback** na tela inicial abre o formulário de relatos e sugestões. A rota `/api/feedback` grava as mensagens no Neon usando a mesma `DATABASE_URL` do ranking. Execute [server/feedback.sql](server/feedback.sql) no SQL Editor do Neon em cada ambiente. Leia os relatos na tabela `player_feedback`, ordenando por `created_at` decrescente. O e-mail, quando preenchido, fica disponível na tabela para retorno.

Para consultar os relatos pelo site, configure `FEEDBACK_ADMIN_TOKEN` com uma senha aleatória. Você pode gerá-la com `openssl rand -hex 32`. Guarde o valor no `.env` para rodar localmente e nas variáveis de ambiente do projeto para publicar na Vercel. Reinicie o Vite ou publique um novo deploy depois de configurar. Digite `/feedback` no endereço do site e entre com essa senha. Os relatos aparecem do mais recente ao mais antigo.
